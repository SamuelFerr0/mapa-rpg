// Vitest is intentionally supplied by the host test runner, not added to app dependencies.
// @ts-ignore -- The application itself does not require Vitest to be installed.
import { describe, expect, it } from 'vitest';
import {
  MAX_EXPLOSIONS_PER_DIE,
  formatRollResult,
  parseDiceType,
  rollDice,
  rollExpression,
  type DiceRng,
} from './dice';

function sequenceRng(...samples: number[]): DiceRng {
  let index = 0;
  return () => {
    if (index >= samples.length) throw new Error('O RNG de teste ficou sem valores.');
    return samples[index++];
  };
}

function faceSample(faces: number, face: number): number {
  return face === faces ? 0.999999999 : (face - 1) / faces;
}

function faceRng(faces: number, ...facesToRoll: number[]): DiceRng {
  return sequenceRng(...facesToRoll.map((face) => faceSample(faces, face)));
}

describe('parseDiceType', () => {
  it('aceita dados padrão, incomuns, percentil e Fate', () => {
    expect(parseDiceType('d2')).toBe(2);
    expect(parseDiceType('D9')).toBe(9);
    expect(parseDiceType('d10')).toBe(10);
    expect(parseDiceType('d12')).toBe(12);
    expect(parseDiceType('d100')).toBe(100);
    expect(parseDiceType('percentile')).toBe(100);
    expect(parseDiceType('d%')).toBe(100);
    expect(parseDiceType('dF')).toBe(-1);
    expect(parseDiceType('fudge')).toBe(-1);
    expect(parseDiceType('1000')).toBe(1000);
  });

  it('rejeita tipos fora dos limites ou parcialmente válidos', () => {
    expect(() => parseDiceType('d1')).toThrow(RangeError);
    expect(() => parseDiceType('d1001')).toThrow(RangeError);
    expect(() => parseDiceType('d6xyz')).toThrow();
    expect(() => parseDiceType('Infinity')).toThrow();
    expect(() => parseDiceType('')).toThrow();
  });
});

describe('rollDice', () => {
  it('rola d2, d9, d10, d12 e d100 dentro dos limites', () => {
    const cases = [
      ['d2', 2],
      ['d9', 9],
      ['d10', 10],
      ['d12', 12],
      ['d100', 100],
    ] as const;

    for (const [type, faces] of cases) {
      const result = rollDice(type, { quantity: 2, rng: faceRng(faces, 1, faces) });
      expect(result.rolls).toEqual([1, faces]);
      expect(result.total).toBe(faces + 1);
      expect(result.rolls.every((roll) => Number.isInteger(roll) && roll >= 1 && roll <= faces)).toBe(true);
    }
  });

  it('normaliza percentil para d100 mantendo o intervalo 1..100', () => {
    const result = rollDice('percentile', { quantity: 2, rng: faceRng(100, 100, 1) });
    expect(result.diceType).toBe('d100');
    expect(result.formula).toBe('2d100');
    expect(result.rolls).toEqual([100, 1]);
  });

  it('valida quantidade, modificador, keep e RNG', () => {
    expect(() => rollDice('d6', { quantity: 0 })).toThrow(RangeError);
    expect(() => rollDice('d6', { quantity: 1.5 })).toThrow(RangeError);
    expect(() => rollDice('d6', { quantity: Number.POSITIVE_INFINITY })).toThrow(RangeError);
    expect(() => rollDice('d6', { modifier: Number.NaN })).toThrow(RangeError);
    expect(() => rollDice('d6', { modifier: 0.5 })).toThrow(RangeError);
    expect(() => rollDice('d6', { quantity: 2, keepHighest: 3 })).toThrow(RangeError);
    expect(() => rollDice('d6', { advantage: true, disadvantage: true })).toThrow();
    expect(() => rollDice('d6', { rng: () => 1 })).toThrow(RangeError);
    expect(() => rollDice('d6', { rng: () => Number.NaN })).toThrow(RangeError);
  });

  it('aplica vantagem e desvantagem ao total e registra descartes', () => {
    const advantage = rollDice('d20', { advantage: true, rng: faceRng(20, 7, 19) });
    expect(advantage.formula).toBe('2d20kh1');
    expect(advantage.rolls).toEqual([19]);
    expect(advantage.dropped).toEqual([7]);
    expect(advantage.total).toBe(19);
    expect(advantage.keptHighest).toBe(1);

    const disadvantage = rollDice('d20', { disadvantage: true, rng: faceRng(20, 17, 4) });
    expect(disadvantage.formula).toBe('2d20kl1');
    expect(disadvantage.rolls).toEqual([4]);
    expect(disadvantage.dropped).toEqual([17]);
    expect(disadvantage.total).toBe(4);
  });

  it('mantém exatamente os dados escolhidos por keepHighest e keepLowest', () => {
    const highest = rollDice('d6', { quantity: 4, keepHighest: 3, rng: faceRng(6, 6, 2, 4, 5) });
    expect(highest.formula).toBe('4d6kh3');
    expect(highest.rolls).toEqual([6, 4, 5]);
    expect(highest.dropped).toEqual([2]);
    expect(highest.total).toBe(15);
    expect(highest.keptHighest).toBe(3);

    const lowest = rollDice('d6', { quantity: 3, keepLowest: 2, rng: faceRng(6, 6, 2, 4) });
    expect(lowest.rolls).toEqual([2, 4]);
    expect(lowest.dropped).toEqual([6]);
    expect(lowest.total).toBe(6);
  });

  it('inclui explosões no total sem permitir repetição infinita', () => {
    const result = rollDice('d6', { explosive: true, rng: faceRng(6, 6, 6, 3) });
    expect(result.formula).toBe('1d6!');
    expect(result.rolls).toEqual([6, 6, 3]);
    expect(result.exploded).toEqual([1, 2]);
    expect(result.total).toBe(15);

    const capped = rollDice('d6', { explosive: true, rng: () => 0.999999999 });
    expect(capped.rolls).toHaveLength(MAX_EXPLOSIONS_PER_DIE + 1);
    expect(capped.exploded).toHaveLength(MAX_EXPLOSIONS_PER_DIE);
    expect(capped.total).toBe(6 * (MAX_EXPLOSIONS_PER_DIE + 1));
    expect(capped.explosionLimitReached).toBe(true);
  });

  it('usa os três resultados equiprováveis de Fate/Fudge', () => {
    const result = rollDice('dF', { quantity: 3, rng: sequenceRng(0, 0.5, 0.999999) });
    expect(result.diceType).toBe('fate');
    expect(result.formula).toBe('3dF');
    expect(result.rolls).toEqual([-1, 0, 1]);
    expect(result.total).toBe(0);
  });
});

describe('rollExpression', () => {
  it('avalia múltiplos termos e normaliza a fórmula', () => {
    const rng = sequenceRng(faceSample(6, 2), faceSample(6, 5), faceSample(4, 3));
    const result = rollExpression(' 2d6 + 1d4 + 3 ', rng);

    expect(result.formula).toBe('2d6 + 1d4 + 3');
    expect(result.total).toBe(13);
    expect(result.terms).toHaveLength(3);
    expect(result.terms[0].result?.rolls).toEqual([2, 5]);
    expect(result.terms[1].result?.rolls).toEqual([3]);
    expect(result.terms[2]).toMatchObject({ type: 'constant', value: 3, sign: 1, total: 3 });
  });

  it('suporta keep, explosivos e modificadores negativos', () => {
    const kept = rollExpression('4d6kh3', faceRng(6, 6, 2, 4, 5));
    expect(kept.formula).toBe('4d6kh3');
    expect(kept.total).toBe(15);
    expect(kept.terms[0].result?.dropped).toEqual([2]);

    const expression = rollExpression('2d20 + 5 - 3', faceRng(20, 20, 1));
    expect(expression.formula).toBe('2d20 + 5 - 3');
    expect(expression.total).toBe(23);
    expect(expression.terms[2]).toMatchObject({ type: 'constant', value: 3, sign: -1, total: -3 });

    const negativeTerm = rollExpression('-1d4 + 2', faceRng(4, 3));
    expect(negativeTerm.formula).toBe('-1d4 + 2');
    expect(negativeTerm.total).toBe(-1);
  });

  it('aceita Fate em expressões', () => {
    const result = rollExpression('3dF - 2', sequenceRng(0, 0.5, 0.999999));
    expect(result.formula).toBe('3dF - 2');
    expect(result.total).toBe(-2);
    expect(result.terms[0].result?.rolls).toEqual([-1, 0, 1]);
  });

  it('rejeita expressões incompletas ou malformadas sem eval', () => {
    expect(() => rollExpression('', () => 0.5)).toThrow();
    expect(() => rollExpression('2d6 +', () => 0.5)).toThrow();
    expect(() => rollExpression('2d6 1d4', () => 0.5)).toThrow();
    expect(() => rollExpression('globalThis.process', () => 0.5)).toThrow();
    expect(() => rollExpression('2d6; alert(1)', () => 0.5)).toThrow();
  });
});

describe('formatRollResult', () => {
  it('não repete o modificador que já está na fórmula', () => {
    const result = rollDice('d6', { quantity: 2, modifier: 3, rng: faceRng(6, 4, 6) });
    expect(formatRollResult(result)).toBe('2d6+3 → 13 (dados: 4, 6)');

    const negative = rollDice('d10', { modifier: -3, rng: faceRng(10, 7) });
    expect(formatRollResult(negative)).toBe('1d10-3 → 4 (dados: 7)');
  });
});
