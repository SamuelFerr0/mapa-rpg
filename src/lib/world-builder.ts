import type { SceneObject } from '@/types';
import { createLocalId } from './localWorkspace';
import { createNpc2DProfile, npcProfileToSceneObject } from './npc-2d';
import type { SceneEnvironment } from './scene-builder';
import { validateAndRepairScene } from './spatial-validator';
import {
  OPEN_WORLD_LIMIT,
  type WorldBlueprint,
  type WorldRegion,
} from './world-blueprint';
import { createWorldState, type WorldState } from './world-state';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Distribuição orgânica por zona com distância mínima (Poisson-like) e seed reproduzível.
 */
function sampleZonedPoints(
  rng: () => number,
  center: { x: number; z: number },
  radius: number,
  count: number,
  minDist: number,
): Array<{ x: number; z: number }> {
  const pts: Array<{ x: number; z: number }> = [];
  let attempts = 0;
  while (pts.length < count && attempts < count * 12) {
    attempts += 1;
    const angle = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * radius;
    const x = Number((center.x + Math.cos(angle) * r).toFixed(2));
    const z = Number((center.z + Math.sin(angle) * r).toFixed(2));
    if (pts.every((p) => Math.hypot(p.x - x, p.z - z) >= minDist)) {
      pts.push({ x, z });
    }
  }
  return pts;
}

export function createPilotVillageBlueprint(seed = 2026): WorldBlueprint {
  const npcFerenc = createNpc2DProfile({
    id: 'npc-ancora-vila',
    name: 'Vaelen, o Sineiro',
    appearance: 'Capa escura gasta, lanterna de latão e olhar atento',
    personality: 'Reservado, conhece os segredos da torre e das ruínas',
    narrativeRole: 'Guardião da praça e da igreja',
    location: 'Praça Central',
    playerRelation: 'neutral',
    knownInfo: ['A torre antiga emite um zumbido quando a neblina desce.'],
    position: { x: -3.5, y: 0, z: 2.5 },
    visualSeed: 'vaelen-sineiro-2026',
  });

  const npcColona = createNpc2DProfile({
    id: 'npc-fazendeira',
    name: 'Mira da Fazenda',
    appearance: 'Chapéu de palha, avental de linho e botas de barro',
    personality: 'Prática e preocupada com o gado perto da floresta',
    narrativeRole: 'Fazendeira local',
    location: 'Fazenda Afastada',
    playerRelation: 'friendly',
    knownInfo: ['Pegadas estranhas surgiram perto da entrada da caverna.'],
    position: { x: 46, y: 0, z: 30 },
    visualSeed: 'mira-fazendeira-2026',
  });

  return {
    id: 'pilot-treb-inspired-village',
    name: 'Vale de Bruma Alta (Protótipo)',
    seed,
    mode: 'continuous_world',
    dimensions: { width: 220, depth: 220 },
    atmosphere: {
      timeOfDay: 'dusk',
      weather: 'fog',
      backgroundColor: '#111820',
      fogColor: '#1a2530',
      fogNear: 18,
      fogFar: 95,
      ambientColor: '#9ab4c9',
      ambientIntensity: 0.72,
      fov: 50,
    },
    regions: [
      { id: 'reg-village', name: 'Praça e Vilarejo', biome: 'village', center: { x: 0, z: 0 }, radius: 28, discovered: true },
      { id: 'reg-farm', name: 'Fazenda Afastada', biome: 'farmland', center: { x: 48, z: 32 }, radius: 22, discovered: false },
      { id: 'reg-lake', name: 'Lago Silencioso', biome: 'lake', center: { x: -42, z: 26 }, radius: 24, discovered: false },
      { id: 'reg-forest', name: 'Floresta Nebulosa', biome: 'forest', center: { x: -44, z: -36 }, radius: 34, discovered: false },
      { id: 'reg-ruins', name: 'Ruínas Antigas', biome: 'ruins', center: { x: 38, z: -42 }, radius: 22, discovered: false },
      { id: 'reg-cave', name: 'Caverna da Encosta', biome: 'cave', center: { x: -58, z: -68 }, radius: 18, discovered: false },
    ],
    roads: [
      {
        id: 'road-main',
        name: 'Estrada Principal',
        kind: 'main_road',
        material: 'dirt',
        width: 5.5,
        points: [{ x: 0, z: 55 }, { x: 0, z: 0 }, { x: 0, z: -55 }],
      },
      {
        id: 'trail-farm',
        name: 'Trilha da Fazenda',
        kind: 'trail',
        material: 'dirt',
        width: 3.0,
        points: [{ x: 0, z: 10 }, { x: 24, z: 20 }, { x: 48, z: 32 }],
      },
      {
        id: 'trail-ruins',
        name: 'Trilha das Ruínas e Torre',
        kind: 'trail',
        material: 'stone',
        width: 3.0,
        points: [{ x: 0, z: -12 }, { x: 20, z: -26 }, { x: 38, z: -42 }],
      },
    ],
    waterBodies: [
      { id: 'water-lake', name: 'Lago Silencioso', kind: 'lake', center: { x: -42, z: 26 }, dimensions: { x: 26, z: 20 } },
    ],
    buildings: [
      { id: 'b-church', name: 'Igreja do Sino', role: 'church', position: { x: 0, y: 0, z: -18 }, rotationY: 0, material: 'stone', color: '#6b655f', scale: { x: 1.4, y: 1.4, z: 1.4 }, hasInterior: true },
      { id: 'b-house-1', name: 'Casa do Ferreiro', role: 'smithy', position: { x: -14, y: 0, z: -6 }, rotationY: Math.PI / 2, material: 'stone', color: '#5c554e', scale: { x: 1.15, y: 1.1, z: 1.15 } },
      { id: 'b-house-2', name: 'Casa de Madeira', role: 'house', position: { x: 14, y: 0, z: -6 }, rotationY: -Math.PI / 2, material: 'wood', color: '#7a553a', scale: { x: 1.0, y: 1.0, z: 1.0 } },
      { id: 'b-house-3', name: 'Estalagem', role: 'tavern', position: { x: -14, y: 0, z: 10 }, rotationY: Math.PI / 2, material: 'plaster', color: '#9c8b75', scale: { x: 1.1, y: 1.05, z: 1.05 }, hasInterior: true },
      { id: 'b-windmill', name: 'Moinho de Vento', role: 'windmill', position: { x: 28, y: 0, z: 14 }, rotationY: -0.4, material: 'wood', color: '#826348', scale: { x: 1.1, y: 1.8, z: 1.1 } },
      { id: 'b-farmhouse', name: 'Casa da Fazenda', role: 'farmhouse', position: { x: 52, y: 0, z: 34 }, rotationY: -Math.PI / 2, material: 'wood', color: '#6b4d37', scale: { x: 1.1, y: 1.0, z: 1.1 } },
      { id: 'b-arch', name: 'Arco de Pedra', role: 'arch', position: { x: 18, y: 0, z: -28 }, rotationY: -0.75, material: 'stone', color: '#625e59', scale: { x: 1.0, y: 1.2, z: 1.0 } },
      { id: 'b-tower', name: 'Torre Distante', role: 'tower', position: { x: 58, y: 0, z: -68 }, rotationY: 0, material: 'stone', color: '#4d4a46', scale: { x: 1.4, y: 3.2, z: 1.4 } },
      { id: 'b-ruin', name: 'Ruínas Antigas', role: 'ruin', position: { x: 38, y: 0, z: -42 }, rotationY: 0.3, material: 'stone', color: '#585652', scale: { x: 1.2, y: 1.0, z: 1.2 } },
      { id: 'b-cave', name: 'Entrada da Caverna', role: 'cave_entrance', position: { x: -58, y: 0, z: -68 }, rotationY: 0.6, material: 'stone', color: '#3b3936', scale: { x: 1.4, y: 1.2, z: 1.4 } },
    ],
    landmarks: [
      { id: 'lm-tower', name: 'Torre Distante', kind: 'tower', position: { x: 58, y: 0, z: -68 }, height: 14.5, visibilityRadius: 110, framedBy: 'b-arch' },
      { id: 'lm-church', name: 'Igreja do Sino', kind: 'church', position: { x: 0, y: 0, z: -18 }, height: 6.5, visibilityRadius: 70 },
      { id: 'lm-windmill', name: 'Moinho de Vento', kind: 'windmill', position: { x: 28, y: 0, z: 14 }, height: 8.2, visibilityRadius: 80 },
    ],
    npcs: [npcFerenc, npcColona],
    pointsOfInterest: [
      {
        id: 'poi-well-center',
        name: 'Poço da Praça Central',
        category: 'fountain',
        position: { x: 0, y: 0, z: 0 },
        rotationY: 0,
        interactionRadius: 2.4,
        colliderRadius: 0.9,
        description: 'Um poço de pedra antigo no centro da praça do vilarejo.',
        state: 'active',
        allowedActions: ['observe', 'examine'],
        visible: true,
      },
      {
        id: 'poi-doc-church',
        name: 'Diário do Sineiro',
        category: 'collectible',
        position: { x: 2, y: 0, z: -13 },
        rotationY: 0,
        interactionRadius: 1.8,
        colliderRadius: 0.4,
        description: 'Páginas soltas mencionando a Torre Distante e a Caverna da Encosta.',
        state: 'active',
        allowedActions: ['observe', 'examine', 'collect'],
        visible: true,
        loot: ['Diário do Sineiro'],
      },
    ],
    narrativeHooks: [
      { id: 'hook-1', title: 'O Zumbido da Torre', content: 'A Torre Distante pode ser vista através do Arco de Pedra na trilha nordeste.', regionId: 'reg-ruins' },
      { id: 'hook-2', title: 'Pegadas na Caverna', content: 'Rastros recentes levam da Fazenda Afastada até a Caverna da Encosta.', regionId: 'reg-cave' },
    ],
    secrets: [],
  } as WorldBlueprint;
}

export function generateWorldFromBlueprint(blueprint: WorldBlueprint): {
  objects: SceneObject[];
  environment: SceneEnvironment;
  worldState: WorldState;
} {
  const rng = mulberry32(blueprint.seed);
  const objects: SceneObject[] = [];

  // 1. Terreno base contínuo
  objects.push({
    id: createLocalId(),
    kind: 'floor',
    variant: 'terrain',
    material: 'grass',
    dimensions: { x: blueprint.dimensions.width, y: 0.12, z: blueprint.dimensions.depth },
    position: { x: 0, y: 0, z: 0 },
    rotationY: 0,
    scale: { x: 1, y: 1, z: 1 },
  });

  // 2. Lagos e corpos d'água
  for (const water of blueprint.waterBodies) {
    objects.push({
      id: water.id,
      kind: 'floor',
      variant: 'terrain',
      material: 'water',
      color: '#1e4d6b',
      dimensions: { x: water.dimensions.x, y: 0.14, z: water.dimensions.z },
      position: { x: water.center.x, y: 0, z: water.center.z },
      rotationY: 0,
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  // 3. Estradas e trilhas conectando regiões
  for (const road of blueprint.roads) {
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const cx = (a.x + b.x) / 2;
      const cz = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const angle = Math.atan2(b.x - a.x, b.z - a.z);
      objects.push({
        id: `${road.id}-seg-${i}`,
        kind: 'floor',
        variant: 'terrain',
        material: road.material,
        dimensions: { x: road.width, y: 0.13, z: len + 1 },
        position: { x: cx, y: 0, z: cz },
        rotationY: angle,
        scale: { x: 1, y: 1, z: 1 },
      });
    }
  }

  // 4. Construções e Landmarks
  for (const b of blueprint.buildings) {
    const variant = b.role === 'ruin' ? 'ruin' : b.role === 'tower' ? 'pillar' : 'house';
    objects.push({
      id: b.id,
      kind: 'furniture',
      label: b.name,
      variant,
      material: b.material,
      color: b.color,
      position: { ...b.position },
      rotationY: b.rotationY,
      scale: b.scale || { x: 1, y: 1, z: 1 },
    });
  }

  // 5. Vegetação orgânica por zona (Poisson-like, sem linhas artificiais)
  const forestRegion = blueprint.regions.find((r) => r.biome === 'forest');
  const treePoints = forestRegion
    ? sampleZonedPoints(rng, forestRegion.center, forestRegion.radius, 18, 5.0)
    : sampleZonedPoints(rng, { x: 0, z: 0 }, 45, 10, 6.0);

  treePoints.forEach((pt, idx) => {
    const s = Number((0.85 + rng() * 0.45).toFixed(2));
    objects.push({
      id: `tree-zoned-${idx}`,
      kind: 'vegetation',
      variant: idx % 5 === 0 ? 'dead_tree' : 'tree',
      position: { x: pt.x, y: 0, z: pt.z },
      rotationY: rng() * Math.PI * 2,
      scale: { x: s, y: s, z: s },
    });
  });

  // Arbustos, samambaias e pedras espalhadas
  const bushPoints = sampleZonedPoints(rng, { x: 0, z: 0 }, 42, 10, 4.5);
  bushPoints.forEach((pt, idx) => {
    objects.push({
      id: `bush-zoned-${idx}`,
      kind: 'vegetation',
      variant: idx % 3 === 0 ? 'flower' : 'bush',
      position: { x: pt.x, y: 0, z: pt.z },
      rotationY: rng() * Math.PI * 2,
      scale: { x: 1, y: 1, z: 1 },
    });
  });

  // 6. NPCs 2D integrados
  for (const npc of blueprint.npcs) {
    objects.push(npcProfileToSceneObject(npc));
  }

  const { objects: validatedObjects } = validateAndRepairScene(objects, {
    worldLimit: OPEN_WORLD_LIMIT,
  });

  const environment: SceneEnvironment = {
    backgroundColor: blueprint.atmosphere.backgroundColor,
    fogColor: blueprint.atmosphere.fogColor,
    ambientColor: blueprint.atmosphere.ambientColor,
    timeOfDay: blueprint.atmosphere.timeOfDay,
    weather: blueprint.atmosphere.weather,
  };

  const worldState = createWorldState(
    blueprint.name,
    validatedObjects,
    blueprint.npcs,
    blueprint.pointsOfInterest,
  );

  return {
    objects: validatedObjects,
    environment,
    worldState,
  };
}

/**
 * Streaming de regiões/chunks para desempenho em mundos extensos.
 */
export function getObjectsInActiveRegion(
  objects: SceneObject[],
  playerPosition: { x: number; z: number },
  chunkRadius = 55,
): SceneObject[] {
  return objects.filter((obj) => {
    if (obj.kind === 'floor') return true;
    const dist = Math.hypot(obj.position.x - playerPosition.x, obj.position.z - playerPosition.z);
    return dist <= chunkRadius;
  });
}

export function findRegionAtPosition(
  regions: WorldRegion[],
  pos: { x: number; z: number },
): WorldRegion | null {
  return (
    regions.find((r) => Math.hypot(pos.x - r.center.x, pos.z - r.center.z) <= r.radius) || null
  );
}
