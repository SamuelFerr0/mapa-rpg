import type { AttributeKey } from './rpg-system';

export type CampaignGenre =
  | 'medieval_fantasy'
  | 'survival_horror'
  | 'scifi'
  | 'investigation'
  | 'custom';

export type ProgressionModel = 'xp' | 'milestone';
export type DiceSystemType = 'd20' | '2d6' | '3d6' | 'd100' | 'custom';
export type IdentityCategory = 'class' | 'profession' | 'archetype' | 'background' | 'specialization' | 'none';
export type SkillMasteryLevel = 'untrained' | 'trained' | 'expert' | 'master';

export interface CampaignSkillRule {
  id: string;
  label: string;
  category: 'combat' | 'exploration' | 'knowledge' | 'interaction';
  attribute: AttributeKey;
}

export interface CampaignIdentityOption {
  id: string;
  category: IdentityCategory;
  name: string;
  description: string;
  grantMechanicalBonuses: boolean;
  startingBonuses?: Partial<Record<AttributeKey, number>>;
  trainedSkills?: string[];
}

export interface CampaignSheetRules {
  genre: CampaignGenre;
  settingName: string;
  progressionModel: ProgressionModel;
  xpTable: number[];
  attributePointsPerLevel: number;
  attributeGrantLevels: number[];
  maxAttributeValue: number;
  diceSystem: DiceSystemType;
  customDiceFormula?: string;
  identityCategory: IdentityCategory;
  allowNoClass: boolean;
  identityOptions: CampaignIdentityOption[];
  showEnergy: boolean;
  energyLabel: string;
  showSanity: boolean;
  showMagic: boolean;
  allowNarrativeHealing: boolean;
  requireKitForHealing: boolean;
  proficiencyBonuses: Record<SkillMasteryLevel, number>;
  skills: CampaignSkillRule[];
  defaultDcs: { easy: number; medium: number; hard: number };
}

export function createMedievalFantasyRules(): CampaignSheetRules {
  return {
    genre: 'medieval_fantasy',
    settingName: 'Fantasia Medieval',
    progressionModel: 'xp',
    xpTable: [0, 100, 300, 600, 1000, 1500, 2100],
    attributePointsPerLevel: 2,
    attributeGrantLevels: [2, 3, 4, 5, 6],
    maxAttributeValue: 10,
    diceSystem: 'd20',
    identityCategory: 'class',
    allowNoClass: true,
    identityOptions: [
      { id: 'warrior', category: 'class', name: 'Guerreiro', description: 'Combatente marcial', grantMechanicalBonuses: true, trainedSkills: ['luta', 'atletismo'] },
      { id: 'mage', category: 'class', name: 'Mago', description: 'Conjurador arcano', grantMechanicalBonuses: true, trainedSkills: ['ocultismo', 'investigacao'] },
      { id: 'rogue', category: 'class', name: 'Ladino', description: 'Especialista furtivo', grantMechanicalBonuses: true, trainedSkills: ['furtividade', 'percepcao'] },
    ],
    showEnergy: true,
    energyLabel: 'Mana',
    showSanity: false,
    showMagic: true,
    allowNarrativeHealing: true,
    requireKitForHealing: false,
    proficiencyBonuses: { untrained: 0, trained: 2, expert: 4, master: 6 },
    skills: [
      { id: 'luta', label: 'Combate corpo a corpo', category: 'combat', attribute: 'forca' },
      { id: 'pontaria', label: 'Pontaria', category: 'combat', attribute: 'agilidade' },
      { id: 'furtividade', label: 'Furtividade', category: 'exploration', attribute: 'agilidade' },
      { id: 'percepcao', label: 'Percepção', category: 'exploration', attribute: 'presenca' },
      { id: 'ocultismo', label: 'Arcanismo / Ocultismo', category: 'knowledge', attribute: 'intelecto' },
      { id: 'diplomacia', label: 'Persuasão', category: 'interaction', attribute: 'presenca' },
    ],
    defaultDcs: { easy: 10, medium: 15, hard: 20 },
  };
}

export function createSurvivalHorrorRules(): CampaignSheetRules {
  return {
    genre: 'survival_horror',
    settingName: 'Survival Horror / Biohazard',
    progressionModel: 'milestone',
    xpTable: [0, 100, 250, 500],
    attributePointsPerLevel: 1,
    attributeGrantLevels: [2, 4, 6],
    maxAttributeValue: 6,
    diceSystem: 'd20',
    identityCategory: 'profession',
    allowNoClass: true,
    identityOptions: [
      { id: 'cop', category: 'profession', name: 'Policial', description: 'Treinamento tático urbano', grantMechanicalBonuses: true, trainedSkills: ['pontaria', 'investigacao'] },
      { id: 'medic', category: 'profession', name: 'Médico', description: 'Atendimento de emergência', grantMechanicalBonuses: true, trainedSkills: ['medicina', 'percepcao'] },
      { id: 'survivor', category: 'profession', name: 'Sobrevivente', description: 'Civil adaptável', grantMechanicalBonuses: false },
    ],
    showEnergy: false,
    energyLabel: 'Fôlego',
    showSanity: true,
    showMagic: false,
    allowNarrativeHealing: true,
    requireKitForHealing: false,
    proficiencyBonuses: { untrained: 0, trained: 2, expert: 4, master: 5 },
    skills: [
      { id: 'pontaria', label: 'Armas de fogo', category: 'combat', attribute: 'agilidade' },
      { id: 'luta', label: 'Combate corpo a corpo', category: 'combat', attribute: 'forca' },
      { id: 'sobrevivencia', label: 'Sobrevivência', category: 'exploration', attribute: 'vigor' },
      { id: 'furtividade', label: 'Furtividade', category: 'exploration', attribute: 'agilidade' },
      { id: 'percepcao', label: 'Percepção', category: 'exploration', attribute: 'presenca' },
      { id: 'medicina', label: 'Medicina', category: 'knowledge', attribute: 'intelecto' },
      { id: 'investigacao', label: 'Investigação', category: 'knowledge', attribute: 'intelecto' },
    ],
    defaultDcs: { easy: 11, medium: 15, hard: 19 },
  };
}

export interface DynamicSheetView {
  genre: CampaignGenre;
  identityLabel: string;
  showEnergy: boolean;
  energyLabel: string;
  showSanity: boolean;
  showMagic: boolean;
  skills: CampaignSkillRule[];
}

export function getDynamicSheetFields(rules: CampaignSheetRules): DynamicSheetView {
  const identityLabelMap: Record<IdentityCategory, string> = {
    class: 'Classe',
    profession: 'Profissão',
    archetype: 'Arquétipo',
    background: 'Histórico',
    specialization: 'Especialização',
    none: 'Sem classe',
  };
  return {
    genre: rules.genre,
    identityLabel: identityLabelMap[rules.identityCategory],
    showEnergy: rules.showEnergy,
    energyLabel: rules.energyLabel,
    showSanity: rules.showSanity,
    showMagic: rules.showMagic,
    skills: rules.skills,
  };
}

export interface BalancedRollInput {
  rules: CampaignSheetRules;
  skillId?: string;
  attributeValue: number;
  mastery?: SkillMasteryLevel;
  situationalModifier?: number;
  dc?: number;
  naturalRoll: number;
}

export interface BalancedRollResult {
  diceFormula: string;
  naturalRoll: number;
  attributeModifier: number;
  proficiencyBonus: number;
  situationalModifier: number;
  total: number;
  dc?: number;
  success?: boolean;
}

export function calculateBalancedRoll(input: BalancedRollInput): BalancedRollResult {
  const { rules, attributeValue, mastery = 'untrained', situationalModifier = 0, dc, naturalRoll } = input;
  const diceFormula = rules.diceSystem === 'custom' && rules.customDiceFormula
    ? rules.customDiceFormula
    : rules.diceSystem === 'd100'
      ? '1d100'
      : rules.diceSystem === '2d6' || rules.diceSystem === '3d6'
        ? rules.diceSystem
        : '1d20';

  const attributeModifier = Math.max(-3, Math.min(10, attributeValue));
  // Proficiência aplicada uma única vez a partir da escala configurada na campanha
  const proficiencyBonus = rules.proficiencyBonuses[mastery] ?? 0;
  const clampedSituational = Math.max(-10, Math.min(10, situationalModifier));
  const total = naturalRoll + attributeModifier + proficiencyBonus + clampedSituational;

  return {
    diceFormula,
    naturalRoll,
    attributeModifier,
    proficiencyBonus,
    situationalModifier: clampedSituational,
    total,
    dc,
    success: dc !== undefined ? total >= dc : undefined,
  };
}

export interface NarrativeHealingResult {
  previousHealth: number;
  newHealth: number;
  delta: number;
  usedKit: boolean;
  reason: string;
}

export function applyNarrativeHealthChange(params: {
  currentHealth: number;
  maxHealth: number;
  delta: number;
  rules: CampaignSheetRules;
  hasMedicalKit?: boolean;
  reason?: string;
}): { ok: boolean; result?: NarrativeHealingResult; error?: string } {
  const { currentHealth, maxHealth, delta, rules, hasMedicalKit = false, reason = 'Ajuste narrativo do mestre' } = params;
  if (delta > 0 && rules.requireKitForHealing && !hasMedicalKit) {
    return { ok: false, error: 'Esta campanha exige um kit médico ou item de cura para recuperar vida.' };
  }
  const safeMax = Math.max(1, maxHealth);
  const clamped = Math.max(0, Math.min(safeMax, currentHealth + delta));
  return {
    ok: true,
    result: {
      previousHealth: currentHealth,
      newHealth: clamped,
      delta: clamped - currentHealth,
      usedKit: delta > 0 && rules.requireKitForHealing && hasMedicalKit,
      reason,
    },
  };
}
