import { rollDice, rollExpression, type DiceRng } from '@/lib/dice';
import { createLocalId } from '@/lib/localWorkspace';
import { RPG_SKILLS, type AttributeKey } from '@/lib/rpg-system';
import type { SoloCharacter, SoloDiceType, SoloRollRequest } from '@/lib/solo-engine';

export type RollCategory = 'attack' | 'damage' | 'skill' | 'attribute' | 'saving_throw' | 'custom';

export type ActionEconomyMode = 'multi_roll_penalty' | 'independent_attacks' | 'strict_turn_limit';

export interface CampaignRulesConfig {
  actionEconomyMode: ActionEconomyMode;
  maxAttacksPerTurn: number;
  multiAttackPenaltyStep: number;
  defaultDcEasy: number;
  defaultDcMedium: number;
  defaultDcHard: number;
  criticalOn20: boolean;
  fumbleOn1: boolean;
}

export const DEFAULT_CAMPAIGN_RULES: CampaignRulesConfig = {
  actionEconomyMode: 'multi_roll_penalty',
  maxAttacksPerTurn: 2,
  multiAttackPenaltyStep: 2,
  defaultDcEasy: 10,
  defaultDcMedium: 15,
  defaultDcHard: 20,
  criticalOn20: true,
  fumbleOn1: true,
};

export interface SoloRollOutcome {
  id: string;
  request: SoloRollRequest;
  category: RollCategory;
  formula: string;
  diceType: string;
  rolls: number[];
  dropped?: number[];
  naturalRoll: number;
  modifier: number;
  total: number;
  dc: number | null;
  success: boolean | null;
  criticalSuccess: boolean;
  criticalFailure: boolean;
  margin: number | null;
  formattedSummary: string;
}

export interface ActionMechanicsAnalysis {
  declaredActionCount: number;
  isAttackAction: boolean;
  weaponMentioned?: string;
  ammoAvailable: number | null;
  allowedRolls: number;
  constraintNotice?: string;
  suggestedSkillId?: string;
  suggestedAttribute?: AttributeKey;
}

const NUMBER_WORDS_PT: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
};

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function normalizeCampaignRules(raw?: Partial<CampaignRulesConfig> | null): CampaignRulesConfig {
  const mode: ActionEconomyMode =
    raw?.actionEconomyMode === 'independent_attacks' ||
    raw?.actionEconomyMode === 'multi_roll_penalty' ||
    raw?.actionEconomyMode === 'strict_turn_limit'
      ? raw.actionEconomyMode
      : DEFAULT_CAMPAIGN_RULES.actionEconomyMode;

  const clampInt = (v: unknown, min: number, max: number, fb: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fb;
  };

  return {
    actionEconomyMode: mode,
    maxAttacksPerTurn: clampInt(raw?.maxAttacksPerTurn, 1, 10, DEFAULT_CAMPAIGN_RULES.maxAttacksPerTurn),
    multiAttackPenaltyStep: clampInt(raw?.multiAttackPenaltyStep, 0, 10, DEFAULT_CAMPAIGN_RULES.multiAttackPenaltyStep),
    defaultDcEasy: clampInt(raw?.defaultDcEasy, 5, 30, DEFAULT_CAMPAIGN_RULES.defaultDcEasy),
    defaultDcMedium: clampInt(raw?.defaultDcMedium, 8, 35, DEFAULT_CAMPAIGN_RULES.defaultDcMedium),
    defaultDcHard: clampInt(raw?.defaultDcHard, 12, 40, DEFAULT_CAMPAIGN_RULES.defaultDcHard),
    criticalOn20: raw?.criticalOn20 !== false,
    fumbleOn1: raw?.fumbleOn1 !== false,
  };
}

/**
 * Interpreta contagens de ações/ataques declaradas em português (números e palavras).
 */
export function parseActionCountPtBr(action: string): number {
  const norm = normalizeText(action);

  // Padrão numérico explícito com substantivo de repetição/ataque: "5 vezes", "3x", "4 tiros", "2 golpes"
  const numNounMatch = norm.match(
    /\b(\d{1,2})\s*(?:x\b|vez(?:es)?|tiros?|disparos?|ataques?|golpes?|flechas?|socos?|cortes?|rajadas?|espadadas?|tentativas?)\b/,
  );
  if (numNounMatch) {
    return Math.min(20, Math.max(1, Number(numNounMatch[1])));
  }

  // Padrão palavra numérica + substantivo: "cinco vezes", "duas vezes", "três tiros"
  const wordKeys = Object.keys(NUMBER_WORDS_PT).join('|');
  const wordNounRegex = new RegExp(
    `\\b(${wordKeys})\\s+(?:vez(?:es)?|tiros?|disparos?|ataques?|golpes?|flechas?|socos?|cortes?|rajadas?|espadadas?|tentativas?)\\b`,
  );
  const wordNounMatch = norm.match(wordNounRegex);
  if (wordNounMatch) {
    return Math.min(20, Math.max(1, NUMBER_WORDS_PT[wordNounMatch[1]] ?? 1));
  }

  // Verbo de ataque seguido diretamente de numeral: "disparo 4 contra", "ataco três"
  const verbNumRegex = new RegExp(
    `\\b(?:atir\\w*|dispar\\w*|atac\\w*|golpe\\w*|bat\\w*|acert\\w*)\\s+(?:(\\d{1,2})|(${wordKeys}))\\b`,
  );
  const verbMatch = norm.match(verbNumRegex);
  if (verbMatch) {
    const val = verbMatch[1] ? Number(verbMatch[1]) : NUMBER_WORDS_PT[verbMatch[2]] ?? 1;
    return Math.min(20, Math.max(1, val));
  }

  return 1;
}

export function extractWeaponAmmo(
  inventory: string[],
  action: string,
): { weapon?: string; ammo: number | null } {
  const normAction = normalizeText(action);
  const rangedAction = /\b(atir|dispar|tiros?|balas?|pistola|revolver|rifle|escopeta|arco|flecha|besta|virote)/.test(normAction);

  for (const item of inventory) {
    const normItem = normalizeText(item);
    const ammoMatch = normItem.match(/(\d+)\s*(?:flechas?|balas?|munic(?:ao|oes)|cartuchos?|virotes?|cargas?|tiros?)\b/);
    if (ammoMatch && (rangedAction || /arco|aljava|revolver|pistola|rifle|escopeta|arma|besta/.test(normItem))) {
      return { weapon: item, ammo: Number(ammoMatch[1]) };
    }
  }

  const fallbackWeapon = inventory.find((item) => {
    const normItem = normalizeText(item);
    return rangedAction
      ? /arco|revolver|pistola|rifle|escopeta|besta|arma/.test(normItem)
      : /espada|machado|adaga|faca|lanca|cajado|martelo|clava/.test(normItem);
  });

  return { weapon: fallbackWeapon, ammo: null };
}

export function inferSkillAndAttributeFromText(text: string): {
  skillId?: string;
  attribute?: AttributeKey;
  isAttackAction: boolean;
  isRangedAttack: boolean;
} {
  const norm = normalizeText(text);
  const isRangedAttack = /\b(atir|dispar|tiros?|pontaria|arco|flecha|pistola|revolver|rifle|escopeta|besta|mirar?)/.test(norm);
  const isMeleeAttack = /\b(luta|golp|espada|adaga|faca|machado|soco|chute|corpo a corpo|espadada)/.test(norm);
  const isGenericAttack = /\b(atac|inimig|alvo|acertar|combat)/.test(norm);

  if (isRangedAttack) return { skillId: 'pontaria', attribute: 'agilidade', isAttackAction: true, isRangedAttack: true };
  if (isMeleeAttack || isGenericAttack) return { skillId: 'luta', attribute: 'forca', isAttackAction: true, isRangedAttack: false };
  if (/\b(investig|fechadura|pista|examin|analis|procur|decifr|vasculh)/.test(norm)) {
    return { skillId: 'investigacao', attribute: 'intelecto', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(perceb|percepcao|observ|escut|ouvir|avist|notar|vigi)/.test(norm)) {
    return { skillId: 'percepcao', attribute: 'presenca', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(furtiv|escond|esgueir|silenci|camufl)/.test(norm)) {
    return { skillId: 'furtividade', attribute: 'agilidade', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(reflex|desvi|esquiv|pular|saltar rapido)/.test(norm)) {
    return { skillId: 'reflexos', attribute: 'agilidade', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(tecnolog|hack|computador|painel|eletronic|sistema|terminal|senh)/.test(norm)) {
    return { skillId: 'tecnologia', attribute: 'intelecto', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(medicin|curar|ferimento|sangrament|primeiros socorros|cirurg)/.test(norm)) {
    return { skillId: 'medicina', attribute: 'intelecto', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(ocult|ritual|sigilo|magia|arcano|maldic|runa)/.test(norm)) {
    return { skillId: 'ocultismo', attribute: 'intelecto', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(diplomac|persuad|convenc|negoci|acalm)/.test(norm)) {
    return { skillId: 'diplomacia', attribute: 'presenca', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(intimid|ameac|coagir)/.test(norm)) {
    return { skillId: 'intimidacao', attribute: 'presenca', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(atletis|escalar|nadar|correr|arromb|empurr|forcar)/.test(norm)) {
    return { skillId: 'atletismo', attribute: 'forca', isAttackAction: false, isRangedAttack: false };
  }
  if (/\b(sobreviv|rastrear|acamp|veneno|resistir|vigor)/.test(norm)) {
    return { skillId: 'sobrevivencia', attribute: 'vigor', isAttackAction: false, isRangedAttack: false };
  }

  return { isAttackAction: false, isRangedAttack: false };
}

export function resolveCharacterModifier(
  character: Pick<SoloCharacter, 'attributes' | 'skills'>,
  skillId?: string,
  attribute?: AttributeKey,
): number {
  if (skillId) {
    const normalizedId = normalizeText(skillId);
    const skillDef = RPG_SKILLS.find((s) => s.id === normalizedId || normalizeText(s.label) === normalizedId);
    if (skillDef) {
      const training = character.skills?.[skillDef.id] ?? 0;
      const attrVal = character.attributes[skillDef.attribute] ?? 0;
      return training + attrVal;
    }
  }
  if (attribute) {
    return character.attributes[attribute] ?? 0;
  }
  return 0;
}

export function analyzeActionMechanics(
  action: string,
  character: Pick<SoloCharacter, 'attributes' | 'skills' | 'inventory' | 'level'>,
  rulesInput?: Partial<CampaignRulesConfig> | null,
): ActionMechanicsAnalysis {
  const rules = normalizeCampaignRules(rulesInput);
  const declaredActionCount = parseActionCountPtBr(action);
  const inferred = inferSkillAndAttributeFromText(action);
  const ammoInfo = extractWeaponAmmo(character.inventory, action);

  let allowedRolls = declaredActionCount;
  const notices: string[] = [];

  if (inferred.isAttackAction) {
    if (rules.actionEconomyMode === 'strict_turn_limit') {
      const levelBonus = Math.floor((Math.max(1, character.level ?? 1) - 1) / 4);
      const turnLimit = rules.maxAttacksPerTurn + levelBonus;
      if (allowedRolls > turnLimit) {
        allowedRolls = turnLimit;
        notices.push(
          `Limite de economia de ações ativo: máximo de ${turnLimit} ataque(s) por turno (declarados ${declaredActionCount}).`,
        );
      }
    }

    if (ammoInfo.ammo !== null && ammoInfo.ammo < allowedRolls) {
      allowedRolls = Math.max(0, ammoInfo.ammo);
      notices.push(
        ammoInfo.ammo === 0
          ? `Sem munição disponível em "${ammoInfo.weapon}".`
          : `Munição limitada em "${ammoInfo.weapon}": apenas ${ammoInfo.ammo} disparo(s) possível(is).`,
      );
    }

    if (rules.actionEconomyMode === 'multi_roll_penalty' && allowedRolls > 1) {
      notices.push(
        `Ataques múltiplos no mesmo turno: cada ataque recebe sua própria rolagem com penalidade progressiva de -${rules.multiAttackPenaltyStep} por ataque adicional.`,
      );
    } else if (rules.actionEconomyMode === 'independent_attacks' && allowedRolls > 1) {
      notices.push(`Ataques independentes: geradas ${allowedRolls} rolagens separadas para cada disparo/golpe.`);
    }
  }

  return {
    declaredActionCount,
    isAttackAction: inferred.isAttackAction,
    weaponMentioned: ammoInfo.weapon,
    ammoAvailable: ammoInfo.ammo,
    allowedRolls,
    ...(notices.length ? { constraintNotice: notices.join(' ') } : {}),
    ...(inferred.skillId ? { suggestedSkillId: inferred.skillId } : {}),
    ...(inferred.attribute ? { suggestedAttribute: inferred.attribute } : {}),
  };
}

function defaultDcForCategory(category: RollCategory | undefined, rules: CampaignRulesConfig): number {
  if (category === 'damage') return 0;
  return rules.defaultDcMedium;
}

export function validateAndNormalizeTurnRolls(
  rawRolls: SoloRollRequest[],
  action: string,
  character: Pick<SoloCharacter, 'attributes' | 'skills' | 'inventory' | 'level'>,
  rulesInput?: Partial<CampaignRulesConfig> | null,
): { rolls: SoloRollRequest[]; mechanicsNotice?: string } {
  const rules = normalizeCampaignRules(rulesInput);
  const analysis = analyzeActionMechanics(action, character, rules);

  const enrichSingle = (req: SoloRollRequest): SoloRollRequest => {
    const inferredFromReason = inferSkillAndAttributeFromText(`${req.reason} ${req.skillId || ''}`);
    const skillId = req.skillId || inferredFromReason.skillId || analysis.suggestedSkillId;
    const attribute = req.attribute || inferredFromReason.attribute || analysis.suggestedAttribute;
    const category: RollCategory =
      req.category ||
      (inferredFromReason.isAttackAction ? 'attack' : skillId ? 'skill' : attribute ? 'attribute' : 'custom');

    const sheetMod = category === 'damage' ? 0 : resolveCharacterModifier(character, skillId, attribute);
    const modifier = req.modifier !== 0 || category === 'damage' ? req.modifier : sheetMod;
    const dc =
      category === 'damage'
        ? undefined
        : typeof req.dc === 'number' && Number.isFinite(req.dc)
          ? Math.max(1, Math.min(60, Math.round(req.dc)))
          : defaultDcForCategory(category, rules);

    return {
      ...req,
      id: req.id || createLocalId(),
      category,
      ...(skillId ? { skillId } : {}),
      ...(attribute ? { attribute } : {}),
      ...(dc !== undefined ? { dc } : {}),
      modifier,
    };
  };

  const enrichedRaw = rawRolls.map(enrichSingle);

  // Caso especial de múltiplas ações/ataques declarados pelo jogador
  if (analysis.isAttackAction && analysis.declaredActionCount > 1) {
    if (analysis.allowedRolls === 0) {
      return { rolls: [], mechanicsNotice: analysis.constraintNotice };
    }

    if (enrichedRaw.length <= 1) {
      const template = enrichedRaw[0];
      const skillId = template?.skillId || analysis.suggestedSkillId || 'luta';
      const attribute = template?.attribute || analysis.suggestedAttribute || 'forca';
      const baseMod = resolveCharacterModifier(character, skillId, attribute);
      const effectiveBaseMod =
        template && template.modifier !== 0 && template.category === 'attack' ? template.modifier : baseMod;
      const diceType: SoloDiceType = template?.diceType || 'd20';
      const quantity = diceType === template?.diceType && template?.quantity ? template.quantity : 1;
      const dc = template?.dc ?? rules.defaultDcMedium;
      const count = analysis.allowedRolls;

      const expanded: SoloRollRequest[] = Array.from({ length: count }, (_, idx) => {
        const penalty = rules.actionEconomyMode === 'multi_roll_penalty' ? idx * rules.multiAttackPenaltyStep : 0;
        const mod = effectiveBaseMod - penalty;
        const label = analysis.weaponMentioned ? ` (${analysis.weaponMentioned})` : '';
        return {
          id: createLocalId(),
          diceType,
          quantity,
          modifier: mod,
          reason: `Ataque ${idx + 1}/${count}${label}${penalty > 0 ? ` [-${penalty} múltiplo]` : ''}`,
          category: 'attack',
          skillId,
          attribute,
          dc,
          ...(template?.advantage ? { advantage: true } : {}),
          ...(template?.disadvantage ? { disadvantage: true } : {}),
          ...(template?.damageFormula ? { damageFormula: template.damageFormula } : {}),
          actionIndex: idx + 1,
          actionTotal: count,
        };
      });

      return {
        rolls: expanded,
        mechanicsNotice: analysis.constraintNotice,
      };
    }

    if (enrichedRaw.length > analysis.allowedRolls) {
      return {
        rolls: enrichedRaw.slice(0, analysis.allowedRolls),
        mechanicsNotice: analysis.constraintNotice,
      };
    }
  }

  return {
    rolls: enrichedRaw,
    ...(analysis.constraintNotice && enrichedRaw.length > 0 ? { mechanicsNotice: analysis.constraintNotice } : {}),
  };
}

export function executeRollRequest(
  request: SoloRollRequest,
  rng?: DiceRng,
  rulesInput?: Partial<CampaignRulesConfig> | null,
): SoloRollOutcome {
  const rules = normalizeCampaignRules(rulesInput);
  const category: RollCategory = request.category || 'skill';
  const dc =
    category === 'damage' || request.dc === undefined || !Number.isFinite(request.dc)
      ? null
      : Math.round(request.dc);

  let formula: string;
  let diceType: string;
  let rolls: number[];
  let dropped: number[] | undefined;
  let naturalRoll: number;
  let modifier: number;
  let total: number;

  if (request.formula && request.formula.trim()) {
    const expr = rollExpression(request.formula.trim(), rng);
    formula = expr.formula;
    const diceTerms = expr.terms.filter((t) => t.type === 'dice');
    rolls = diceTerms.flatMap((t) => t.result?.rolls || []);
    const droppedAll = diceTerms.flatMap((t) => t.result?.dropped || []);
    if (droppedAll.length) dropped = droppedAll;
    diceType = diceTerms.length === 1 && diceTerms[0].result ? diceTerms[0].result.diceType : 'mixed';
    naturalRoll = diceTerms.reduce((sum, t) => sum + t.total, 0);
    modifier = expr.total - naturalRoll;
    total = expr.total;
  } else {
    const result = rollDice(request.diceType, {
      quantity: request.quantity,
      modifier: request.modifier,
      advantage: request.advantage,
      disadvantage: request.disadvantage,
      rng,
    });
    formula = result.formula;
    diceType = result.diceType;
    rolls = result.rolls;
    if (result.dropped?.length) dropped = result.dropped;
    naturalRoll = result.rolls.reduce((sum, v) => sum + v, 0);
    modifier = result.modifier;
    total = result.total;
  }

  const isSingleD20 = diceType === 'd20' && rolls.length === 1;
  const criticalSuccess = isSingleD20 && rules.criticalOn20 && naturalRoll === 20;
  const criticalFailure = isSingleD20 && rules.fumbleOn1 && naturalRoll === 1;
  const success = dc === null ? null : total >= dc;
  const margin = dc === null ? null : total - dc;

  const modText = modifier >= 0 ? `+${modifier}` : `${modifier}`;
  const dcText = dc !== null ? `DT ${dc}` : 'Livre';
  const statusText =
    success === null
      ? 'Registrado'
      : criticalSuccess
        ? 'SUCESSO CRÍTICO'
        : criticalFailure
          ? 'FALHA CRÍTICA'
          : success
            ? 'SUCESSO'
            : 'FRACASSO';

  const formattedSummary = `${request.reason} — ${dcText} | Dado: ${formula} | Natural: ${naturalRoll} [${rolls.join(', ')}] | Mod: ${modText} | Final: ${total} → ${statusText}`;

  return {
    id: request.id || createLocalId(),
    request,
    category,
    formula,
    diceType,
    rolls,
    ...(dropped ? { dropped } : {}),
    naturalRoll,
    modifier,
    total,
    dc,
    success,
    criticalSuccess,
    criticalFailure,
    margin,
    formattedSummary,
  };
}

export function executeRollQueue(
  requests: SoloRollRequest[],
  rng?: DiceRng,
  rulesInput?: Partial<CampaignRulesConfig> | null,
): SoloRollOutcome[] {
  return requests.map((req) => executeRollRequest(req, rng, rulesInput));
}

export function formatRollOutcomeReport(outcomes: SoloRollOutcome[]): string {
  if (!outcomes.length) return '';
  return outcomes.map((o) => `🎲 ${o.formattedSummary}`).join('\n');
}

/**
 * Detecta se o LLM tentou inventar resultados de dados na narrativa antes da rolagem real do sistema.
 */
export function detectFabricatedDiceInNarrative(narrative: string, hasPendingRolls: boolean): boolean {
  if (!narrative.trim()) return false;
  const norm = normalizeText(narrative);
  const rolledPattern =
    /\b(voce\s+(?:tirou|rolou|obteve|conseguiu)\s+\d+|resultado\s+(?:da\s+rolagem|final)\s*[:=]\s*\d+|1?d20\s*[+-]\s*\d+\s*=\s*\d+)\b/;
  if (rolledPattern.test(norm)) return true;
  if (hasPendingRolls && /\b(sucesso\s+automatico|acertou\s+com\s+\d+|tirou\s+\d+\s+no\s+dado)\b/.test(norm)) {
    return true;
  }
  return false;
}
