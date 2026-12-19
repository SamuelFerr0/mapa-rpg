import { describe, expect, it } from 'vitest';
import { generateMapScene } from './map-generation';
import { createWorldState, interactWithPoi } from './world-state';

describe('Fluxo Completo de Campanha (Etapas A–F)', () => {
  it('Etapa A–F: vila medieval → entrada na ferraria → retorno à vila → mansão abandonada → alteração persistente', async () => {
    // Etapa A & B: Início em vila medieval
    const village = await generateMapScene('Uma pequena vila medieval com praça, casas, vegetação e ferraria', 0, 'diorama');
    expect(village.objects.some((o) => o.variant === 'house')).toBe(true);
    expect(village.objects.some((o) => o.variant === 'well')).toBe(true);

    // Etapa C: Entrada na ferraria
    const smithy = await generateMapScene('entro na ferraria', 0, 'diorama');
    expect(smithy.objects.some((o) => o.variant === 'anvil')).toBe(true);
    expect(smithy.objects.some((o) => o.label === 'Fornalha Acesa')).toBe(true);
    expect(smithy.objects.some((o) => o.label === 'Chaminé da Forja')).toBe(true);

    // Etapa D: Retorno à vila (mesmo resultado determinístico preservado)
    const villageReturn = await generateMapScene('Uma pequena vila medieval com praça, casas, vegetação e ferraria', 0, 'diorama');
    expect(villageReturn.objects.length).toBe(village.objects.length);

    // Etapa E: Novo local — mansão abandonada
    const mansion = await generateMapScene('mansão gótica abandonada com dois pavimentos e porão', 0, 'diorama');
    expect(mansion.objects.some((o) => o.position.y < 0)).toBe(true);
    expect(mansion.objects.some((o) => o.position.y >= 3.6)).toBe(true);
    expect(mansion.objects.some((o) => o.variant === 'stairs')).toBe(true);

    // Etapa F: Alterações persistentes no WorldState
    const world = createWorldState('Mansão Abandonada', mansion.objects);
    const doorPoi = world.pointsOfInterest.find((p) => p.category === 'door');
    expect(doorPoi).toBeDefined();
    const res = interactWithPoi(world, doorPoi!.id, 'open');
    expect(res.ok).toBe(true);
    expect(res.world.objects.find((o) => o.id === doorPoi!.objectId)?.open).toBe(true);
  });
});
