import { describe, expect, it } from 'vitest';
import {
  classifyPlayerInput,
  detectAutonomyViolations,
  filterKnowledgeForNarration,
  sanitizeSecretLeaks,
  unlockMatchingSecrets,
  type KnowledgeEntry,
} from './gm-protocol';
import { executeRollRequest } from './roll-engine';
import { buildMasterPrompt, createSoloCampaign } from './solo-engine';

describe('gm-protocol', () => {
  it('separa corretamente mensagens FORA DO JOGO (OOC) e DENTRO DO JOGO (IC)', () => {
    expect(classifyPlayerInput('Qual é a dificuldade desse teste?').channel).toBe('ooc');
    expect(classifyPlayerInput('Quantos ataques posso fazer por turno?').channel).toBe('ooc');
    expect(classifyPlayerInput('/ooc posso usar Pontaria com a pistola?')).toMatchObject({
      channel: 'ooc',
      cleanText: 'posso usar Pontaria com a pistola?',
    });
    expect(classifyPlayerInput('((pausa rápida para checar a ficha))').channel).toBe('ooc');

    expect(classifyPlayerInput('Quero examinar cuidadosamente a fechadura.').channel).toBe('ic');
    expect(classifyPlayerInput('Com licença guarda, onde fica a chave da sala?').channel).toBe('ic');
    expect(classifyPlayerInput('Qual é a dificuldade desse teste?', 'ic').channel).toBe('ic');
  });

  it('detecta violações de autonomia quando a IA presume postura, decisão ou deslocamento não declarado', () => {
    const violations = detectAutonomyViolations(
      'Você está ajoelhado perto do cofre e decide girar o mostrador antes de olhar ao redor.',
      'Examino a porta da sala.',
    );
    expect(violations.length).toBeGreaterThanOrEqual(2);
    expect(violations.some((v) => v.pattern.includes('Postura'))).toBe(true);
    expect(violations.some((v) => v.pattern.includes('Decisão'))).toBe(true);

    // Quando o jogador declarou explicitamente a postura, não deve acusar violação
    const valid = detectAutonomyViolations(
      'Você permanece ajoelhado junto ao assoalho empoeirado e percebe marcas de atrito.',
      'Eu me ajoelho perto da porta para olhar as marcas.',
    );
    expect(valid).toHaveLength(0);
  });

  it('isola segredos bloqueados em 5 camadas e só libera após teste que atinja a DT', () => {
    const secret: KnowledgeEntry = {
      id: 'sec-1',
      title: 'Armadilha da fechadura',
      layer: 'gm_secret',
      category: 'trap',
      content: 'Uma agulha com toxina neurotóxica dispara pelo pino inferior.',
      publicHint: 'Há um pequeno arranhão metálico sob o miolo da fechadura.',
      revealSkill: 'percepcao',
      revealDc: 15,
      revealed: false,
      redactionKeywords: ['toxina neurotóxica', 'pino inferior'],
      createdAt: new Date().toISOString(),
    };
    const known: KnowledgeEntry = {
      id: 'known-1',
      title: 'Arquivo da recepção',
      layer: 'character_known',
      category: 'clue',
      content: 'O laboratório foi evacuado às 22h.',
      revealed: true,
      createdAt: new Date().toISOString(),
    };

    const campaign = createSoloCampaign('Teste Segredos');
    campaign.knowledge = [secret, known];

    const filtered = filterKnowledgeForNarration(campaign.knowledge);
    expect(filtered.visibleFacts).toHaveLength(1);
    expect(filtered.lockedHooks).toHaveLength(1);
    expect(filtered.lockedHooks[0]).not.toHaveProperty('content');
    expect(filtered.redactionTerms).toContain('toxina neurotóxica');

    const prompt = buildMasterPrompt(campaign, 'Olho para a porta.');
    expect(prompt).toContain('O laboratório foi evacuado');
    expect(prompt).toContain('pequeno arranhão metálico');
    expect(prompt).not.toContain('toxina neurotóxica');

    // Sanitizador de segunda camada bloqueia vazamentos acidentais
    const leakCheck = sanitizeSecretLeaks(
      'Ao tocar o pino inferior, você sente uma toxina neurotóxica.',
      filtered.lockedEntries,
    );
    expect(leakCheck.leakedSecretIds).toEqual(['sec-1']);
    expect(leakCheck.text).not.toContain('toxina neurotóxica');

    // Teste que falha (total 11 < DT 15) mantém o segredo bloqueado
    const failOutcome = executeRollRequest(
      { diceType: 'd20', quantity: 1, modifier: 2, reason: 'Percepção', skillId: 'percepcao', dc: 15 },
      () => 0.4, // natural 9 + 2 = 11
    );
    const stillLocked = unlockMatchingSecrets(campaign.knowledge, [failOutcome]);
    expect(stillLocked.newlyUnlocked).toHaveLength(0);

    // Teste que passa (total 17 >= DT 15) desbloqueia para camada 'discovered'
    const passOutcome = executeRollRequest(
      { diceType: 'd20', quantity: 1, modifier: 2, reason: 'Percepção', skillId: 'percepcao', dc: 15 },
      () => 0.7, // natural 15 + 2 = 17
    );
    const unlocked = unlockMatchingSecrets(campaign.knowledge, [passOutcome]);
    expect(unlocked.newlyUnlocked).toHaveLength(1);
    expect(unlocked.newlyUnlocked[0].layer).toBe('discovered');
    expect(unlocked.newlyUnlocked[0].revealed).toBe(true);

    campaign.knowledge = unlocked.entries;
    const afterPrompt = buildMasterPrompt(campaign, 'E agora?');
    expect(afterPrompt).toContain('toxina neurotóxica');
  });
});
