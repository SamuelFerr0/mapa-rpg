import { describe, expect, it } from 'vitest';
import { createSoloCampaign } from './solo-engine';
import {
  allocateAttributePoint,
  awardCharacterXp,
  DEFAULT_PROGRESSION_CONFIG,
  levelUpCharacter,
  normalizeCharacterProgression,
  pointsGrantedForLevel,
  recalculateDerivedStats,
  updateProgressionConfig,
} from './progression';

describe('progression', () => {
  it('concede pontos corretamente por nível e bônus de marco configurável', () => {
    expect(pointsGrantedForLevel(1, DEFAULT_PROGRESSION_CONFIG)).toBe(0);
    expect(pointsGrantedForLevel(2, DEFAULT_PROGRESSION_CONFIG)).toBe(2);
    expect(pointsGrantedForLevel(5, DEFAULT_PROGRESSION_CONFIG)).toBe(3);

    const custom = { ...DEFAULT_PROGRESSION_CONFIG, pointsPerLevel: 3, bonusMilestoneInterval: 3, bonusMilestonePoints: 2 };
    expect(pointsGrantedForLevel(2, custom)).toBe(3);
    expect(pointsGrantedForLevel(3, custom)).toBe(5);
  });

  it('impede concessão duplicada ao repetir levelUpCharacter ou re-normalizar', () => {
    const base = createSoloCampaign().character;
    const first = levelUpCharacter(base, 2, 'Vitória');
    expect(first.levelsGained).toEqual([2]);
    expect(first.pointsAdded).toBe(2);
    expect(first.character.progression?.availablePoints).toBe(2);

    // Chamar novamente para o nível 2 não pode conceder pontos outra vez
    const duplicate = levelUpCharacter(first.character, 2, 'Tentativa duplicada');
    expect(duplicate.levelsGained).toEqual([]);
    expect(duplicate.pointsAdded).toBe(0);
    expect(duplicate.character.progression?.availablePoints).toBe(2);
    expect(duplicate.character.progression?.totalPointsGranted).toBe(2);

    // Reidratar/normalizar preserva os pontos exatos sem duplicação
    const rehydrated = normalizeCharacterProgression(duplicate.character);
    expect(rehydrated.progression?.availablePoints).toBe(2);
    expect(rehydrated.progression?.grantedLevels).toEqual([1, 2]);
  });

  it('acumula XP, sobe múltiplos níveis de uma vez e registra histórico completo', () => {
    const base = createSoloCampaign().character;
    // Nível 1->2 exige 100 XP; Nível 2->3 exige 200 XP => 320 XP sobe direto para nível 3 com 20 XP restantes
    const result = awardCharacterXp(base, 320, 'Missão concluída');
    expect(result.leveledUp).toBe(true);
    expect(result.levelsGained).toEqual([2, 3]);
    expect(result.pointsAdded).toBe(4);
    expect(result.character.level).toBe(3);
    expect(result.character.progression?.xp).toBe(20);
    expect(result.character.progression?.availablePoints).toBe(4);
    expect(result.character.progression?.history.some((e) => e.type === 'xp_gain')).toBe(true);
    expect(result.character.progression?.history.filter((e) => e.type === 'level_up')).toHaveLength(2);
  });

  it('valida pontos disponíveis, limites máximos e reembolso até o valor base', () => {
    const leveled = levelUpCharacter(createSoloCampaign().character, 2).character;

    // Sem gastar nada, não pode reembolsar
    const badRefund = allocateAttributePoint(leveled, 'forca', -1);
    expect(badRefund.ok).toBe(false);

    // Gasta 2 pontos em vigor e agilidade
    const spend1 = allocateAttributePoint(leveled, 'vigor', 1);
    expect(spend1.ok).toBe(true);
    expect(spend1.character.progression?.availablePoints).toBe(1);

    const spend2 = allocateAttributePoint(spend1.character, 'agilidade', 1);
    expect(spend2.ok).toBe(true);
    expect(spend2.character.progression?.availablePoints).toBe(0);

    // 3º gasto deve ser bloqueado
    const blocked = allocateAttributePoint(spend2.character, 'forca', 1);
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Nenhum ponto disponível');

    // Reembolso devolve 1 ponto ao pool
    const refunded = allocateAttributePoint(spend2.character, 'vigor', -1);
    expect(refunded.ok).toBe(true);
    expect(refunded.character.progression?.availablePoints).toBe(1);

    // Respeita limite máximo configurável (mínimo do cap configurável é 5; intelecto começa em 4)
    const lvl3 = levelUpCharacter(refunded.character, 3).character;
    const lowCap = updateProgressionConfig(lvl3, { maxAttributeValue: 5 });
    const atCap = allocateAttributePoint(lowCap, 'intelecto', 1);
    expect(atCap.ok).toBe(true);
    expect(atCap.character.attributes.intelecto).toBe(5);
    const capped = allocateAttributePoint(atCap.character, 'intelecto', 1);
    expect(capped.ok).toBe(false);
    expect(capped.error).toContain('limite máximo');
  });

  it('recalcula vida, energia, sanidade e CA ao subir de nível e distribuir atributos', () => {
    const base = createSoloCampaign().character;
    const initialMaxHp = base.maxHealth;
    const initialMaxEnergy = base.maxEnergy ?? 10;
    const initialMaxSanity = base.maxSanity ?? 14;
    const initialAc = base.armorClass ?? 12;

    const leveled = levelUpCharacter(base, 2).character;
    expect(leveled.maxHealth).toBe(initialMaxHp + 3);
    expect(leveled.maxEnergy).toBe(initialMaxEnergy + 2);
    expect(leveled.maxSanity).toBe(initialMaxSanity + 2);

    const withVigor = allocateAttributePoint(leveled, 'vigor', 1).character;
    expect(withVigor.maxHealth).toBe(initialMaxHp + 3 + 2);

    const withAgi = allocateAttributePoint(withVigor, 'agilidade', 1);
    // +1 agilidade ainda não fecha +2; vamos testar com +2 agilidade em nível 3
    const lvl3 = levelUpCharacter(withAgi.character, 3).character;
    const agi2 = allocateAttributePoint(lvl3, 'agilidade', 1).character;
    const recalc = recalculateDerivedStats(agi2);
    expect(recalc.armorClass).toBe(initialAc + 1);
  });
});
