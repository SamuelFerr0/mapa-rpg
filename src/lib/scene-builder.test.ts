import { describe, expect, it } from 'vitest';
import { buildGeneratedScene, buildProceduralFallback, MAX_SCENE_OBJECTS } from './scene-builder';

let sequence = 0;
const id = () => `object-${sequence++}`;
const assets = new Set(['ArmChair_01']);

describe('scene-builder', () => {
  it('constrói sala, abertura, mobília e ambiente a partir do JSON da IA', () => {
    const scene = buildGeneratedScene(JSON.stringify({
      environment: { backgroundColor: '#101010', fogColor: '#202020', ambientColor: '#ffffff', weather: 'rain' },
      rooms: [{ x: 0, z: 0, width: 10, depth: 8, openings: [{ side: 'south', width: 1.5, type: 'door' }] }],
      objects: [{ kind: 'furniture', variant: 'sofa', position: { x: 2, y: 0, z: -2 } }],
    }), assets, id);
    expect(scene.objects.some((object) => object.kind === 'floor')).toBe(true);
    expect(scene.objects.some((object) => object.kind === 'wall')).toBe(true);
    expect(scene.objects.some((object) => object.kind === 'door')).toBe(true);
    expect(scene.objects.some((object) => object.variant === 'sofa')).toBe(true);
    expect(scene.environment.weather).toBe('rain');
  });

  it('rejeita modelos externos não autorizados', () => {
    expect(() => buildGeneratedScene(JSON.stringify({ objects: [{ kind: 'asset', assetId: 'ModeloInventado' }] }), assets, id))
      .toThrow(/asset desconhecido/);
  });

  it('gera fallback determinístico, rico e jogável', () => {
    const first = buildProceduralFallback('floresta com acampamento à noite e chuva');
    const second = buildProceduralFallback('floresta com acampamento à noite e chuva');
    expect(first.objects.length).toBeGreaterThan(15);
    expect(first.environment.weather).toBe('rain');
    expect(first.environment.timeOfDay).toBe('night');
    expect(first.objects.map(({ id: _id, ...object }) => object)).toEqual(second.objects.map(({ id: _id, ...object }) => object));

    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const allIds = [...first.objects, ...second.objects].map((object) => object.id);
    expect(allIds.every((objectId) => uuidPattern.test(objectId))).toBe(true);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('respeita o orçamento máximo da cena', () => {
    const response = JSON.stringify({ objects: Array.from({ length: 320 }, () => ({ kind: 'furniture', variant: 'crate', position: { x: 8, z: 8 } })) });
    const scene = buildGeneratedScene(response, assets, id);
    expect(scene.objects).toHaveLength(MAX_SCENE_OBJECTS);
  });

  it('apoia objetos flutuantes no piso, coloca velas em mesas e expande grupos amplos', () => {
    const scene = buildGeneratedScene(JSON.stringify({
      objects: [
        { kind: 'floor', variant: 'terrain', material: 'grass', dimensions: { x: 36, y: 0.1, z: 36 }, position: { x: 0, y: 0.5, z: 0 } },
        { kind: 'furniture', variant: 'table', material: 'wood', position: { x: 4, y: 1.5, z: -4 } },
        { kind: 'light', variant: 'candle', position: { x: 4, y: 3.5, z: -4 } },
        { kind: 'vegetation', variant: 'tree', count: 12, area: { x: 0, z: 0, width: 34, depth: 34 } },
        { kind: 'furniture', variant: 'bench', count: 3, position: { x: -16, y: 2, z: -10 }, step: { x: 0, z: 2.5 } },
      ],
    }), assets, id);

    const floor = scene.objects.find((object) => object.kind === 'floor');
    const table = scene.objects.find((object) => object.variant === 'table');
    const candle = scene.objects.find((object) => object.variant === 'candle');
    const trees = scene.objects.filter((object) => object.variant === 'tree');
    const benches = scene.objects.filter((object) => object.variant === 'bench');

    expect(floor?.position.y).toBe(0);
    expect(table?.position.y).toBe(0);
    expect(candle?.position.y).toBeCloseTo(0.85, 2);
    expect(trees.length).toBeGreaterThanOrEqual(8);
    expect(benches).toHaveLength(3);
    expect(benches.every((bench) => bench.position.y === 0)).toBe(true);
    expect(benches[0].position.x).toBe(-16);
  });
});
