import { describe, expect, it } from 'vitest';
import {
  applyNarrativeHealthChange,
  calculateBalancedRoll,
  createMedievalFantasyRules,
  createSurvivalHorrorRules,
  getDynamicSheetFields,
} from './campaign-rules';
import { allocateAttributePoint, levelUpCharacter } from './progression';
import { createSoloCampaign } from './solo-engine';

describe('Seção 17 — Cenário A (Fantasia Medieval) e Cenário B (Survival Horror)', () => {
  it('Cenário A — Fantasia Medieval: exibe Mana/Magia, usa classes, XP e calcula modificadores sem duplicação', () => {
    const rules = createMedievalFantasyRules();
    const sheet = getDynamicSheetFields(rules);

    expect(sheet.identityLabel).toBe('Classe');
    expect(sheet.showEnergy).toBe(true);
    expect(sheet.energyLabel).toBe('Mana');
    expect(sheet.showMagic).toBe(true);
    expect(sheet.showSanity).toBe(false);

    const roll = calculateBalancedRoll({
      rules,
      skillId: 'ocultismo',
      attributeValue: 3,
      mastery: 'trained',
      situationalModifier: 1,
      dc: 15,
      naturalRoll: 10,
    });

    expect(roll.diceFormula).toBe('1d20');
    expect(roll.attributeModifier).toBe(3);
    expect(roll.proficiencyBonus).toBe(2);
    expect(roll.total).toBe(16);
    expect(roll.success).toBe(true);

    // Evolução de nível
    const campaign = createSoloCampaign('Crônicas de Eldoria');
    const xpRes = levelUpCharacter(campaign.character);
    expect(xpRes.character.level).toBe(2);
  });

  it('Cenário B — Survival Horror: oculta Mana/Magia, usa profissões, marcos e cura narrativa sem exigir kit', () => {
    const rules = createSurvivalHorrorRules();
    const sheet = getDynamicSheetFields(rules);

    expect(sheet.identityLabel).toBe('Profissão');
    expect(sheet.showEnergy).toBe(false);
    expect(sheet.showMagic).toBe(false);
    expect(sheet.showSanity).toBe(true);

    // Cura narrativa direta pelo mestre ("Você recuperou 8 pontos de vida") sem kit médico
    const heal = applyNarrativeHealthChange({
      currentHealth: 10,
      maxHealth: 20,
      delta: 8,
      rules,
      hasMedicalKit: false,
      reason: 'Você recuperou 8 pontos de vida.',
    });
    expect(heal.ok).toBe(true);
    expect(heal.result?.newHealth).toBe(18);

    // Se a campanha exigir kit, bloqueia sem kit
    const strictRules = { ...rules, requireKitForHealing: true };
    const blockedHeal = applyNarrativeHealthChange({
      currentHealth: 10,
      maxHealth: 20,
      delta: 8,
      rules: strictRules,
      hasMedicalKit: false,
    });
    expect(blockedHeal.ok).toBe(false);

    // Fórmula de dados alternativa (2d6) respeitada
    const customDiceRules = { ...rules, diceSystem: '2d6' as const };
    const roll2d6 = calculateBalancedRoll({
      rules: customDiceRules,
      attributeValue: 2,
      mastery: 'expert',
      naturalRoll: 8,
      dc: 12,
    });
    expect(roll2d6.diceFormula).toBe('2d6');
    expect(roll2d6.total).toBe(14);
    expect(roll2d6.success).toBe(true);
  });

  it('Evolução por marcos, distribuição de atributos e prevenção de valores inválidos', () => {
    const campaign = createSoloCampaign('Operação Raccoon');
    const up = levelUpCharacter(campaign.character);
    expect(up.character.level).toBe(2);

    const alloc = allocateAttributePoint(up.character, 'agilidade', 1);
    expect(alloc.ok).toBe(true);

    // Limite máximo de vida respeitado
    const overHeal = applyNarrativeHealthChange({
      currentHealth: 18,
      maxHealth: 20,
      delta: 50,
      rules: createSurvivalHorrorRules(),
    });
    expect(overHeal.result?.newHealth).toBe(20);
  });
});
