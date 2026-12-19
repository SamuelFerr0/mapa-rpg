import { describe, expect, it } from 'vitest';
import {
  buildGothicMansionComplex,
  buildRuralHouseComplex,
  buildSmithyComplex,
} from './architecture-archetypes';
import { buildSemanticGridScene } from './procedural-layout';
import { TERRAIN_MATERIALS } from './terrain-materials';

describe('Reconstrução Visual e Arquitetônica — Testes Obrigatórios A, B e C', () => {
  it('Teste A — Vila com Ferraria: praça, casas, ferraria com chaminé/fornalha/bigorna/bancada/barris e iluminação', () => {
    const village = buildSemanticGridScene({ theme: 'village', outdoor: true, groundMaterial: 'grass' });
    const smithy = buildSmithyComplex({ x: 13, z: -1 });

    expect(village.objects.some((o) => o.variant === 'well')).toBe(true);
    expect(village.objects.some((o) => o.variant === 'house')).toBe(true);
    expect(smithy.objects.some((o) => o.label === 'Chaminé da Forja')).toBe(true);
    expect(smithy.objects.some((o) => o.label === 'Fornalha Acesa')).toBe(true);
    expect(smithy.objects.some((o) => o.variant === 'anvil')).toBe(true);
    expect(smithy.objects.some((o) => o.variant === 'workbench')).toBe(true);
    expect(smithy.objects.some((o) => o.assetId === 'Barrel_01')).toBe(true);
  });

  it('Teste B — Mansão Gótica: 2+ pavimentos, porão, >= 10 ambientes funcionais, escadas e telhado', () => {
    const mansion = buildGothicMansionComplex({ abandoned: true, includeBasement: true, floors: 2 });

    expect(mansion.floors).toBeGreaterThanOrEqual(2);
    expect(mansion.hasBasement).toBe(true);
    expect(mansion.roomNames.length).toBeGreaterThanOrEqual(10);
    expect(mansion.roomNames).toEqual(
      expect.arrayContaining([
        'Porão',
        'Hall de Entrada',
        'Biblioteca',
        'Sala de Jantar',
        'Cozinha',
        'Quarto Principal',
        'Banheiro',
      ]),
    );
    expect(mansion.objects.some((o) => o.variant === 'stairs' && o.position.y < 0)).toBe(true);
    expect(mansion.objects.some((o) => o.variant === 'stairs' && o.position.y === 0)).toBe(true);
    expect(mansion.objects.some((o) => o.kind === 'ceiling' && o.position.y >= 7)).toBe(true);
  });

  it('Teste C — Casa Rural: terreno natural, grama, terra, caminho, cerca, varanda e interior mobiliado', () => {
    const rural = buildRuralHouseComplex();

    expect(TERRAIN_MATERIALS.grama_verde.supportsInstancedGrass).toBe(true);
    expect(rural.objects.some((o) => o.label === 'Terreno Natural')).toBe(true);
    expect(rural.objects.some((o) => o.label === 'Caminho de Acesso')).toBe(true);
    expect(rural.objects.some((o) => o.label === 'Varanda')).toBe(true);
    expect(rural.objects.some((o) => o.variant === 'fence')).toBe(true);
    expect(rural.objects.some((o) => o.assetId === 'GothicBed_01')).toBe(true);
    expect(rural.objects.some((o) => o.assetId === 'WoodenTable_01')).toBe(true);
  });
});
