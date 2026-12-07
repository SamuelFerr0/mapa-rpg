export interface RollOptions {
  quantity?: number;
  modifier?: number;
  advantage?: boolean;
  disadvantage?: boolean;
  keepHighest?: number;
  keepLowest?: number;
  explosive?: boolean;
}

export interface RollResult {
  formula: string;
  diceType: string;
  quantity: number;
  modifier: number;
  rolls: number[];
  total: number;
  advantage?: boolean;
  disadvantage?: boolean;
  keptHighest?: number;
  keptLowest?: number;
  exploded?: number[];
}

export function parseDiceType(type: string): number {
  const t = type.toLowerCase().trim();
  if (t === 'f' || t === 'fate' || t === 'fudge') return -1;
  if (t === 'percentile' || t === 'd100') return 100;
  const m = t.match(/^d(\d+)$/);
  if (m) return parseInt(m[1], 10);
  const n = parseInt(t, 10);
  if (Number.isFinite(n) && n > 0) return n;
  throw new Error(`Tipo de dado inválido: ${type}`);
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
  } = opts;

  const faces = parseDiceType(diceType);
  const isFate = faces === -1;
  const isPercentile = diceType.toLowerCase() === 'percentile' || diceType.toLowerCase() === 'd100';

  const rollFate = (): number => Math.floor(Math.random() * 3) - 1;
  const rollPercentile = (): number => Math.floor(Math.random() * 100) + 1;

  const rollSingle = (): number => {
    if (isFate) return rollFate();
    if (isPercentile) return rollPercentile();
    return Math.floor(Math.random() * faces) + 1;
  };

  let rolls: number[] = Array.from({ length: quantity }, () => rollSingle());
  const exploded: number[] = [];

  if (explosive && !isFate && !isPercentile) {
    let i = 0;
    while (i < rolls.length) {
      if (rolls[i] === faces) {
        const extra = rollSingle();
        rolls.push(extra);
        exploded.push(rolls.length - 1);
        i++;
      } else {
        i++;
      }
    }
  }

  let keptHighest: number | undefined;
  let keptLowest: number | undefined;
  if ((advantage || disadvantage) && quantity >= 1) {
    const pool = quantity >= 2 ? rolls.slice(0, 2) : [rolls[0], rollSingle()];
    if (advantage) keptHighest = Math.max(...pool);
    if (disadvantage) keptLowest = Math.min(...pool);
  }

  if (keepHighest !== undefined && keepHighest > 0 && keepHighest < rolls.length) {
    rolls = rolls.slice().sort((a, b) => b - a).slice(0, keepHighest);
  }
  if (keepLowest !== undefined && keepLowest > 0 && keepLowest < rolls.length) {
    rolls = rolls.slice().sort((a, b) => a - b).slice(0, keepLowest);
  }

  const baseTotal = rolls.reduce((a, b) => a + b, 0);
  const total = baseTotal + modifier;

  const baseDiceType = isFate ? 'fate' : isPercentile ? 'd100' : `d${faces}`;
  const formula = `${quantity}${baseDiceType}${modifier >= 0 ? '+' : ''}${modifier}`;

  return {
    formula,
    diceType: baseDiceType,
    quantity,
    modifier,
    rolls,
    total,
    ...(advantage ? { advantage: true } : {}),
    ...(disadvantage ? { disadvantage: true } : {}),
    ...(keptHighest !== undefined ? { keptHighest } : {}),
    ...(keptLowest !== undefined ? { keptLowest } : {}),
    ...(exploded.length > 0 ? { exploded } : {}),
  };
}

export function formatRollResult(r: RollResult): string {
  const parts = r.rolls.join(', ');
  const modStr = r.modifier >= 0 ? ` + ${r.modifier}` : ` - ${Math.abs(r.modifier)}`;
  const explStr = r.exploded?.length ? ` (explodiu: ${r.exploded.join(', ')})` : '';
  const advStr = r.advantage ? ' [VANTAGEM]' : r.disadvantage ? ' [DESVANTAGEM]' : '';
  return `${r.formula}${modStr}${explStr}${advStr} → ${r.total}  (${parts})`;
}
