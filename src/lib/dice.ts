/** A random source returning a finite number in the half-open interval [0, 1). */
export type DiceRng = () => number;

export interface RollOptions {
  quantity?: number;
  modifier?: number;
  advantage?: boolean;
  disadvantage?: boolean;
  keepHighest?: number;
  keepLowest?: number;
  explosive?: boolean;
  /** Optional deterministic source, primarily intended for tests. */
  rng?: DiceRng;
}

export interface RollResult {
  formula: string;
  diceType: string;
  /** Requested (and normally kept) quantity, before extra explosions. */
  quantity: number;
  modifier: number;
  /** Kept dice and explosion dice; these are the values included in total. */
  rolls: number[];
  total: number;
  advantage?: boolean;
  disadvantage?: boolean;
  keptHighest?: number;
  keptLowest?: number;
  /** Zero-based indices in rolls occupied by extra explosion dice. */
  exploded?: number[];
  /** Base dice excluded by advantage/disadvantage or keep rules. */
  dropped?: number[];
  explosionLimitReached?: boolean;
  /** Presente quando o resultado consolidado veio de rollExpression. */
  expression?: RollExpressionResult;
}

export interface RollExpressionTerm {
  type: 'dice' | 'constant';
  /** Normalized unsigned term, such as "2d6" or "3". */
  formula: string;
  sign: 1 | -1;
  /** Signed contribution to the expression total. */
  total: number;
  result?: RollResult;
  value?: number;
}

export interface RollExpressionResult {
  formula: string;
  terms: RollExpressionTerm[];
  total: number;
}

export const MAX_DICE_FACES = 1000;
export const MAX_DICE_QUANTITY = 1000;
export const MAX_EXPLOSIONS_PER_DIE = 20;
const MAX_MODIFIER = 1_000_000;
const MAX_EXPRESSION_TERMS = 100;
const UINT32_RANGE = 0x1_0000_0000;

function assertInteger(value: number, name: string, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} deve ser um inteiro entre ${min} e ${max}.`);
  }
  return value;
}

/** Returns the number of faces, or -1 for Fate/Fudge dice. */
export function parseDiceType(type: string): number {
  if (typeof type !== 'string') {
    throw new TypeError('O tipo de dado deve ser uma string.');
  }

  const normalized = type.trim().toLowerCase();
  if (normalized === 'f' || normalized === 'df' || normalized === 'fate' || normalized === 'fudge') {
    return -1;
  }
  if (normalized === 'percentile' || normalized === 'd%' || normalized === '%') {
    return 100;
  }

  const match = normalized.match(/^(?:d)?(\d+)$/);
  if (!match) {
    throw new Error(`Tipo de dado inválido: ${type}`);
  }

  const faces = Number(match[1]);
  if (!Number.isSafeInteger(faces) || faces < 2 || faces > MAX_DICE_FACES) {
    throw new RangeError(`O dado deve ter entre 2 e ${MAX_DICE_FACES} faces: ${type}`);
  }
  return faces;
}

/**
 * Cryptographically uniform integer in [0, sides). Rejection sampling avoids
 * the modulo bias caused by simply taking a random 32-bit word modulo sides.
 */
function secureRandomInt(sides: number): number {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    // Older/non-secure browser contexts may not expose WebCrypto at all.
    return Math.floor(Math.random() * sides);
  }

  const rejectionLimit = UINT32_RANGE - (UINT32_RANGE % sides);
  const buffer = new Uint32Array(1);
  let word: number;
  do {
    cryptoApi.getRandomValues(buffer);
    word = buffer[0];
  } while (word >= rejectionLimit);
  return word % sides;
}

function randomInt(sides: number, rng?: DiceRng): number {
  if (rng === undefined) return secureRandomInt(sides);
  if (typeof rng !== 'function') throw new TypeError('rng deve ser uma função.');

  const sample = rng();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError('rng deve retornar um número finito no intervalo [0, 1).');
  }
  return Math.floor(sample * sides);
}

function rollSingle(faces: number, rng?: DiceRng): number {
  return faces === -1 ? randomInt(3, rng) - 1 : randomInt(faces, rng) + 1;
}

function modifierSuffix(modifier: number): string {
  if (modifier > 0) return `+${modifier}`;
  if (modifier < 0) return `-${Math.abs(modifier)}`;
  return '';
}

export function rollDice(diceType: string, opts: RollOptions = {}): RollResult {
  const {
    quantity = 1,
    modifier = 0,
    advantage = false,
    disadvantage = false,
    keepHighest,
    keepLowest,
    explosive = false,
    rng,
  } = opts;

  assertInteger(quantity, 'A quantidade', 1, MAX_DICE_QUANTITY);
  assertInteger(modifier, 'O modificador', -MAX_MODIFIER, MAX_MODIFIER);

  if (advantage && disadvantage) {
    throw new Error('Vantagem e desvantagem não podem ser usadas ao mesmo tempo.');
  }
  if (keepHighest !== undefined && keepLowest !== undefined) {
    throw new Error('Use keepHighest ou keepLowest, não ambos.');
  }
  if ((advantage || disadvantage) && (keepHighest !== undefined || keepLowest !== undefined)) {
    throw new Error('Vantagem/desvantagem já definem a regra de manter dados.');
  }

  const faces = parseDiceType(diceType);
  const isFate = faces === -1;
  const usesAdvantagePool = advantage || disadvantage;

  // Generalized advantage: roll one extra die and keep the requested quantity.
  // For the common 1d20 case this is exactly roll two, keep highest/lowest.
  const poolSize = quantity + (usesAdvantagePool ? 1 : 0);
  assertInteger(poolSize, 'A quantidade total', 1, MAX_DICE_QUANTITY + 1);

  let keepCount = quantity;
  let keepDirection: 'highest' | 'lowest' | null = null;
  if (keepHighest !== undefined) {
    keepCount = assertInteger(keepHighest, 'keepHighest', 1, quantity);
    keepDirection = 'highest';
  } else if (keepLowest !== undefined) {
    keepCount = assertInteger(keepLowest, 'keepLowest', 1, quantity);
    keepDirection = 'lowest';
  } else if (advantage) {
    keepDirection = 'highest';
  } else if (disadvantage) {
    keepDirection = 'lowest';
  }

  const baseRolls = Array.from({ length: poolSize }, () => rollSingle(faces, rng));
  let keptRolls = baseRolls;
  let dropped: number[] = [];

  if (keepDirection) {
    const indexed = baseRolls.map((value, index) => ({ value, index }));
    indexed.sort((a, b) => {
      const difference = keepDirection === 'highest' ? b.value - a.value : a.value - b.value;
      return difference || a.index - b.index;
    });

    const keptIndices = new Set(indexed.slice(0, keepCount).map((entry) => entry.index));
    keptRolls = baseRolls.filter((_, index) => keptIndices.has(index));
    dropped = baseRolls.filter((_, index) => !keptIndices.has(index));
  }

  const rolls = [...keptRolls];
  const exploded: number[] = [];
  let explosionLimitReached = false;

  // Fate dice do not have a maximum numbered face and therefore do not explode.
  const canExplode = explosive && !isFate;
  if (canExplode) {
    for (const initialValue of keptRolls) {
      let previousValue = initialValue;
      for (let explosion = 0; explosion < MAX_EXPLOSIONS_PER_DIE; explosion += 1) {
        if (previousValue !== faces) break;
        const extra = rollSingle(faces, rng);
        exploded.push(rolls.length);
        rolls.push(extra);
        previousValue = extra;
        if (explosion === MAX_EXPLOSIONS_PER_DIE - 1 && extra === faces) {
          explosionLimitReached = true;
        }
      }
    }
  }

  const normalizedModifier = modifier === 0 ? 0 : modifier;
  const diceSubtotal = rolls.reduce((sum, value) => sum + value, 0);
  const total = diceSubtotal + normalizedModifier;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError('O total excedeu o limite de inteiros seguros.');
  }

  const baseDiceType = isFate ? 'fate' : `d${faces}`;
  const notation = isFate ? 'dF' : `d${faces}`;
  let formula = `${poolSize}${notation}`;
  if (keepDirection) formula += `k${keepDirection === 'highest' ? 'h' : 'l'}${keepCount}`;
  if (canExplode) formula += '!';
  formula += modifierSuffix(normalizedModifier);

  return {
    formula,
    diceType: baseDiceType,
    quantity,
    modifier: normalizedModifier,
    rolls,
    total,
    ...(advantage ? { advantage: true } : {}),
    ...(disadvantage ? { disadvantage: true } : {}),
    ...(keepDirection === 'highest' ? { keptHighest: keepCount } : {}),
    ...(keepDirection === 'lowest' ? { keptLowest: keepCount } : {}),
    ...(exploded.length > 0 ? { exploded } : {}),
    ...(dropped.length > 0 ? { dropped } : {}),
    ...(explosionLimitReached ? { explosionLimitReached: true } : {}),
  };
}

/**
 * Evaluates an additive dice expression without eval. Supported terms include
 * d6, 2d6, 4d6kh3, 1d8!, d100, d%, dF and signed integer constants.
 */
export function rollExpression(expression: string, rng?: DiceRng): RollExpressionResult {
  if (typeof expression !== 'string' || !expression.trim()) {
    throw new Error('A expressão de dados não pode estar vazia.');
  }
  if (rng !== undefined && typeof rng !== 'function') {
    throw new TypeError('rng deve ser uma função.');
  }

  const source = expression.trim();
  const terms: RollExpressionTerm[] = [];
  let position = 0;
  let pendingSign: 1 | -1 = 1;
  let totalDice = 0;

  const skipWhitespace = () => {
    while (position < source.length && /\s/.test(source[position])) position += 1;
  };

  while (position < source.length) {
    skipWhitespace();
    if (position >= source.length) break;

    if (terms.length > 0) {
      const separator = source[position];
      if (separator !== '+' && separator !== '-') {
        throw new Error(`Operador esperado na posição ${position + 1}.`);
      }
      pendingSign = separator === '-' ? -1 : 1;
      position += 1;
      skipWhitespace();
    } else if (source[position] === '+' || source[position] === '-') {
      pendingSign = source[position] === '-' ? -1 : 1;
      position += 1;
      skipWhitespace();
    }

    if (position >= source.length) {
      throw new Error('A expressão não pode terminar com um operador.');
    }
    if (terms.length >= MAX_EXPRESSION_TERMS) {
      throw new RangeError(`A expressão aceita no máximo ${MAX_EXPRESSION_TERMS} termos.`);
    }

    const remaining = source.slice(position);
    const diceMatch = remaining.match(/^(\d*)\s*d\s*(f|%|\d+)(?:\s*(kh|kl)\s*(\d+))?(\s*!)?/i);
    let term: RollExpressionTerm;
    let consumed: number;

    if (diceMatch) {
      const quantity = diceMatch[1] ? Number(diceMatch[1]) : 1;
      const rawFaces = diceMatch[2].toLowerCase();
      const diceType = rawFaces === 'f' ? 'fate' : rawFaces === '%' ? 'd100' : `d${rawFaces}`;
      const keepCount = diceMatch[4] ? Number(diceMatch[4]) : undefined;
      const keepRule = diceMatch[3]?.toLowerCase();

      totalDice += quantity;
      if (totalDice > MAX_DICE_QUANTITY) {
        throw new RangeError(`A expressão aceita no máximo ${MAX_DICE_QUANTITY} dados.`);
      }

      const result = rollDice(diceType, {
        quantity,
        ...(keepRule === 'kh' ? { keepHighest: keepCount } : {}),
        ...(keepRule === 'kl' ? { keepLowest: keepCount } : {}),
        explosive: Boolean(diceMatch[5]),
        rng,
      });
      term = {
        type: 'dice',
        formula: result.formula,
        sign: pendingSign,
        total: pendingSign * result.total,
        result,
      };
      consumed = diceMatch[0].length;
    } else {
      const constantMatch = remaining.match(/^\d+/);
      if (!constantMatch) {
        throw new Error(`Termo de dados inválido na posição ${position + 1}.`);
      }
      const value = Number(constantMatch[0]);
      assertInteger(value, 'A constante', 0, MAX_MODIFIER);
      term = {
        type: 'constant',
        formula: String(value),
        sign: pendingSign,
        total: pendingSign * value,
        value,
      };
      consumed = constantMatch[0].length;
    }

    terms.push(term);
    position += consumed;
  }

  if (terms.length === 0) throw new Error('Nenhum termo válido foi encontrado.');

  const total = terms.reduce((sum, term) => sum + term.total, 0);
  if (!Number.isSafeInteger(total)) {
    throw new RangeError('O total da expressão excedeu o limite de inteiros seguros.');
  }

  const formula = terms
    .map((term, index) => {
      const prefix = index === 0 ? (term.sign === -1 ? '-' : '') : (term.sign === -1 ? ' - ' : ' + ');
      return `${prefix}${term.formula}`;
    })
    .join('');

  return { formula, terms, total };
}

export function formatRollResult(r: RollResult): string {
  const details = [`dados: ${r.rolls.join(', ')}`];
  if (r.dropped?.length) details.push(`descartados: ${r.dropped.join(', ')}`);
  if (r.exploded?.length) {
    const explosionValues = r.exploded.map((index) => r.rolls[index]).filter((value) => value !== undefined);
    details.push(`explosões: ${explosionValues.join(', ')}`);
  }
  if (r.explosionLimitReached) details.push('limite de explosões atingido');
  const advantage = r.advantage ? ' [VANTAGEM]' : r.disadvantage ? ' [DESVANTAGEM]' : '';
  // The modifier already appears exactly once in formula.
  return `${r.formula}${advantage} → ${r.total} (${details.join('; ')})`;
}
