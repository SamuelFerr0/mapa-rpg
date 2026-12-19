import type { SceneObject } from '@/types';
import { createLocalId } from './localWorkspace';
import { buildGeneratedScene, type SceneEnvironment } from './scene-builder';
import { validateAndRepairScene } from './spatial-validator';

export type SemanticRoomRole =
  | 'hall'
  | 'library'
  | 'dining'
  | 'study'
  | 'bedroom'
  | 'corridor'
  | 'tavern_main'
  | 'crypt'
  | 'lab';

export interface SemanticRoomSpec {
  id: string;
  name: string;
  role: SemanticRoomRole;
  width: number;
  depth: number;
}

export interface SemanticLayoutOptions {
  theme: 'mansion' | 'tavern' | 'dungeon' | 'forest' | 'lab' | 'city' | 'village';
  outdoor?: boolean;
  groundMaterial?: string;
  rooms?: SemanticRoomSpec[];
}

const DEFAULT_MANSION_ROOMS: SemanticRoomSpec[] = [
  { id: 'r-hall', name: 'Hall de Entrada', role: 'hall', width: 12, depth: 10 },
  { id: 'r-lib', name: 'Biblioteca', role: 'library', width: 10, depth: 10 },
  { id: 'r-dining', name: 'Sala de Jantar', role: 'dining', width: 12, depth: 8 },
  { id: 'r-study', name: 'Escritório', role: 'study', width: 10, depth: 8 },
];

function propsForRoom(role: SemanticRoomRole, cx: number, cz: number, w: number, d: number) {
  const northZ = cz - d / 2 + 0.9;
  const westX = cx - w / 2 + 0.9;
  const props: Array<Record<string, unknown>> = [
    { kind: 'light', variant: 'ceiling_light', color: '#ffd8a8', position: { x: cx, y: 0, z: cz } },
  ];

  if (role === 'hall') {
    props.push(
      { kind: 'furniture', variant: 'rug', material: 'fabric', color: '#6b2028', position: { x: cx, y: 0, z: cz } },
      { kind: 'furniture', variant: 'sofa', material: 'fabric', position: { x: westX + 0.4, y: 0, z: cz }, rotationY: Math.PI / 2 },
      { kind: 'light', variant: 'lamp', color: '#ffcf87', position: { x: cx + w / 2 - 1.2, y: 0, z: northZ } },
    );
  } else if (role === 'library' || role === 'study') {
    props.push(
      { kind: 'asset', assetId: 'wooden_bookshelf_worn', position: { x: cx - 1.8, y: 0, z: northZ }, rotationY: 0 },
      { kind: 'asset', assetId: 'wooden_bookshelf_worn', position: { x: cx + 1.8, y: 0, z: northZ }, rotationY: 0 },
      { kind: 'asset', assetId: 'WoodenTable_01', position: { x: cx, y: 0, z: cz }, rotationY: 0 },
      { kind: 'asset', assetId: 'WoodenChair_01', position: { x: cx, y: 0, z: cz + 1.2 }, rotationY: Math.PI },
    );
  } else if (role === 'dining' || role === 'tavern_main') {
    props.push(
      { kind: 'asset', assetId: 'WoodenTable_01', position: { x: cx, y: 0, z: cz }, rotationY: 0 },
      { kind: 'asset', assetId: 'WoodenChair_01', position: { x: cx - 1.3, y: 0, z: cz }, rotationY: Math.PI / 2 },
      { kind: 'asset', assetId: 'WoodenChair_01', position: { x: cx + 1.3, y: 0, z: cz }, rotationY: -Math.PI / 2 },
      { kind: 'asset', assetId: 'Barrel_01', position: { x: westX, y: 0, z: northZ }, rotationY: 0 },
    );
  } else if (role === 'lab') {
    props.push(
      { kind: 'furniture', variant: 'workbench', material: 'metal', position: { x: cx, y: 0, z: northZ + 0.4 }, rotationY: 0 },
      { kind: 'furniture', variant: 'lab_tank', material: 'glass', color: '#3ce0b5', position: { x: westX, y: 0, z: northZ }, rotationY: 0 },
    );
  } else {
    props.push(
      { kind: 'furniture', variant: 'chest', material: 'wood', position: { x: cx, y: 0, z: northZ }, rotationY: 0 },
    );
  }

  return props;
}

export function buildSemanticGridScene(options: SemanticLayoutOptions): {
  objects: SceneObject[];
  environment: SceneEnvironment;
} {
  if (options.outdoor || options.theme === 'forest' || options.theme === 'village') {
    const isVillage = options.theme === 'village';
    const baseMat = options.groundMaterial || (isVillage ? 'grass' : 'grass');
    const pathMat = baseMat === 'stone' ? 'dirt' : 'dirt';
    const raw = {
      environment: {
        backgroundColor: '#101820',
        fogColor: '#16222c',
        ambientColor: '#9ab8cc',
        timeOfDay: 'dusk',
        weather: 'clear',
      },
      objects: isVillage
        ? [
            // Terreno base + patches orgânicos para quebrar repetição do chão
            { kind: 'floor', variant: 'terrain', material: baseMat, dimensions: { x: 58, y: 0.12, z: 58 }, position: { x: 0, y: 0, z: 0 } },
            { kind: 'floor', variant: 'terrain', material: pathMat, dimensions: { x: 5.5, y: 0.13, z: 54 }, position: { x: 0, y: 0, z: 0 } },
            { kind: 'floor', variant: 'terrain', material: 'dirt', dimensions: { x: 18, y: 0.128, z: 4.5 }, position: { x: -4, y: 0, z: -2 } },
            { kind: 'floor', variant: 'terrain', material: 'stone', dimensions: { x: 15, y: 0.135, z: 13 }, position: { x: 0, y: 0, z: -2 } },
            { kind: 'floor', variant: 'terrain', material: 'dirt', dimensions: { x: 9, y: 0.126, z: 8 }, position: { x: -16, y: 0, z: 12 } },
            { kind: 'floor', variant: 'terrain', material: 'dirt', dimensions: { x: 8, y: 0.126, z: 7 }, position: { x: 16, y: 0, z: -15 } },

            // Casas variadas (materiais, cores e escalas distintas — sem clones)
            { kind: 'furniture', variant: 'house', material: 'wood', color: '#7a553a', scale: { x: 1.05, y: 1.0, z: 1.0 }, position: { x: -14, y: 0, z: -18 }, rotationY: Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'plaster', color: '#9c8b75', scale: { x: 0.92, y: 0.95, z: 0.95 }, position: { x: 13, y: 0, z: -19 }, rotationY: -Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'brick', color: '#7a4938', scale: { x: 1.12, y: 1.08, z: 1.05 }, position: { x: -13, y: 0, z: -7 }, rotationY: Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'wood', color: '#5e432f', scale: { x: 0.88, y: 0.9, z: 0.9 }, position: { x: 14, y: 0, z: -10 }, rotationY: -Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'plaster', color: '#8a7c68', scale: { x: 1.0, y: 1.05, z: 1.1 }, position: { x: -14, y: 0, z: 7 }, rotationY: Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'wood', color: '#6b4d37', scale: { x: 0.95, y: 0.95, z: 0.95 }, position: { x: -12, y: 0, z: 18 }, rotationY: Math.PI / 2 },
            { kind: 'furniture', variant: 'house', material: 'brick', color: '#6e4234', scale: { x: 1.08, y: 1.0, z: 1.0 }, position: { x: 13, y: 0, z: 15 }, rotationY: -Math.PI / 2 },

            // Ferraria distinta (pedra escura maior + bigorna + bancada + forja + barril + Ferreiro)
            { kind: 'furniture', variant: 'house', material: 'stone', color: '#5c554e', scale: { x: 1.25, y: 1.15, z: 1.25 }, position: { x: 13.5, y: 0, z: -1 }, rotationY: -Math.PI / 2 },
            { kind: 'furniture', variant: 'anvil', material: 'metal', position: { x: 8.0, y: 0, z: -1 }, rotationY: -Math.PI / 2 },
            { kind: 'furniture', variant: 'workbench', material: 'wood', position: { x: 8.6, y: 0, z: -3.2 }, rotationY: -Math.PI / 2 },
            { kind: 'light', variant: 'campfire', color: '#ff7b29', position: { x: 8.6, y: 0, z: 1.3 } },
            { kind: 'asset', assetId: 'Barrel_01', position: { x: 9.0, y: 0, z: 2.9 } },
            { kind: 'npc', label: 'Ferreiro', assetName: 'Ferreiro da Vila', position: { x: 7.0, y: 0, z: -1 }, rotationY: -Math.PI / 2 },

            // Praça central e mercado
            { kind: 'furniture', variant: 'well', material: 'stone', position: { x: 0, y: 0, z: -2 }, rotationY: 0 },
            { kind: 'furniture', variant: 'market_stall', material: 'wood', position: { x: -7.5, y: 0, z: -2 }, rotationY: Math.PI / 2 },
            { kind: 'asset', assetId: 'Barrel_01', position: { x: -7.5, y: 0, z: -5 } },
            { kind: 'asset', assetId: 'wooden_crate_01', position: { x: -7.5, y: 0, z: 1 } },
            { kind: 'light', variant: 'torch', color: '#ffb86b', position: { x: -4, y: 0, z: -8 } },
            { kind: 'light', variant: 'torch', color: '#ffb86b', position: { x: 4, y: 0, z: -8 } },
            { kind: 'light', variant: 'torch', color: '#ffb86b', position: { x: -4, y: 0, z: 8 } },
            { kind: 'light', variant: 'torch', color: '#ffb86b', position: { x: 4, y: 0, z: 8 } },

            // Vegetação densa estilo A Vigília (árvores variadas, samambaias CC0, arbustos, flores e rochas)
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.2, y: 1.25, z: 1.2 }, position: { x: -22, y: 0, z: -22 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 0.95, y: 1.0, z: 0.95 }, position: { x: -18, y: 0, z: -24 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.3, y: 1.3, z: 1.3 }, position: { x: 22, y: 0, z: -22 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.0, y: 1.1, z: 1.0 }, position: { x: -24, y: 0, z: -12 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.15, y: 1.15, z: 1.15 }, position: { x: 23, y: 0, z: -5 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 0.9, y: 0.95, z: 0.9 }, position: { x: -23, y: 0, z: 2 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.25, y: 1.2, z: 1.25 }, position: { x: -22, y: 0, z: 14 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.1, y: 1.15, z: 1.1 }, position: { x: 22, y: 0, z: 12 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.0, y: 1.05, z: 1.0 }, position: { x: -19, y: 0, z: 24 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.2, y: 1.2, z: 1.2 }, position: { x: 20, y: 0, z: 23 } },
            { kind: 'vegetation', variant: 'bush', position: { x: -8, y: 0, z: 20 } },
            { kind: 'vegetation', variant: 'bush', position: { x: 7, y: 0, z: 19 } },
            { kind: 'vegetation', variant: 'bush', position: { x: -9, y: 0, z: -14 } },
            { kind: 'vegetation', variant: 'bush', position: { x: 9, y: 0, z: -14 } },
            { kind: 'asset', assetId: 'fern_02', position: { x: -5.5, y: 0, z: 14 } },
            { kind: 'asset', assetId: 'fern_02', position: { x: 5.5, y: 0, z: 13 } },
            { kind: 'asset', assetId: 'fern_02', position: { x: -18, y: 0, z: -2 } },
            { kind: 'vegetation', variant: 'flower', position: { x: -4.5, y: 0, z: 11 } },
            { kind: 'vegetation', variant: 'flower', position: { x: 4.5, y: 0, z: 11 } },
            { kind: 'asset', assetId: 'rock_moss_set_01', position: { x: 9, y: 0, z: 21 } },
            { kind: 'asset', assetId: 'rock_moss_set_01', position: { x: -19, y: 0, z: 19 } },
          ]
        : [
            { kind: 'floor', variant: 'terrain', material: baseMat, dimensions: { x: 56, y: 0.12, z: 56 }, position: { x: 0, y: 0, z: 0 } },
            { kind: 'floor', variant: 'terrain', material: 'stone', dimensions: { x: 5.5, y: 0.13, z: 50 }, position: { x: 0, y: 0, z: 0 } },
            { kind: 'floor', variant: 'terrain', material: 'stone', dimensions: { x: 14, y: 0.132, z: 12 }, position: { x: 0, y: 0, z: -6 } },
            ...(options.theme !== 'forest'
              ? [
                  { kind: 'furniture', variant: 'house', material: 'stone', color: '#6e655f', scale: { x: 1.35, y: 1.25, z: 1.25 }, position: { x: 0, y: 0, z: -18 }, rotationY: 0 },
                  // Jardim frontal com fonte, bancos e estátuas
                  { kind: 'furniture', variant: 'fountain', material: 'stone', position: { x: 0, y: 0, z: -6 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'bench', material: 'stone', position: { x: -4.2, y: 0, z: -6 }, rotationY: Math.PI / 2 },
                  { kind: 'furniture', variant: 'bench', material: 'stone', position: { x: 4.2, y: 0, z: -6 }, rotationY: -Math.PI / 2 },
                  { kind: 'furniture', variant: 'statue', material: 'marble', position: { x: -5.5, y: 0, z: -11 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'statue', material: 'marble', position: { x: 5.5, y: 0, z: -11 }, rotationY: 0 },
                  // Grades/cercas perimetrais com abertura no caminho central
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: -7, y: 0, z: 4 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: -12, y: 0, z: 4 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: 7, y: 0, z: 4 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: 12, y: 0, z: 4 }, rotationY: 0 },
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: -14, y: 0, z: -6 }, rotationY: Math.PI / 2 },
                  { kind: 'furniture', variant: 'fence', material: 'metal', position: { x: 14, y: 0, z: -6 }, rotationY: Math.PI / 2 },
                ]
              : []),
            // Canteiros de flores, samambaias e árvores ao redor
            { kind: 'vegetation', variant: 'flower', position: { x: -3.5, y: 0, z: -2 } },
            { kind: 'vegetation', variant: 'flower', position: { x: 3.5, y: 0, z: -2 } },
            { kind: 'vegetation', variant: 'flower', position: { x: -3.5, y: 0, z: -9.5 } },
            { kind: 'vegetation', variant: 'flower', position: { x: 3.5, y: 0, z: -9.5 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.2, y: 1.2, z: 1.2 }, position: { x: -12, y: 0, z: -12 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 0.95, y: 1.0, z: 0.95 }, position: { x: 12, y: 0, z: -11 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.3, y: 1.25, z: 1.3 }, position: { x: -18, y: 0, z: 0 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.1, y: 1.1, z: 1.1 }, position: { x: 18, y: 0, z: 2 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.0, y: 1.05, z: 1.0 }, position: { x: -14, y: 0, z: 12 } },
            { kind: 'vegetation', variant: 'tree', scale: { x: 1.2, y: 1.2, z: 1.2 }, position: { x: 14, y: 0, z: 14 } },
            { kind: 'vegetation', variant: 'bush', position: { x: -6, y: 0, z: -3 } },
            { kind: 'vegetation', variant: 'bush', position: { x: 6, y: 0, z: 3 } },
            { kind: 'asset', assetId: 'fern_02', position: { x: -8, y: 0, z: 6 } },
            { kind: 'asset', assetId: 'fern_02', position: { x: 8, y: 0, z: -6 } },
            { kind: 'asset', assetId: 'rock_moss_set_01', position: { x: -10, y: 0, z: 18 } },
            { kind: 'asset', assetId: 'street_lamp_01', position: { x: 3.5, y: 0, z: 3.5 } },
            { kind: 'light', variant: 'lantern', color: '#ffd089', position: { x: -3.5, y: 0, z: 3.5 } },
          ],
    };
    const built = buildGeneratedScene(
      JSON.stringify(raw),
      new Set(['rock_moss_set_01', 'street_lamp_01', 'Barrel_01', 'wooden_crate_01', 'fern_02']),
      createLocalId,
    );
    const validated = validateAndRepairScene(built.objects);
    return { objects: validated.objects, environment: built.environment };
  }

  const rooms = options.rooms?.length ? options.rooms : DEFAULT_MANSION_ROOMS;
  const floorMat = options.theme === 'lab' ? 'tile' : options.theme === 'dungeon' ? 'stone' : 'wood';
  const wallMat = options.theme === 'lab' ? 'metal' : options.theme === 'dungeon' ? 'stone' : 'plaster';

  // Posiciona em grade 2x2 borda-com-borda para garantir conectividade sem vãos
  const placedRooms: Array<Record<string, unknown>> = [];
  const allProps: Array<Record<string, unknown>> = [];

  const coords = [
    { x: -5, z: -5 },
    { x: 5, z: -5 },
    { x: -5, z: 5 },
    { x: 5, z: 5 },
  ];

  rooms.slice(0, 4).forEach((room, i) => {
    const pos = coords[i];
    const w = 10;
    const d = 10;
    const openings: Array<{ side: string; offset: number; width: number; type: string }> = [];
    if (i === 0) openings.push({ side: 'east', offset: 0, width: 1.6, type: 'door' }, { side: 'south', offset: 0, width: 1.6, type: 'door' });
    if (i === 1) openings.push({ side: 'west', offset: 0, width: 1.6, type: 'door' }, { side: 'south', offset: 0, width: 1.6, type: 'door' });
    if (i === 2) openings.push({ side: 'north', offset: 0, width: 1.6, type: 'door' }, { side: 'east', offset: 0, width: 1.6, type: 'door' });
    if (i === 3) openings.push({ side: 'north', offset: 0, width: 1.6, type: 'door' }, { side: 'west', offset: 0, width: 1.6, type: 'door' });

    placedRooms.push({
      x: pos.x,
      z: pos.z,
      width: w,
      depth: d,
      height: 3.4,
      floorMaterial: floorMat,
      wallMaterial: wallMat,
      openings,
    });
    allProps.push(...propsForRoom(room.role, pos.x, pos.z, w, d));
  });

  const built = buildGeneratedScene(
    JSON.stringify({ rooms: placedRooms, objects: allProps }),
    new Set(['wooden_bookshelf_worn', 'WoodenTable_01', 'WoodenChair_01', 'Barrel_01']),
    createLocalId,
  );
  const validated = validateAndRepairScene(built.objects);
  return { objects: validated.objects, environment: built.environment };
}

export interface SemanticMapPlan {
  type?: 'indoor' | 'outdoor';
  theme?: SemanticLayoutOptions['theme'];
  groundMaterial?: string;
  rooms?: Array<{ name?: string; role?: SemanticRoomRole; width?: number; depth?: number }>;
  elements?: string[];
}

export function buildSceneFromSemanticPlan(plan: SemanticMapPlan): {
  objects: SceneObject[];
  environment: SceneEnvironment;
} {
  const theme: SemanticLayoutOptions['theme'] = plan.theme || 'mansion';
  const outdoor = plan.type === 'outdoor' || theme === 'forest' || theme === 'village';
  const rooms: SemanticRoomSpec[] | undefined = plan.rooms?.length
    ? plan.rooms.slice(0, 4).map((r, idx) => ({
        id: `room-${idx}`,
        name: r.name || `Sala ${idx + 1}`,
        role: r.role || 'hall',
        width: Math.max(8, Math.min(14, Number(r.width) || 10)),
        depth: Math.max(8, Math.min(12, Number(r.depth) || 10)),
      }))
    : undefined;

  return buildSemanticGridScene({
    theme,
    outdoor,
    groundMaterial: plan.groundMaterial,
    rooms,
  });
}
