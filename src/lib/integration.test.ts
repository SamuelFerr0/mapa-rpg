import { describe, expect, it } from 'vitest';
import type { Character } from '@/types';
import {
  allocateAttributePoint,
  levelUpCharacter,
} from './progression';
import {
  executeRollQueue,
  formatRollOutcomeReport,
  validateAndNormalizeTurnRolls,
} from './roll-engine';
import {
  classifyPlayerInput,
  filterKnowledgeForNarration,
  sanitizeSecretLeaks,
  unlockMatchingSecrets,
  type KnowledgeEntry,
} from './gm-protocol';
import {
  buildMasterPrompt,
  buildOocPrompt,
  createSoloCampaign,
  SOLO_MASTER_PROMPT,
  SOLO_OOC_PROMPT,
} from './solo-engine';
import {
  buildReferenceSketchPresets,
  extractFloorplanFromImageData,
} from './sketch-analyzer';
import { compileFloorplanIRToScene } from './floorplan-ir';
import {
  createCharacterVisualProfile,
  resolveCharacterMapTokenMode,
  serializeVisualToAttributes,
} from './character-visuals';

describe('integração fim-a-fim entre módulos', () => {
  it('progressão → modificador da ficha → múltiplos disparos → DT/CD → desbloqueio e proteção de segredos', () => {
    const campaign = createSoloCampaign('Operação Sentinela');
    campaign.character.inventory = ['Pistola (5 balas)', 'Lanterna'];
    campaign.character.skills = { ...(campaign.character.skills || {}), pontaria: 5, percepcao: 5 };

    // 1. Sobe de nível e gasta 1 ponto em agilidade (afeta modificador de pontaria)
    const leveled = levelUpCharacter(campaign.character);
    expect(leveled.character.level).toBe(2);
    const agiBefore = leveled.character.attributes.agilidade;
    const allocated = allocateAttributePoint(leveled.character, 'agilidade', 1);
    expect(allocated.ok).toBe(true);
    expect(allocated.character.attributes.agilidade).toBe(agiBefore + 1);
    campaign.character = allocated.character;

    // 2. Configura 2 segredos: 1 revelável por perícia e 1 trancado com palavra-chave
    const secrets: KnowledgeEntry[] = [
      {
        id: 'sec-trap',
        title: 'Mina de laser',
        layer: 'gm_secret',
        category: 'trap',
        content: 'Há um fio de laser invisível atrás da porta.',
        publicHint: 'Um leve zumbido elétrico emana da moldura.',
        revealSkill: 'percepcao',
        revealDc: 14,
        redactionKeywords: ['mina de laser'],
        revealed: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'sec-motive',
        title: 'Traição do diretor',
        layer: 'gm_secret',
        category: 'npc_motive',
        content: 'O diretor planeja ativar o Protocolo Zero.',
        publicHint: 'Ele parece evitar olhar diretamente para a equipe.',
        revealSkill: 'diplomacia',
        revealDc: 25,
        redactionKeywords: ['Protocolo Zero'],
        revealed: false,
        createdAt: new Date().toISOString(),
      },
    ];
    campaign.knowledge = secrets;

    // 3. Prompt não vaza conteúdo secreto e respeita limites do ai-router
    const masterPrompt = buildMasterPrompt(campaign, 'Quero disparar cinco vezes contra o inimigo', []);
    const oocPrompt = buildOocPrompt(campaign, 'Qual é a dificuldade desse teste?');
    expect(SOLO_MASTER_PROMPT.length).toBeLessThanOrEqual(8_000);
    expect(SOLO_OOC_PROMPT.length).toBeLessThanOrEqual(8_000);
    expect(masterPrompt.length).toBeLessThanOrEqual(50_000);
    expect(oocPrompt.length).toBeLessThanOrEqual(50_000);
    expect(masterPrompt).not.toContain('Protocolo Zero');
    expect(masterPrompt).not.toContain('fio de laser invisível');
    expect(masterPrompt).toContain('zumbido elétrico');

    const filtered = filterKnowledgeForNarration(campaign.knowledge);
    const sanitized = sanitizeSecretLeaks('O diretor menciona Protocolo Zero.', filtered.lockedEntries);
    expect(sanitized.text).not.toContain('Protocolo Zero');
    expect(sanitized.leakedSecretIds).toContain('sec-motive');

    // 4. 5 ataques independentes com munição exata (5 balas) e modificador atualizado
    const rules = { actionEconomyMode: 'independent_attacks' as const, maxAttacksPerTurn: 5, defaultDcMedium: 15 };
    const validated = validateAndNormalizeTurnRolls(
      [{ diceType: 'd20', quantity: 1, modifier: 0, reason: 'Tiro', category: 'attack', dc: 15 }],
      'Quero disparar cinco vezes contra o inimigo',
      campaign.character,
      rules,
    );
    expect(validated.rolls).toHaveLength(5);
    const expectedMod = (campaign.character.skills?.pontaria ?? 0) + campaign.character.attributes.agilidade;
    expect(validated.rolls.every((r) => r.modifier === expectedMod && r.dc === 15)).toBe(true);

    // 5. Execução determinística com relatório completo DT/CD
    const deterministicRng = () => 0.7; // d20 = 15
    const outcomes = executeRollQueue(validated.rolls, deterministicRng, rules);
    expect(outcomes).toHaveLength(5);
    const report = formatRollOutcomeReport(outcomes);
    expect(report).toContain('DT 15');
    expect(report).toContain('Natural: 15');
    expect(report).toContain(`Mod: +${expectedMod}`);
    expect(report).toContain('SUCESSO');

    // 6. Teste de percepção revela sec-trap mas mantém sec-motive bloqueado
    const percOutcome = executeRollQueue(
      [{ diceType: 'd20', quantity: 1, modifier: 5, reason: 'Teste de percepcao', skillId: 'percepcao', dc: 14 }],
      () => 0.6, // d20 = 13 -> 18 >= 14
      rules,
    );
    const unlocked = unlockMatchingSecrets(campaign.knowledge, percOutcome);
    expect(unlocked.newlyUnlocked.map((s) => s.id)).toEqual(['sec-trap']);
    expect(unlocked.entries.find((s) => s.id === 'sec-motive')?.revealed).toBe(false);
  });

  it('classificação IC/OOC separa dúvidas de regras das ações narrativas', () => {
    expect(classifyPlayerInput('Qual é a dificuldade desse teste?', 'auto').channel).toBe('ooc');
    expect(classifyPlayerInput('Quero examinar cuidadosamente a fechadura.', 'auto').channel).toBe('ic');
    expect(classifyPlayerInput('((pausa para regra))', 'ic').channel).toBe('ooc');
    expect(classifyPlayerInput('/ooc quantos ataques por turno?', 'ic').channel).toBe('ooc');
  });

  it('rascunho → FloorplanIR → cena 3D fiel sem inventar móveis extras', () => {
    const complexPreset = buildReferenceSketchPresets()[2];
    const ir = extractFloorplanFromImageData(complexPreset.image, { maxGridSize: 64, targetLongestMeters: 24 });
    const compiled = compileFloorplanIRToScene(ir, { cutawayMode: 'diorama', wallMaterial: 'stone', floorMaterial: 'tile' });

    expect(ir.metrics.roomCount).toBe(3);
    expect(ir.metrics.corridorCount).toBe(1);
    expect(ir.metrics.partitionWallCount).toBeGreaterThanOrEqual(2);
    expect(compiled.objects.filter((o) => o.kind === 'door').length).toBeGreaterThanOrEqual(3);
    expect(compiled.objects.filter((o) => o.kind === 'window').length).toBeGreaterThanOrEqual(1);
    expect(compiled.objects.filter((o) => o.kind === 'asset' || o.kind === 'furniture')).toHaveLength(2);
  });

  it('perfil visual serializado define corretamente token de referência vs procedural no mapa', () => {
    const baseChar: Character = {
      id: 'char-int',
      owner_id: 'owner-1',
      name: 'Kaelen',
      description: 'Anão guerreiro de barba longa, machado e armadura escura',
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      attributes: { forca: 3, vigor: 3 },
      inventory: ['Machado'],
      is_npc: false,
      is_visible: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const original = createCharacterVisualProfile(baseChar.description || '', 'Guerreiro');
    const origMode = resolveCharacterMapTokenMode({
      ...baseChar,
      attributes: serializeVisualToAttributes(baseChar.attributes, original),
    });
    expect(origMode.mode).toBe('original_procedural');
    expect(origMode.appearance.species).toBe('anao');
    expect(origMode.appearance.specialTraits).toContain('barba');

    const uploaded = createCharacterVisualProfile('Retrato pronto', 'Guerreiro', {
      mode: 'uploaded',
      referenceImageUrl: 'https://example.com/kaelen.png',
      rightsConfirmed: true,
      framing: { zoom: 1.2, offsetX: 0, offsetY: -0.1, shape: 'medallion' },
    });
    const upMode = resolveCharacterMapTokenMode({
      ...baseChar,
      portrait_url: 'https://example.com/kaelen.png',
      attributes: serializeVisualToAttributes(baseChar.attributes, uploaded),
    });
    expect(upMode.mode).toBe('uploaded_reference');
    expect(upMode.framing.shape).toBe('medallion');
  });
});
