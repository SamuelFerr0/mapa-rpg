import type { SceneObject } from '@/types';
import { getTerrainMaterial } from './terrain-materials';

export type ArchitecturalArchetypeId =
  | 'smithy'
  | 'gothic_mansion'
  | 'rural_house'
  | 'church'
  | 'tavern'
  | 'simple_house';

export interface ComplexBuildingResult {
  archetype: ArchitecturalArchetypeId;
  floors: number;
  hasBasement: boolean;
  roomNames: string[];
  objects: SceneObject[];
}

function makeFloor(id: string, x: number, y: number, z: number, w: number, d: number, matKey: string, label?: string): SceneObject {
  const mat = getTerrainMaterial(matKey);
  return {
    id,
    kind: 'floor',
    label,
    variant: 'terrain',
    material: mat.baseMaterial,
    color: mat.color,
    dimensions: { x: w, y: 0.14, z: d },
    position: { x, y, z },
    rotationY: 0,
    scale: { x: 1, y: 1, z: 1 },
  };
}

function makeWall(id: string, x: number, y: number, z: number, w: number, h: number, rotationY: number, material: string, color: string): SceneObject {
  return {
    id,
    kind: 'wall',
    material,
    color,
    dimensions: { x: w, y: h, z: 0.35 },
    position: { x, y, z },
    rotationY,
    scale: { x: 1, y: 1, z: 1 },
  };
}

export function buildSmithyComplex(origin: { x: number; z: number } = { x: 0, z: 0 }): ComplexBuildingResult {
  const ox = origin.x;
  const oz = origin.z;
  const objects: SceneObject[] = [
    makeFloor('smithy-floor', ox, 0.02, oz, 10, 9, 'pedra_irregular', 'Piso da Ferraria'),
    makeWall('smithy-wall-n', ox, 0, oz - 4.5, 10, 3.4, 0, 'stone', '#4f4944'),
    makeWall('smithy-wall-w', ox - 5, 0, oz, 9, 3.4, Math.PI / 2, 'stone', '#4f4944'),
    // Chaminé e fornalha
    { id: 'smithy-chimney', kind: 'furniture', label: 'Chaminé da Forja', variant: 'pillar', material: 'brick', color: '#5c3c31', position: { x: ox - 3.2, y: 0, z: oz - 3.6 }, rotationY: 0, scale: { x: 1.4, y: 2.2, z: 1.4 } },
    { id: 'smithy-forge', kind: 'light', label: 'Fornalha Acesa', variant: 'campfire', color: '#ff6a1a', position: { x: ox - 3.2, y: 0, z: oz - 2.6 }, rotationY: 0, scale: { x: 1.2, y: 1.2, z: 1.2 } },
    // Bigorna, bancada, barris e estoque
    { id: 'smithy-anvil', kind: 'furniture', label: 'Bigorna', variant: 'anvil', material: 'metal', position: { x: ox - 0.8, y: 0, z: oz - 0.8 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'smithy-bench', kind: 'furniture', label: 'Bancada de Ferramentas', variant: 'workbench', material: 'wood', position: { x: ox + 2.6, y: 0, z: oz - 3.4 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'smithy-barrel-1', kind: 'asset', label: 'Barril de Têmpera', assetId: 'Barrel_01', position: { x: ox + 3.4, y: 0, z: oz + 1.5 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'smithy-crate-1', kind: 'asset', label: 'Estoque de Carvão e Ferro', assetId: 'wooden_crate_01', position: { x: ox - 3.6, y: 0, z: oz + 2.2 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    // Telhado inclinado de oficina
    { id: 'smithy-roof', kind: 'ceiling', label: 'Telhado da Ferraria', material: 'wood', color: '#3b2b20', dimensions: { x: 11, y: 0.3, z: 10 }, position: { x: ox, y: 3.5, z: oz }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
  ];

  return {
    archetype: 'smithy',
    floors: 1,
    hasBasement: false,
    roomNames: ['Área da Fornalha', 'Bancada e Bigorna', 'Estoque de Metais'],
    objects,
  };
}

export function buildGothicMansionComplex(options: {
  abandoned?: boolean;
  includeBasement?: boolean;
  floors?: number;
} = {}): ComplexBuildingResult {
  const floors = Math.max(2, options.floors ?? 2);
  const includeBasement = options.includeBasement ?? true;
  const wallColor = options.abandoned ? '#4a4642' : '#5e5852';
  const floorMat = options.abandoned ? 'piso_envelhecido' : 'madeira';
  const objects: SceneObject[] = [];

  const groundRooms = [
    { id: 'hall', name: 'Hall de Entrada', x: 0, z: 6, w: 10, d: 8 },
    { id: 'dining', name: 'Sala de Jantar', x: -10, z: 6, w: 10, d: 8 },
    { id: 'kitchen', name: 'Cozinha', x: -10, z: -4, w: 10, d: 8 },
    { id: 'library', name: 'Biblioteca', x: 10, z: 6, w: 10, d: 8 },
    { id: 'study', name: 'Escritório', x: 10, z: -4, w: 10, d: 8 },
    { id: 'corridor-1', name: 'Corredor Térreo', x: 0, z: -4, w: 10, d: 8 },
  ];

  const upperRooms = [
    { id: 'corridor-2', name: 'Corredor Superior', x: 0, z: 0, w: 10, d: 14 },
    { id: 'master-bed', name: 'Quarto Principal', x: -10, z: 4, w: 10, d: 10 },
    { id: 'guest-bed', name: 'Quarto de Hóspedes', x: 10, z: 4, w: 10, d: 10 },
    { id: 'bath', name: 'Banheiro', x: 10, z: -5, w: 10, d: 8 },
  ];

  const roomNames: string[] = [];

  // Porão (y = -3.4)
  if (includeBasement) {
    roomNames.push('Porão');
    objects.push(
      makeFloor('mansion-basement-floor', 0, -3.4, -4, 14, 12, 'masmorra', 'Porão'),
      makeWall('mansion-basement-w1', 0, -3.4, -10, 14, 3.2, 0, 'stone', '#383634'),
      { id: 'mansion-stairs-down', kind: 'furniture', label: 'Escada para o Porão', variant: 'stairs', material: 'stone', position: { x: 4, y: -3.4, z: -4 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
      { id: 'mansion-basement-crate', kind: 'asset', assetId: 'wooden_crate_01', position: { x: -4, y: -3.4, z: -6 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    );
  }

  // Térreo (y = 0)
  for (const r of groundRooms) {
    roomNames.push(r.name);
    objects.push(makeFloor(`mansion-g-${r.id}`, r.x, 0, r.z, r.w, r.d, r.id === 'hall' ? 'marmore' : floorMat, r.name));
  }
  objects.push(
    makeWall('mansion-wall-n', 0, 0, -8, 30, 3.5, 0, 'stone', wallColor),
    makeWall('mansion-wall-w', -15, 0, 1, 18, 3.5, Math.PI / 2, 'stone', wallColor),
    { id: 'mansion-door-front', kind: 'door', label: 'Portão Principal', position: { x: 0, y: 0, z: 10 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'mansion-stairs-up', kind: 'furniture', label: 'Escadaria Principal', variant: 'stairs', material: 'wood', position: { x: 0, y: 0, z: -2 }, rotationY: 0, scale: { x: 1.2, y: 1.1, z: 1.2 } },
    { id: 'mansion-lib-shelf', kind: 'asset', assetId: 'wooden_bookshelf_worn', position: { x: 12, y: 0, z: 3 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'mansion-dining-table', kind: 'asset', assetId: 'WoodenTable_01', position: { x: -10, y: 0, z: 6 }, rotationY: 0, scale: { x: 1.2, y: 1, z: 1.2 } },
    { id: 'mansion-hall-chandelier', kind: 'asset', assetId: 'Chandelier_02', position: { x: 0, y: 2.5, z: 6 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
  );

  // 2º Pavimento (y = 3.6)
  for (const r of upperRooms) {
    roomNames.push(r.name);
    objects.push(makeFloor(`mansion-u-${r.id}`, r.x, 3.6, r.z, r.w, r.d, floorMat, r.name));
  }
  objects.push(
    { id: 'mansion-master-bed', kind: 'asset', assetId: 'GothicBed_01', position: { x: -11, y: 3.6, z: 4 }, rotationY: Math.PI / 2, scale: { x: 1, y: 1, z: 1 } },
    { id: 'mansion-guest-bed', kind: 'asset', assetId: 'GothicBed_01', position: { x: 11, y: 3.6, z: 4 }, rotationY: -Math.PI / 2, scale: { x: 0.9, y: 0.9, z: 0.9 } },
    // Telhado Gótico
    { id: 'mansion-roof', kind: 'ceiling', label: 'Telhado Gótico', material: 'stone', color: '#2b292e', dimensions: { x: 31, y: 0.4, z: 19 }, position: { x: 0, y: 7.2, z: 1 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
  );

  return {
    archetype: 'gothic_mansion',
    floors,
    hasBasement: includeBasement,
    roomNames,
    objects,
  };
}

export function buildRuralHouseComplex(): ComplexBuildingResult {
  const objects: SceneObject[] = [
    makeFloor('rural-grass', 0, 0, 0, 42, 42, 'grama_verde', 'Terreno Natural'),
    makeFloor('rural-path', 0, 0.02, 10, 3.2, 18, 'terra', 'Caminho de Acesso'),
    makeFloor('rural-porch', 0, 0.04, 2, 8, 2.5, 'madeira', 'Varanda'),
    makeFloor('rural-interior', 0, 0.04, -3, 8, 7.5, 'madeira', 'Interior da Casa Rural'),
    makeWall('rural-wall-n', 0, 0.04, -6.7, 8, 3.0, 0, 'wood', '#6b4c35'),
    makeWall('rural-wall-w', -4, 0.04, -3, 7.5, 3.0, Math.PI / 2, 'wood', '#6b4c35'),
    { id: 'rural-roof', kind: 'ceiling', label: 'Telhado Rural', material: 'wood', color: '#4d3321', dimensions: { x: 9, y: 0.25, z: 8.5 }, position: { x: 0, y: 3.1, z: -3 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'rural-bed', kind: 'asset', assetId: 'GothicBed_01', position: { x: -2.2, y: 0.04, z: -4.8 }, rotationY: 0, scale: { x: 0.9, y: 0.9, z: 0.9 } },
    { id: 'rural-table', kind: 'asset', assetId: 'WoodenTable_01', position: { x: 1.8, y: 0.04, z: -2.5 }, rotationY: 0, scale: { x: 0.9, y: 0.9, z: 0.9 } },
    { id: 'rural-fence-1', kind: 'furniture', variant: 'fence', material: 'wood', position: { x: -6, y: 0, z: 6 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'rural-fence-2', kind: 'furniture', variant: 'fence', material: 'wood', position: { x: 6, y: 0, z: 6 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
    { id: 'rural-tree-1', kind: 'vegetation', variant: 'tree', position: { x: -11, y: 0, z: -8 }, rotationY: 0, scale: { x: 1.1, y: 1.1, z: 1.1 } },
    { id: 'rural-tree-2', kind: 'vegetation', variant: 'tree', position: { x: 11, y: 0, z: 4 }, rotationY: 0, scale: { x: 1.0, y: 1.0, z: 1.0 } },
    { id: 'rural-fern', kind: 'asset', assetId: 'fern_02', position: { x: 5, y: 0, z: 8 }, rotationY: 0, scale: { x: 1, y: 1, z: 1 } },
  ];

  return {
    archetype: 'rural_house',
    floors: 1,
    hasBasement: false,
    roomNames: ['Varanda', 'Interior da Casa Rural'],
    objects,
  };
}
