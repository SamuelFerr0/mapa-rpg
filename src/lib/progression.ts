import { createLocalId } from '@/lib/localWorkspace';
import { findClassDef, type AttributeKey } from '@/lib/rpg-system';
import type { SoloCharacter } from '@/lib/solo-engine';

export interface DerivedStatsScaling {
  hpPerLevel: number;
  hpPerVigor: number;
  energyPerLevel: number;
  energyPerPresenca: number;
  sanityPerLevel: number;
  sanityPerIntelecto: number;
  acPerTwoAgility: number;
}

export interface ProgressionConfig {
  pointsPerLevel: number;
  bonusMilestoneInterval: number;
  bonusMilestonePoints: number;
  maxAttributeValue: number;
  minAttributeValue: number;
  xpBasePerLevel: number;
  derivedScaling: DerivedStatsScaling;
}

export type ProgressionEventType =
  | 'level_up'
  | 'attribute_spend'
  | 'attribute_refund'
  | 'xp_gain'
  | 'config_change';

export interface ProgressionEvent {
  id: string;
  timestamp: string;
  type: ProgressionEventType;
  level: number;
  summary: string;
  pointsDelta?: number;
  attribute?: AttributeKey;
  previousValue?: number;
  newValue?: number;
  xpDelta?: number;
}

export interface CharacterProgression {
  xp: number;
  availablePoints: number;
  totalPointsGranted: number;
  totalPointsSpent: number;
  grantedLevels: number[];
  baseAttributes: Record<AttributeKey, number>;
  config: ProgressionConfig;
  history: ProgressionEvent[];
}

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  forca: 'FOR',
  agilidade: 'AGI',
  intelecto: 'INT',
  presenca: 'PRE',
  vigor: 'VIG',
};

export const DEFAULT_PROGRESSION_CONFIG: ProgressionConfig = {
  pointsPerLevel: 2,
  bonusMilestoneInterval: 5,
  bonusMilestonePoints: 1,
  maxAttributeValue: 10,
  minAttributeValue: 0,
  xpBasePerLevel: 100,
  derivedScaling: {
    hpPerLevel: 3,
    hpPerVigor: 2,
    energyPerLevel: 2,
    energyPerPresenca: 2,
    sanityPerLevel: 2,
    sanityPerIntelecto: 1,
    acPerTwoAgility: 1,
  },
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function normalizeProgressionConfig(raw?: Partial<ProgressionConfig> | null): ProgressionConfig {
  const base = DEFAULT_PROGRESSION_CONFIG;
  const rawScaling = raw?.derivedScaling;
  return {
    pointsPerLevel: clampInt(raw?.pointsPerLevel, 1, 10, base.pointsPerLevel),
    bonusMilestoneInterval: clampInt(raw?.bonusMilestoneInterval, 0, 20, base.bonusMilestoneInterval),
    bonusMilestonePoints: clampInt(raw?.bonusMilestonePoints, 0, 5, base.bonusMilestonePoints),
    maxAttributeValue: clampInt(raw?.maxAttributeValue, 5, 20, base.maxAttributeValue),
    minAttributeValue: clampInt(raw?.minAttributeValue, 0, 5, base.minAttributeValue),
    xpBasePerLevel: clampInt(raw?.xpBasePerLevel, 25, 10000, base.xpBasePerLevel),
    derivedScaling: {
      hpPerLevel: clampInt(rawScaling?.hpPerLevel, 0, 20, base.derivedScaling.hpPerLevel),
      hpPerVigor: clampInt(rawScaling?.hpPerVigor, 0, 10, base.derivedScaling.hpPerVigor),
      energyPerLevel: clampInt(rawScaling?.energyPerLevel, 0, 20, base.derivedScaling.energyPerLevel),
      energyPerPresenca: clampInt(rawScaling?.energyPerPresenca, 0, 10, base.derivedScaling.energyPerPresenca),
      sanityPerLevel: clampInt(rawScaling?.sanityPerLevel, 0, 20, base.derivedScaling.sanityPerLevel),
      sanityPerIntelecto: clampInt(rawScaling?.sanityPerIntelecto, 0, 10, base.derivedScaling.sanityPerIntelecto),
      acPerTwoAgility: clampInt(rawScaling?.acPerTwoAgility, 0, 5, base.derivedScaling.acPerTwoAgility),
    },
  };
}

export function xpRequiredForNextLevel(level: number, config: ProgressionConfig = DEFAULT_PROGRESSION_CONFIG): number {
  const safeLevel = Math.max(1, Math.round(Number.isFinite(level) ? level : 1));
  return safeLevel * config.xpBasePerLevel;
}

export function pointsGrantedForLevel(level: number, config: ProgressionConfig = DEFAULT_PROGRESSION_CONFIG): number {
  const safeLevel = Math.round(Number.isFinite(level) ? level : 1);
  if (safeLevel <= 1) return 0;
  const milestoneBonus =
    config.bonusMilestoneInterval > 0 && safeLevel % config.bonusMilestoneInterval === 0
      ? config.bonusMilestonePoints
      : 0;
  return config.pointsPerLevel + milestoneBonus;
}

function cloneAttributes(attrs: Record<AttributeKey, number>): Record<AttributeKey, number> {
  return {
    forca: clampInt(attrs.forca, 0, 20, 1),
    agilidade: clampInt(attrs.agilidade, 0, 20, 1),
    intelecto: clampInt(attrs.intelecto, 0, 20, 1),
    presenca: clampInt(attrs.presenca, 0, 20, 1),
    vigor: clampInt(attrs.vigor, 0, 20, 1),
  };
}

function computeSpentPoints(
  current: Record<AttributeKey, number>,
  base: Record<AttributeKey, number>,
): number {
  return (Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).reduce((sum, key) => {
    return sum + Math.max(0, (current[key] ?? 0) - (base[key] ?? 0));
  }, 0);
}

export function createInitialProgression(
  baseAttributes: Record<AttributeKey, number>,
  config?: Partial<ProgressionConfig>,
): CharacterProgression {
  return {
    xp: 0,
    availablePoints: 0,
    totalPointsGranted: 0,
    totalPointsSpent: 0,
    grantedLevels: [1],
    baseAttributes: cloneAttributes(baseAttributes),
    config: normalizeProgressionConfig(config),
    history: [],
  };
}

export function normalizeCharacterProgression(character: SoloCharacter): SoloCharacter {
  const level = Math.max(1, Math.round(Number.isFinite(character.level) ? Number(character.level) : 1));
  const attrs = cloneAttributes(character.attributes);
  const existing = character.progression;

  if (!existing) {
    const initial = createInitialProgression(attrs);
    initial.grantedLevels = Array.from({ length: level }, (_, idx) => idx + 1);
    return {
      ...character,
      level,
      attributes: attrs,
      progression: initial,
    };
  }

  const config = normalizeProgressionConfig(existing.config);
  const baseAttributes = cloneAttributes(existing.baseAttributes || attrs);
  const grantedSet = new Set<number>(
    Array.isArray(existing.grantedLevels)
      ? existing.grantedLevels.filter((n) => Number.isInteger(n) && n >= 1)
      : [1],
  );
  grantedSet.add(1);
  for (let lvl = 2; lvl <= level; lvl += 1) {
    grantedSet.add(lvl);
  }
  const grantedLevels = Array.from(grantedSet).sort((a, b) => a - b);

  const computedSpent = computeSpentPoints(attrs, baseAttributes);
  const totalPointsGranted = Math.max(
    computedSpent,
    clampInt(existing.totalPointsGranted, 0, 500, 0),
  );
  const availablePoints = Math.max(0, totalPointsGranted - computedSpent);

  return {
    ...character,
    level,
    attributes: attrs,
    progression: {
      xp: clampInt(existing.xp, 0, 1_000_000, 0),
      availablePoints,
      totalPointsGranted,
      totalPointsSpent: computedSpent,
      grantedLevels,
      baseAttributes,
      config,
      history: Array.isArray(existing.history) ? existing.history.slice(-80) : [],
    },
  };
}

export function recalculateDerivedStats(character: SoloCharacter): SoloCharacter {
  const level = Math.max(1, Math.round(Number.isFinite(character.level) ? Number(character.level) : 1));
  const cls = findClassDef(character.archetype);
  const config = normalizeProgressionConfig(character.progression?.config);
  const s = config.derivedScaling;

  const nextMaxHealth = Math.max(
    1,
    cls.maxHealth + (level - 1) * s.hpPerLevel + (character.attributes.vigor - cls.attributes.vigor) * s.hpPerVigor,
  );
  const nextMaxEnergy = Math.max(
    1,
    cls.maxEnergy + (level - 1) * s.energyPerLevel + (character.attributes.presenca - cls.attributes.presenca) * s.energyPerPresenca,
  );
  const nextMaxSanity = Math.max(
    1,
    cls.maxSanity + (level - 1) * s.sanityPerLevel + (character.attributes.intelecto - cls.attributes.intelecto) * s.sanityPerIntelecto,
  );
  const nextArmorClass = Math.max(
    8,
    cls.armorClass + Math.floor((character.attributes.agilidade - cls.attributes.agilidade) / 2) * s.acPerTwoAgility,
  );

  const prevMaxHealth = character.maxHealth || nextMaxHealth;
  const prevMaxEnergy = character.maxEnergy ?? nextMaxEnergy;
  const prevMaxSanity = character.maxSanity ?? nextMaxSanity;

  const hpGain = Math.max(0, nextMaxHealth - prevMaxHealth);
  const peGain = Math.max(0, nextMaxEnergy - prevMaxEnergy);
  const sanGain = Math.max(0, nextMaxSanity - prevMaxSanity);

  const nextHealth = Math.min(nextMaxHealth, Math.max(0, (character.health ?? nextMaxHealth) + hpGain));
  const nextEnergy = Math.min(nextMaxEnergy, Math.max(0, (character.energy ?? prevMaxEnergy) + peGain));
  const nextSanity = Math.min(nextMaxSanity, Math.max(0, (character.sanity ?? prevMaxSanity) + sanGain));

  return {
    ...character,
    level,
    health: nextHealth,
    maxHealth: nextMaxHealth,
    energy: nextEnergy,
    maxEnergy: nextMaxEnergy,
    sanity: nextSanity,
    maxSanity: nextMaxSanity,
    armorClass: nextArmorClass,
  };
}

export function levelUpCharacter(
  character: SoloCharacter,
  targetLevel?: number,
  reason = 'Evolução de nível',
): { character: SoloCharacter; levelsGained: number[]; pointsAdded: number } {
  const normalized = normalizeCharacterProgression(character);
  const progression = normalized.progression!;
  const currentLevel = normalized.level ?? 1;
  const desiredLevel = targetLevel !== undefined ? Math.max(1, Math.round(targetLevel)) : currentLevel + 1;

  if (desiredLevel <= currentLevel) {
    return { character: normalized, levelsGained: [], pointsAdded: 0 };
  }

  const grantedSet = new Set(progression.grantedLevels);
  const levelsGained: number[] = [];
  let pointsAdded = 0;
  const history = [...progression.history];
  const now = new Date().toISOString();

  for (let lvl = currentLevel + 1; lvl <= desiredLevel; lvl += 1) {
    if (grantedSet.has(lvl)) continue;
    grantedSet.add(lvl);
    const pts = pointsGrantedForLevel(lvl, progression.config);
    levelsGained.push(lvl);
    pointsAdded += pts;
    history.push({
      id: createLocalId(),
      timestamp: now,
      type: 'level_up',
      level: lvl,
      pointsDelta: pts,
      summary: `Nível ${lvl} alcançado (+${pts} ponto${pts === 1 ? '' : 's'} de atributo) · ${reason}`,
    });
  }

  if (levelsGained.length === 0) {
    return { character: normalized, levelsGained: [], pointsAdded: 0 };
  }

  const updated = recalculateDerivedStats({
    ...normalized,
    level: desiredLevel,
    progression: {
      ...progression,
      availablePoints: progression.availablePoints + pointsAdded,
      totalPointsGranted: progression.totalPointsGranted + pointsAdded,
      grantedLevels: Array.from(grantedSet).sort((a, b) => a - b),
      history: history.slice(-80),
    },
  });

  return { character: updated, levelsGained, pointsAdded };
}

function appendHistory(history: ProgressionEvent[], event: ProgressionEvent): ProgressionEvent[] {
  return [...history, event].slice(-80);
}

export function awardCharacterXp(
  character: SoloCharacter,
  xpAmount: number,
  reason = 'Marco narrativo',
): { character: SoloCharacter; leveledUp: boolean; levelsGained: number[]; pointsAdded: number } {
  const normalized = normalizeCharacterProgression(character);
  const safeXp = Math.max(0, Math.round(Number.isFinite(xpAmount) ? xpAmount : 0));
  if (safeXp <= 0) {
    return { character: normalized, leveledUp: false, levelsGained: [], pointsAdded: 0 };
  }

  const progression = normalized.progression!;
  const now = new Date().toISOString();
  let working: SoloCharacter = {
    ...normalized,
    progression: {
      ...progression,
      xp: progression.xp + safeXp,
      history: appendHistory(progression.history, {
        id: createLocalId(),
        timestamp: now,
        type: 'xp_gain',
        level: normalized.level ?? 1,
        xpDelta: safeXp,
        summary: `+${safeXp} XP (${reason})`,
      }),
    },
  };

  const allLevelsGained: number[] = [];
  let totalPointsAdded = 0;

  for (let guard = 0; guard < 20; guard += 1) {
    const currentLevel = working.level ?? 1;
    const prog = working.progression!;
    const needed = xpRequiredForNextLevel(currentLevel, prog.config);
    if (prog.xp < needed) break;

    working = {
      ...working,
      progression: {
        ...prog,
        xp: prog.xp - needed,
      },
    };
    const result = levelUpCharacter(working, currentLevel + 1, reason);
    working = result.character;
    allLevelsGained.push(...result.levelsGained);
    totalPointsAdded += result.pointsAdded;
    if (result.levelsGained.length === 0) break;
  }

  return {
    character: working,
    leveledUp: allLevelsGained.length > 0,
    levelsGained: allLevelsGained,
    pointsAdded: totalPointsAdded,
  };
}

export function allocateAttributePoint(
  character: SoloCharacter,
  attribute: AttributeKey,
  delta: 1 | -1,
): { ok: boolean; character: SoloCharacter; error?: string } {
  const normalized = normalizeCharacterProgression(character);
  const progression = normalized.progression!;
  const config = progression.config;
  const currentValue = normalized.attributes[attribute] ?? 0;
  const label = ATTRIBUTE_LABELS[attribute];
  const now = new Date().toISOString();

  if (delta === 1) {
    if (progression.availablePoints < 1) {
      return {
        ok: false,
        character: normalized,
        error: 'Nenhum ponto disponível para distribuir. Suba de nível para ganhar mais pontos.',
      };
    }
    if (currentValue >= config.maxAttributeValue) {
      return {
        ok: false,
        character: normalized,
        error: `${label} já atingiu o limite máximo (${config.maxAttributeValue}).`,
      };
    }

    const nextValue = currentValue + 1;
    const updated = recalculateDerivedStats({
      ...normalized,
      attributes: {
        ...normalized.attributes,
        [attribute]: nextValue,
      },
      progression: {
        ...progression,
        availablePoints: progression.availablePoints - 1,
        totalPointsSpent: progression.totalPointsSpent + 1,
        history: appendHistory(progression.history, {
          id: createLocalId(),
          timestamp: now,
          type: 'attribute_spend',
          level: normalized.level ?? 1,
          attribute,
          previousValue: currentValue,
          newValue: nextValue,
          pointsDelta: -1,
          summary: `${label}: ${currentValue} → ${nextValue} (-1 ponto)`,
        }),
      },
    });
    return { ok: true, character: updated };
  }

  const baseValue = Math.max(config.minAttributeValue, progression.baseAttributes[attribute] ?? 0);
  if (currentValue <= baseValue) {
    return {
      ok: false,
      character: normalized,
      error: `${label} não pode ficar abaixo do valor base inicial (${baseValue}).`,
    };
  }
  if (progression.totalPointsSpent <= 0) {
    return {
      ok: false,
      character: normalized,
      error: 'Não há pontos distribuídos para devolver.',
    };
  }

  const nextValue = currentValue - 1;
  const updated = recalculateDerivedStats({
    ...normalized,
    attributes: {
      ...normalized.attributes,
      [attribute]: nextValue,
    },
    progression: {
      ...progression,
      availablePoints: progression.availablePoints + 1,
      totalPointsSpent: progression.totalPointsSpent - 1,
      history: appendHistory(progression.history, {
        id: createLocalId(),
        timestamp: now,
        type: 'attribute_refund',
        level: normalized.level ?? 1,
        attribute,
        previousValue: currentValue,
        newValue: nextValue,
        pointsDelta: 1,
        summary: `${label}: ${currentValue} → ${nextValue} (+1 ponto devolvido)`,
      }),
    },
  });
  return { ok: true, character: updated };
}

export function updateProgressionConfig(
  character: SoloCharacter,
  patch: Partial<ProgressionConfig>,
): SoloCharacter {
  const normalized = normalizeCharacterProgression(character);
  const progression = normalized.progression!;
  const nextConfig = normalizeProgressionConfig({
    ...progression.config,
    ...patch,
    derivedScaling: {
      ...progression.config.derivedScaling,
      ...(patch.derivedScaling || {}),
    },
  });

  return recalculateDerivedStats({
    ...normalized,
    progression: {
      ...progression,
      config: nextConfig,
      history: appendHistory(progression.history, {
        id: createLocalId(),
        timestamp: new Date().toISOString(),
        type: 'config_change',
        level: normalized.level ?? 1,
        summary: `Regra de progressão atualizada (${nextConfig.pointsPerLevel} pts/nível, máx. atributo ${nextConfig.maxAttributeValue}).`,
      }),
    },
  });
}
