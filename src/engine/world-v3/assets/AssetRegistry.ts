import type { AssetMetadata, PbrMaterialMetadata } from './AssetMetadata';

const MODEL = (
  id: string,
  category: AssetMetadata['category'],
  dimensions: { width: number; height: number; depth: number },
  tags: string[],
  fileOverride?: string,
): AssetMetadata => ({
  id,
  file: fileOverride ?? `/assets/polyhaven/models/${id}/${id}_1k.glb`,
  category,
  dimensions,
  origin: 'bottom-center',
  scale: 1,
  tags,
  allowedBiomes: 'all',
  architecturalStyles: 'all',
  collider: category === 'vegetation' && tags.includes('grass') ? 'none' : 'box',
  license: 'CC0',
  source: 'Poly Haven',
});

export const ASSET_REGISTRY: Record<string, AssetMetadata> = {
  // Furniture (12+)
  ArmChair_01: MODEL('ArmChair_01', 'furniture', { width: 0.9, height: 0.95, depth: 0.9 }, ['chair', 'armchair', 'living_room', 'mansion', 'library']),
  bar_chair_round_01: MODEL('bar_chair_round_01', 'furniture', { width: 0.45, height: 0.75, depth: 0.45 }, ['stool', 'tavern', 'bar', 'smithy']),
  GothicBed_01: MODEL('GothicBed_01', 'furniture', { width: 1.8, height: 1.9, depth: 2.2 }, ['bed', 'bedroom', 'gothic', 'mansion']),
  GothicCabinet_01: MODEL('GothicCabinet_01', 'furniture', { width: 1.3, height: 2.1, depth: 0.55 }, ['cabinet', 'gothic', 'mansion', 'storage', 'library']),
  metal_office_desk: MODEL('metal_office_desk', 'furniture', { width: 1.5, height: 0.78, depth: 0.8 }, ['desk', 'workbench', 'smithy', 'industrial']),
  Shelf_01: MODEL('Shelf_01', 'furniture', { width: 1.2, height: 1.8, depth: 0.45 }, ['shelf', 'storage', 'kitchen', 'smithy']),
  Sofa_01: MODEL('Sofa_01', 'furniture', { width: 2.1, height: 0.85, depth: 0.95 }, ['sofa', 'living_room', 'grand_hall', 'mansion']),
  wooden_bookshelf_worn: MODEL('wooden_bookshelf_worn', 'furniture', { width: 1.2, height: 2.0, depth: 0.4 }, ['bookshelf', 'library', 'mansion', 'sacristy']),
  WoodenChair_01: MODEL('WoodenChair_01', 'furniture', { width: 0.5, height: 0.9, depth: 0.5 }, ['chair', 'dining', 'rural_house', 'tavern', 'church']),
  WoodenTable_01: MODEL('WoodenTable_01', 'furniture', { width: 1.6, height: 0.78, depth: 0.9 }, ['table', 'dining', 'rural_house', 'tavern', 'kitchen']),
  ClassicConsole_01: MODEL('ClassicConsole_01', 'furniture', { width: 1.4, height: 0.85, depth: 0.45 }, ['console', 'hall', 'mansion', 'gothic']),
  ClassicNightstand_01: MODEL('ClassicNightstand_01', 'furniture', { width: 0.55, height: 0.65, depth: 0.45 }, ['nightstand', 'bedroom', 'mansion']),
  CoffeeTable_01: MODEL('CoffeeTable_01', 'furniture', { width: 1.1, height: 0.45, depth: 0.65 }, ['table', 'living_room', 'mansion']),
  BarberShopChair_01: MODEL('BarberShopChair_01', 'furniture', { width: 0.7, height: 1.1, depth: 0.8 }, ['chair', 'workshop', 'industrial']),

  // Vegetation & Nature (18+)
  fir_sapling: MODEL('fir_sapling', 'vegetation', { width: 1.4, height: 2.2, depth: 1.4 }, ['tree', 'conifer', 'pine', 'fir', 'snowy', 'mountainous', 'temperate_forest', 'dense_forest', 'valley']),
  pine_sapling_small: MODEL('pine_sapling_small', 'vegetation', { width: 1.3, height: 2.0, depth: 1.3 }, ['tree', 'conifer', 'pine', 'snowy', 'mountainous', 'temperate_forest', 'rocky']),
  island_tree_02: MODEL('island_tree_02', 'vegetation', { width: 3.6, height: 3.5, depth: 3.6 }, ['tree', 'broadleaf', 'temperate_forest', 'dense_forest', 'rural', 'valley', 'plains', 'coast', 'swamp']),
  shrub_01: MODEL('shrub_01', 'vegetation', { width: 1.0, height: 0.75, depth: 1.0 }, ['shrub', 'bush', 'temperate_forest', 'rural', 'plains', 'valley']),
  shrub_02: MODEL('shrub_02', 'vegetation', { width: 1.4, height: 1.1, depth: 1.4 }, ['shrub', 'bush', 'dense_forest', 'temperate_forest', 'swamp', 'coast']),
  grass_medium_01: MODEL('grass_medium_01', 'vegetation', { width: 0.7, height: 0.45, depth: 0.7 }, ['grass', 'tuft', 'plains', 'rural', 'valley', 'temperate_forest']),
  grass_medium_02: MODEL('grass_medium_02', 'vegetation', { width: 0.65, height: 0.4, depth: 0.65 }, ['grass', 'tuft', 'plains', 'rural', 'coast', 'swamp']),
  tree_stump_01: MODEL('tree_stump_01', 'vegetation', { width: 1.2, height: 0.65, depth: 1.2 }, ['stump', 'dead_wood', 'forest', 'snowy', 'swamp']),
  dead_tree_trunk: MODEL('dead_tree_trunk', 'vegetation', { width: 1.8, height: 4.5, depth: 1.8 }, ['tree', 'dead_wood', 'swamp', 'blighted', 'forest']),
  fern_02: MODEL('fern_02', 'vegetation', { width: 0.9, height: 0.6, depth: 0.9 }, ['fern', 'forest', 'temperate_forest', 'dense_forest']),
  rock_moss_set_01: MODEL('rock_moss_set_01', 'vegetation', { width: 1.6, height: 0.9, depth: 1.4 }, ['rock', 'moss', 'forest', 'mountainous']),
  boulder_01: MODEL('boulder_01', 'vegetation', { width: 2.2, height: 1.4, depth: 2.0 }, ['rock', 'boulder', 'mountainous', 'rocky']),
  coast_land_rocks_02: MODEL('coast_land_rocks_02', 'vegetation', { width: 2.5, height: 1.1, depth: 2.2 }, ['rock', 'coast', 'river']),
  bark_debris_01: MODEL('bark_debris_01', 'vegetation', { width: 0.8, height: 0.3, depth: 0.8 }, ['debris', 'forest', 'ground']),
  celandine_01: MODEL('celandine_01', 'vegetation', { width: 0.4, height: 0.35, depth: 0.4 }, ['flower', 'plains', 'rural', 'valley']),
  anthurium_botany_01: MODEL('anthurium_botany_01', 'vegetation', { width: 0.6, height: 0.7, depth: 0.6 }, ['plant', 'shrub', 'forest']),
  calathea_orbifolia_01: MODEL('calathea_orbifolia_01', 'vegetation', { width: 0.7, height: 0.65, depth: 0.7 }, ['plant', 'shrub', 'swamp']),
  cheiridopsis_succulent: MODEL('cheiridopsis_succulent', 'vegetation', { width: 0.35, height: 0.25, depth: 0.35 }, ['plant', 'rocky', 'dry']),

  // Lighting & Architecture / Exterior (9+)
  stone_fire_pit: MODEL('stone_fire_pit', 'prop', { width: 1.4, height: 0.45, depth: 1.4 }, ['fire_pit', 'campfire', 'plaza', 'viking', 'rural', 'snowy']),
  Chandelier_01: MODEL('Chandelier_01', 'lighting', { width: 1.2, height: 1.0, depth: 1.2 }, ['chandelier', 'mansion', 'church', 'grand_hall']),
  Chandelier_02: MODEL('Chandelier_02', 'lighting', { width: 1.1, height: 0.9, depth: 1.1 }, ['chandelier', 'mansion', 'gothic']),
  Chandelier_03: MODEL('Chandelier_03', 'lighting', { width: 1.3, height: 1.1, depth: 1.3 }, ['chandelier', 'mansion', 'church']),
  Lantern_01: MODEL('Lantern_01', 'lighting', { width: 0.25, height: 0.45, depth: 0.25 }, ['lantern', 'smithy', 'tavern', 'exterior']),
  street_lamp_01: MODEL('street_lamp_01', 'lighting', { width: 0.6, height: 3.6, depth: 0.6 }, ['lamp', 'road', 'plaza', 'urban', 'village']),
  barrel_stove: MODEL('barrel_stove', 'architecture', { width: 0.8, height: 1.4, depth: 0.8 }, ['stove', 'forge', 'smithy', 'chimney']),
  CoffeeCart_01: MODEL('CoffeeCart_01', 'architecture', { width: 1.5, height: 1.9, depth: 0.9 }, ['cart', 'market_stall', 'plaza']),
  CheeseBox_01: MODEL('CheeseBox_01', 'prop', { width: 0.4, height: 0.25, depth: 0.4 }, ['food', 'kitchen', 'tavern']),

  // Props, Containers & Tools (10+)
  Barrel_01: MODEL('Barrel_01', 'prop', { width: 0.7, height: 0.95, depth: 0.7 }, ['barrel', 'storage', 'smithy', 'tavern', 'exterior']),
  Barrel_02: MODEL('Barrel_02', 'prop', { width: 0.7, height: 0.95, depth: 0.7 }, ['barrel', 'storage', 'exterior']),
  barrel_03: MODEL('barrel_03', 'prop', { width: 0.75, height: 1.0, depth: 0.75 }, ['barrel', 'water', 'smithy']),
  wine_barrel_01: MODEL('wine_barrel_01', 'prop', { width: 0.8, height: 0.9, depth: 0.9 }, ['barrel', 'cellar', 'tavern', 'mansion']),
  wooden_crate_01: MODEL('wooden_crate_01', 'prop', { width: 0.8, height: 0.8, depth: 0.8 }, ['crate', 'storage', 'warehouse', 'smithy']),
  ammo_box: MODEL('ammo_box', 'prop', { width: 0.5, height: 0.3, depth: 0.3 }, ['box', 'iron', 'smithy', 'guardhouse']),
  adjustable_wrench: MODEL('adjustable_wrench', 'tool', { width: 0.3, height: 0.05, depth: 0.1 }, ['tool', 'smithy', 'workshop']),
  bench_vice_01: MODEL('bench_vice_01', 'tool', { width: 0.35, height: 0.25, depth: 0.25 }, ['tool', 'anvil', 'smithy', 'workshop']),
  bolt_cutters_01: MODEL('bolt_cutters_01', 'tool', { width: 0.5, height: 0.08, depth: 0.15 }, ['tool', 'smithy', 'workshop']),
  metal_trash_can: MODEL('metal_trash_can', 'prop', { width: 0.5, height: 0.75, depth: 0.5 }, ['metal', 'bin', 'urban', 'smithy']),
  bananas: MODEL('bananas', 'prop', { width: 0.25, height: 0.15, depth: 0.2 }, ['food', 'kitchen', 'market_stall']),
  Camera_01: MODEL('Camera_01', 'prop', { width: 0.25, height: 0.2, depth: 0.25 }, ['decor', 'contemporary']),
  CashRegister_01: MODEL('CashRegister_01', 'prop', { width: 0.45, height: 0.4, depth: 0.4 }, ['counter', 'contemporary']),
  WetFloorSign_01: MODEL('WetFloorSign_01', 'prop', { width: 0.35, height: 0.65, depth: 0.35 }, ['sign', 'contemporary']),
};

const TEX = (id: string, name: string, repeat: [number, number] = [8, 8]): PbrMaterialMetadata => ({
  id,
  name,
  diffuse: `/assets/polyhaven/textures/${id}/${id}_diffuse_1k.jpg`,
  normal: `/assets/polyhaven/textures/${id}/${id}_nor_gl_1k.jpg`,
  roughness: `/assets/polyhaven/textures/${id}/${id}_rough_1k.jpg`,
  ao: `/assets/polyhaven/textures/${id}/${id}_ao_1k.jpg`,
  repeat,
  license: 'CC0',
  source: 'Poly Haven',
});

export const PBR_MATERIAL_REGISTRY: Record<string, PbrMaterialMetadata> = {
  forest_floor: TEX('forest_floor', 'Forest Floor', [16, 16]),
  rock_face: TEX('rock_face', 'Rock Face', [12, 12]),
  cobblestone_floor_04: TEX('cobblestone_floor_04', 'Cobblestone', [10, 10]),
  mud_cracked_dry_03: TEX('mud_cracked_dry_03', 'Mud & Earth', [14, 14]),
  snow_02: TEX('snow_02', 'Snow', [16, 16]),
  wood_planks: TEX('wood_planks', 'Wood Planks', [4, 4]),
  medieval_red_brick: TEX('medieval_red_brick', 'Medieval Brick', [4, 4]),
  mossy_cobblestone: TEX('mossy_cobblestone', 'Mossy Cobblestone', [10, 10]),
  sand_01: TEX('sand_01', 'Sand', [16, 16]),
  plastered_wall: TEX('plastered_wall', 'Plastered Wall', [4, 4]),
  bark_willow: TEX('bark_willow', 'Willow Bark', [2, 2]),
  roof_tiles_14: TEX('roof_tiles_14', 'Roof Tiles', [6, 6]),
};

export function findAssetsByTag(tag: string, category?: AssetMetadata['category']): AssetMetadata[] {
  return Object.values(ASSET_REGISTRY).filter(
    (a) => (!category || a.category === category) && a.tags.includes(tag),
  );
}

export function getAssetCount(): number {
  return Object.keys(ASSET_REGISTRY).length;
}

export function getPbrMaterialCount(): number {
  return Object.keys(PBR_MATERIAL_REGISTRY).length;
}

/**
 * Resolve a URL de um modelo 3D: se `VITE_WORLD_ASSETS_CDN_URL` estiver configurada
 * (ex.: bucket público `world-assets` do Supabase Storage), usa a CDN para assets remotos;
 * caso contrário mantém o fallback local `/assets/polyhaven/...`.
 */
export function resolveAssetUrl(assetId: string): string | null {
  const meta = ASSET_REGISTRY[assetId];
  if (!meta) return null;
  if (meta.file.startsWith('http://') || meta.file.startsWith('https://')) {
    return meta.file;
  }
  const cdn =
    typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_WORLD_ASSETS_CDN_URL;
  if (cdn && meta.file.startsWith('/assets/polyhaven/')) {
    return `${cdn.replace(/\/$/, '')}${meta.file.replace('/assets/polyhaven', '')}`;
  }
  return meta.file;
}

