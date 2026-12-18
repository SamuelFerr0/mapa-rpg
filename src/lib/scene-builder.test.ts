import { describe, expect, it } from 'vitest';
import { buildGeneratedScene, buildProceduralFallback, MAX_SCENE_OBJECTS } from './scene-builder';
import { buildArchitecturalScene, detectExplicitLocationChange } from './architectural-blueprints';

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
    const response = JSON.stringify({ objects: Array.from({ length: 380 }, () => ({ kind: 'furniture', variant: 'crate', position: { x: 8, z: 8 } })) });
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

  it('separa salas sobrepostas em corte 3/4, encosta armários na parede e vira cadeiras para a mesa', () => {
    const scene = buildGeneratedScene(JSON.stringify({
      rooms: [
        { x: 0, z: 0, width: 12, depth: 10, openings: [{ side: 'south', width: 1.6, type: 'door' }] },
        { x: 4, z: 0, width: 10, depth: 10 },
      ],
      objects: [
        { kind: 'furniture', variant: 'server_rack', material: 'metal', position: { x: -2, y: 0, z: -4.2 }, rotationY: 1.9 },
        { kind: 'furniture', variant: 'workbench', material: 'metal', position: { x: 0, y: 0, z: -1 }, rotationY: 0.2 },
        { kind: 'furniture', variant: 'stool', material: 'metal', position: { x: 0, y: 0, z: 0.4 }, rotationY: 0 },
      ],
    }), assets, id);

    const floors = scene.objects.filter((object) => object.kind === 'floor');
    expect(floors).toHaveLength(2);
    // Salas antes sobrepostas (distância 4 < (12+10)/2=11) agora ficam encostadas borda-com-borda
    expect(Math.abs(floors[1].position.x - floors[0].position.x)).toBeCloseTo(11, 1);

    const walls = scene.objects.filter((object) => object.kind === 'wall');
    // Paredes frontais externas em corte baixo (0.48m) e paredes de fundo altas (>= 2.8m)
    expect(walls.some((w) => (w.dimensions?.y ?? 3) < 0.6)).toBe(true);
    expect(walls.some((w) => (w.dimensions?.y ?? 0) >= 2.8)).toBe(true);

    const rack = scene.objects.find((object) => object.variant === 'server_rack');
    expect(rack?.rotationY).toBe(0); // encostado na parede norte olhando para dentro (+Z)

    const stool = scene.objects.find((object) => object.variant === 'stool');
    // Banqueta em z=0.4 olhando para bancada em z=-1 -> rotationY ~ PI (-3.1416 ou +3.1416)
    expect(Math.abs(stool?.rotationY ?? 0)).toBeGreaterThan(2.9);
  });

  it('gera cidade moderna (Resident Evil) e complexo laboratorial 4-salas sem peças medievais e detecta troca de cena', () => {
    const city = buildArchitecturalScene('contexto de resident evil, comecei no meio da cidade', id);
    expect(city.objects.some((o) => o.variant === 'police_car')).toBe(true);
    expect(city.objects.some((o) => o.variant === 'building_modern')).toBe(true);
    expect(city.objects.some((o) => o.variant === 'streetlight')).toBe(true);
    expect(city.objects.some((o) => o.variant === 'house' || o.variant === 'torch')).toBe(false);

    const change = detectExplicitLocationChange('agora estou em um laboratorio subterraneo', 'contexto de resident evil, meio da cidade');
    expect(change?.changed).toBe(true);
    expect(change?.archetype).toBe('modern_laboratory');

    const lab = buildArchitecturalScene('estou em um laboratorio da umbrella', id);
    expect(lab.objects.filter((o) => o.kind === 'floor').length).toBeGreaterThanOrEqual(4);
    expect(lab.objects.some((o) => o.variant === 'lab_tank')).toBe(true);
    expect(lab.objects.some((o) => o.variant === 'server_rack')).toBe(true);
    expect(lab.objects.some((o) => o.variant === 'ceiling_light')).toBe(true);
    expect(lab.objects.some((o) => o.variant === 'lantern' || o.variant === 'torch')).toBe(false);
  });
});
