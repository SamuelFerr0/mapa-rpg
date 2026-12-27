import type { PrefabDefinition } from '../schemas/PrefabDefinition.schema';

/**
 * Catálogo local inicial de prefabs/landmarks prontos (espelha `public.world_prefabs`).
 * Mantém o app funcionando 100% offline mesmo antes da migração no Supabase.
 */
export const PREFAB_LIBRARY: Record<string, PrefabDefinition> = {
  city_gate: {
    slug: 'city_gate',
    name: 'Portão da Cidade',
    kind: 'gate',
    description: 'Portão de pedra com duas torres laterais e grade de ferro.',
    footprint: { width: 12, depth: 4 },
    allowedBiomes: [],
    tags: ['wall', 'gate', 'city', 'fortress'],
    parts: [{ id: 'gate', kind: 'proc:city_gate', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  city_wall_segment: {
    slug: 'city_wall_segment',
    name: 'Muralha de Pedra',
    kind: 'wall_segment',
    description: 'Trecho de muralha medieval com ameias.',
    footprint: { width: 12, depth: 1.8 },
    allowedBiomes: [],
    tags: ['wall', 'city', 'fortress'],
    parts: [{ id: 'wall', kind: 'proc:wall_segment', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  windmill: {
    slug: 'windmill',
    name: 'Moinho de Vento',
    kind: 'landmark',
    description: 'Moinho rural com pás de madeira nos arredores da vila.',
    footprint: { width: 7, depth: 7 },
    allowedBiomes: ['rural', 'plains', 'valley', 'temperate_forest'],
    tags: ['rural', 'farm', 'windmill', 'landmark'],
    parts: [{ id: 'mill', kind: 'proc:windmill', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  cemetery: {
    slug: 'cemetery',
    name: 'Cemitério Antigo',
    kind: 'cemetery',
    description: 'Cercado de pedra com lápides junto à igreja ou capela.',
    footprint: { width: 10, depth: 8 },
    allowedBiomes: [],
    tags: ['church', 'graveyard', 'gothic', 'cemetery'],
    parts: [{ id: 'graveyard', kind: 'proc:cemetery', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  wooden_pier: {
    slug: 'wooden_pier',
    name: 'Cais de Madeira',
    kind: 'pier',
    description: 'Píer sobre estacas com barco atracado.',
    footprint: { width: 4.5, depth: 12 },
    allowedBiomes: ['coast', 'valley', 'swamp'],
    tags: ['coast', 'port', 'dock', 'pier', 'boat'],
    parts: [{ id: 'pier', kind: 'proc:wooden_pier', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  stone_bridge: {
    slug: 'stone_bridge',
    name: 'Ponte de Pedra',
    kind: 'bridge',
    description: 'Ponte em arco sobre rio ou riacho.',
    footprint: { width: 5.5, depth: 9.5 },
    allowedBiomes: [],
    tags: ['bridge', 'river', 'road'],
    parts: [{ id: 'bridge', kind: 'proc:stone_bridge', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  wilderness_camp: {
    slug: 'wilderness_camp',
    name: 'Acampamento Selvagem',
    kind: 'camp',
    description: 'Tendas de lona, fogueira acesa e troncos para sentar.',
    footprint: { width: 10, depth: 10 },
    allowedBiomes: [],
    tags: ['camp', 'wilderness', 'roadside'],
    parts: [{ id: 'camp', kind: 'proc:wilderness_camp', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  stone_circle: {
    slug: 'stone_circle',
    name: 'Círculo de Pedras Antigo',
    kind: 'ruin',
    description: 'Monólitos de pedra cobertos de musgo em clareira mística.',
    footprint: { width: 11, depth: 11 },
    allowedBiomes: ['temperate_forest', 'dense_forest', 'swamp', 'blighted', 'snowy', 'mountainous'],
    tags: ['ruin', 'mystic', 'druid', 'landmark'],
    parts: [{ id: 'circle', kind: 'proc:stone_circle', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
  statue_monument: {
    slug: 'statue_monument',
    name: 'Monumento da Praça',
    kind: 'plaza_center',
    description: 'Pedestal de pedra com estátua comemorativa.',
    footprint: { width: 3.2, depth: 3.2 },
    allowedBiomes: [],
    tags: ['city', 'plaza', 'monument', 'statue'],
    parts: [{ id: 'statue', kind: 'proc:statue_monument', offset: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: 1 }],
  },
};

export function getPrefab(slug: string): PrefabDefinition | null {
  return PREFAB_LIBRARY[slug] ?? null;
}

export function listPrefabsByTag(tag: string): PrefabDefinition[] {
  const t = tag.toLowerCase();
  return Object.values(PREFAB_LIBRARY).filter((p) => p.tags.includes(t));
}
