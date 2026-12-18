import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CAMPAIGN_RULES,
  detectFabricatedDiceInNarrative,
  executeRollQueue,
  executeRollRequest,
  parseActionCountPtBr,
  resolveCharacterModifier,
  validateAndNormalizeTurnRolls,
} from './roll-engine';
import { createSoloCampaign } from './solo-engine';

describe('roll-engine', () => {
  it('interpreta corretamente contagens de ações em português (números e palavras)', () => {
    expect(parseActionCountPtBr('Quero disparar cinco vezes contra o inimigo.')).toBe(5);
    expect(parseActionCountPtBr('Dou 3 tiros no corredor')).toBe(3);
    expect(parseActionCountPtBr('Ataco duas vezes com a espada')).toBe(2);
    expect(parseActionCountPtBr('Disparo 4x rapidamente')).toBe(4);
    expect(parseActionCountPtBr('Examino a fechadura')).toBe(1);
  });

  it('expande múltiplos ataques quando a IA tenta colapsar em 1 rolagem genérica e aplica regras/munição', () => {
    const campaign = createSoloCampaign();
    campaign.character.attributes.agilidade = 3;
    campaign.character.skills = { ...campaign.character.skills, pontaria: 5 };
    const expectedMod = resolveCharacterModifier(campaign.character, 'pontaria', 'agilidade');
    expect(expectedMod).toBe(8);

    // 1) Modo independente: 5 ataques completos com modificador +8
    const independent = validateAndNormalizeTurnRolls(
      [{ diceType: 'd20', quantity: 1, modifier: 0, reason: 'Disparo' }],
      'Quero disparar cinco vezes contra o inimigo.',
      campaign.character,
      { ...DEFAULT_CAMPAIGN_RULES, actionEconomyMode: 'independent_attacks' },
    );
    expect(independent.rolls).toHaveLength(5);
    expect(independent.rolls.map((r) => r.modifier)).toEqual([8, 8, 8, 8, 8]);
    expect(independent.rolls.every((r) => r.dc === 15 && r.category === 'attack')).toBe(true);

    // 2) Modo penalidade progressiva: -2 por disparo adicional
    const penalized = validateAndNormalizeTurnRolls(
      [{ diceType: 'd20', quantity: 1, modifier: 0, reason: 'Disparo' }],
      'Quero disparar cinco vezes contra o inimigo.',
      campaign.character,
      { ...DEFAULT_CAMPAIGN_RULES, actionEconomyMode: 'multi_roll_penalty', multiAttackPenaltyStep: 2 },
    );
    expect(penalized.rolls).toHaveLength(5);
    expect(penalized.rolls.map((r) => r.modifier)).toEqual([8, 6, 4, 2, 0]);
    expect(penalized.mechanicsNotice).toContain('penalidade progressiva');

    // 3) Modo limite estrito de turno (máx 2 ataques)
    const strict = validateAndNormalizeTurnRolls(
      [{ diceType: 'd20', quantity: 1, modifier: 0, reason: 'Disparo' }],
      'Quero disparar cinco vezes contra o inimigo.',
      campaign.character,
      { ...DEFAULT_CAMPAIGN_RULES, actionEconomyMode: 'strict_turn_limit', maxAttacksPerTurn: 2 },
    );
    expect(strict.rolls).toHaveLength(2);
    expect(strict.mechanicsNotice).toContain('máximo de 2 ataque');

    // 4) Restrição de munição no inventário
    campaign.character.inventory = ['Revólver .38 (3 balas)'];
    const ammoLimited = validateAndNormalizeTurnRolls(
      [{ diceType: 'd20', quantity: 1, modifier: 0, reason: 'Disparo' }],
      'Quero disparar cinco vezes com o revólver.',
      campaign.character,
      { ...DEFAULT_CAMPAIGN_RULES, actionEconomyMode: 'independent_attacks' },
    );
    expect(ammoLimited.rolls).toHaveLength(3);
    expect(ammoLimited.mechanicsNotice).toContain('Munição limitada');
  });

  it('preserva dados não-d20 (d100, Fate, 2d6+3) e não inventa rolagens extras', () => {
    const char = createSoloCampaign().character;
    const d100 = validateAndNormalizeTurnRolls(
      [{ diceType: 'd100', quantity: 1, modifier: 0, reason: 'Teste de Sanidade', dc: 45, category: 'saving_throw' }],
      'Resisto ao horror',
      char,
    );
    expect(d100.rolls).toHaveLength(1);
    expect(d100.rolls[0].diceType).toBe('d100');

    const empty = validateAndNormalizeTurnRolls([], 'Observo a sala em silêncio', char);
    expect(empty.rolls).toHaveLength(0);
  });

  it('executa rolagens com exibição completa de natural, modificador, final, DT/CD e resultado', () => {
    const hit = executeRollRequest(
      { diceType: 'd20', quantity: 1, modifier: 4, reason: 'Teste de Percepção', dc: 15, category: 'skill' },
      () => 0.6, // floor(0.6 * 20) + 1 = 13 -> 13 + 4 = 17 >= 15
    );
    expect(hit.naturalRoll).toBe(13);
    expect(hit.modifier).toBe(4);
    expect(hit.total).toBe(17);
    expect(hit.dc).toBe(15);
    expect(hit.success).toBe(true);
    expect(hit.formattedSummary).toContain('DT 15');
    expect(hit.formattedSummary).toContain('Natural: 13');
    expect(hit.formattedSummary).toContain('Mod: +4');
    expect(hit.formattedSummary).toContain('Final: 17');
    expect(hit.formattedSummary).toContain('SUCESSO');

    const queue = executeRollQueue(
      [
        { diceType: 'd20', quantity: 1, modifier: 2, reason: 'Ataque 1/2', dc: 15, category: 'attack' },
        { diceType: 'd8', quantity: 1, modifier: 3, formula: '1d8+3', reason: 'Dano da espada', category: 'damage' },
      ],
      () => 0.5, // d20 -> 11+2=13 (fracasso), d8 -> 5+3=8
    );
    expect(queue[0].success).toBe(false);
    expect(queue[0].formattedSummary).toContain('FRACASSO');
    expect(queue[1].dc).toBeNull();
    expect(queue[1].total).toBe(8);
  });

  it('detecta quando a narrativa tenta inventar resultados de dados antes da rolagem', () => {
    expect(detectFabricatedDiceInNarrative('Você rolou 18 e abriu a porta.', true)).toBe(true);
    expect(detectFabricatedDiceInNarrative('A fechadura parece antiga; faça um teste de Investigação.', true)).toBe(false);
  });
});
