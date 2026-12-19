import { describe, expect, it } from 'vitest';
import { generateWorldV2 } from './world-v2';

describe('Pipeline v2 (WorldBrief → WorldPlan → Validador de Fidelidade) — Testes Obrigatórios', () => {
  it('Teste A — Vila medieval com ferraria atende todos os requisitos', () => {
    const desc =
      'Uma pequena vila medieval construída em uma região rural, com casas de pedra e madeira, ruas de terra e paralelepípedos, vegetação ao redor, uma praça central, uma ferraria em funcionamento, pequenas áreas comerciais e construções distribuídas de forma coerente. A ferraria deve ter fornalha, chaminé, bigorna, ferramentas, bancada, materiais e área de trabalho.';
    const res = generateWorldV2(desc);

    expect(res.brief.scenarioType).toBe('village');
    expect(res.fidelity.passed).toBe(true);
    expect(res.fidelity.missingElements).toEqual([]);
    expect(res.objects.some((o) => o.variant === 'anvil')).toBe(true);
    expect(res.objects.some((o) => o.variant === 'well')).toBe(true);
  });

  it('Teste B — Mansão gótica abandonada com 2+ pavimentos, biblioteca e porão', () => {
    const desc =
      'Uma mansão gótica abandonada, grande, com pelo menos dois pavimentos, fachada imponente, telhados complexos, janelas altas, escadaria central, hall de entrada, biblioteca, salão principal, cozinha, sala de jantar, dormitórios, corredores, banheiros e porão.';
    const res = generateWorldV2(desc);

    expect(res.brief.scenarioType).toBe('mansion');
    expect(res.brief.abandoned).toBe(true);
    expect(res.brief.includeBasement).toBe(true);
    expect(res.brief.minFloors).toBeGreaterThanOrEqual(2);
    expect(res.fidelity.passed).toBe(true);
    expect(res.objects.some((o) => o.position.y < 0)).toBe(true);
    expect(res.objects.some((o) => o.position.y >= 3.6)).toBe(true);
  });

  it('Teste C — Casa rural em floresta com terreno irregular, riacho, trilha e varanda', () => {
    const desc =
      'Uma casa rural isolada em uma região de floresta, com terreno irregular, grama, terra, pedras, árvores, arbustos, trilha de acesso, pequeno riacho e uma construção de madeira com varanda, cozinha, sala, quartos e área de armazenamento.';
    const res = generateWorldV2(desc);

    expect(res.brief.scenarioType).toBe('rural');
    expect(res.brief.relief).toBe('hills');
    expect(res.brief.hasStreamOrRiver).toBe(true);
    expect(res.fidelity.passed).toBe(true);
    expect(res.objects.some((o) => o.label === 'Riacho Natural')).toBe(true);
    expect(res.objects.some((o) => o.label === 'Elevação Noroeste')).toBe(true);
    expect(res.objects.some((o) => o.label === 'Varanda')).toBe(true);
  });
});
