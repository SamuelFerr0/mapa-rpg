import { describe, expect, it } from 'vitest';
import {
  createPilotVillageBlueprint,
  findRegionAtPosition,
  generateWorldFromBlueprint,
  getObjectsInActiveRegion,
} from './world-builder';
import { OPEN_WORLD_LIMIT } from './world-blueprint';
import { getObjectDimensions } from './spatial-validator';

describe('World Builder (Modo B — Continuous World & Protótipo Treb Ciach-inspired)', () => {
  it('gera o vilarejo piloto com todos os elementos obrigatórios, neblina, landmarks, NPCs 2D e POIs', () => {
    const bp = createPilotVillageBlueprint(2026);
    const { objects, environment, worldState } = generateWorldFromBlueprint(bp);

    expect(bp.mode).toBe('continuous_world');
    expect(bp.regions.length).toBeGreaterThanOrEqual(6);
    expect(bp.landmarks.some((l) => l.kind === 'tower' && l.framedBy === 'b-arch')).toBe(true);
    expect(bp.waterBodies.some((w) => w.kind === 'lake')).toBe(true);
    expect(bp.roads.length).toBeGreaterThanOrEqual(3);
    expect(environment.weather).toBe('fog');
    expect(worldState.npcs.length).toBeGreaterThanOrEqual(2);
    expect(worldState.pointsOfInterest.length).toBeGreaterThanOrEqual(2);

    // Nenhum objeto gigante atravessando o mapa ou fora do limite aberto
    for (const obj of objects) {
      expect(Math.abs(obj.position.x)).toBeLessThanOrEqual(OPEN_WORLD_LIMIT);
      expect(Math.abs(obj.position.z)).toBeLessThanOrEqual(OPEN_WORLD_LIMIT);
      if (obj.kind !== 'floor') {
        const dim = getObjectDimensions(obj);
        expect(dim.x).toBeLessThanOrEqual(12);
      }
    }
  });

  it('é reproduzível pela mesma seed e suporta streaming de região ativa', () => {
    const a = generateWorldFromBlueprint(createPilotVillageBlueprint(777));
    const b = generateWorldFromBlueprint(createPilotVillageBlueprint(777));
    expect(a.objects.length).toBe(b.objects.length);
    expect(a.objects[0].position).toEqual(b.objects[0].position);

    const active = getObjectsInActiveRegion(a.objects, { x: 0, z: 0 }, 30);
    expect(active.length).toBeLessThan(a.objects.length);
    expect(findRegionAtPosition(createPilotVillageBlueprint(777).regions, { x: 0, z: 0 })?.id).toBe('reg-village');
  });
});
