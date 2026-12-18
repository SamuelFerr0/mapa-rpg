import type { SceneObject, SceneObjectKind } from '@/types';

export interface SceneEnvironment {
  backgroundColor: string;
  fogColor: string;
  ambientColor: string;
  timeOfDay?: string;
  weather?: string;
  battlemapUrl?: string;
  battlemapSize?: number;
}

export interface BuiltMapScene {
  objects: SceneObject[];
  environment: SceneEnvironment;
}

export const MAX_SCENE_OBJECTS = 340;

export const ALLOWED_MATERIALS = [
  'wood', 'stone', 'brick', 'metal', 'fabric', 'marble', 'dirt', 'tile',
  'grass', 'leaves', 'water', 'glass', 'leather', 'rope', 'sand', 'plaster', 'hay',
] as const;

export const ALLOWED_VARIANTS = [
  'table', 'chair', 'bed', 'bookshelf', 'chest', 'barrel', 'altar', 'statue', 'crate', 'pillar',
  'sofa', 'desk', 'bench', 'rug', 'cabinet', 'shelf', 'stairs', 'fence', 'fountain', 'well',
  'gravestone', 'ruin', 'market_stall', 'anvil', 'cauldron', 'tent', 'sign', 'debris',
  'tree', 'bush', 'rock', 'dead_tree', 'flower', 'mushroom',
  'candle', 'lamp', 'campfire', 'torch', 'lantern', 'streetlight', 'ceiling_light', 'door', 'window', 'terrain',
  'counter', 'fireplace', 'coffin', 'cart', 'house', 'cross',
  'lab_tank', 'workbench', 'computer', 'server_rack', 'stretcher', 'filing_cabinet', 'locker', 'control_panel', 'stool', 'sink',
  'car', 'police_car', 'building_modern', 'barricade', 'dumpster', 'vending_machine', 'road_marking',
] as const;

const ALLOWED_KINDS = new Set<SceneObjectKind>([
  'wall', 'door', 'window', 'floor', 'ceiling', 'furniture', 'light', 'vegetation', 'npc', 'asset',
  'wall_module', 'door_module', 'window_module', 'floor_module', 'ceiling_module',
]);
const MATERIALS = new Set<string>(ALLOWED_MATERIALS);
const VARIANTS = new Set<string>(ALLOWED_VARIANTS);
export const WORLD_LIMIT = 32;
const MAX_ROOMS = 18;
const MAX_GROUP_COUNT = 50;
const ROOM_MAX_SIZE = 52;

// Altura do tampo de cada móvel (com escala 1), usada para apoiar velas sobre ele.
const SURFACE_HEIGHTS: Record<string, number> = {
  table: 0.85, desk: 0.82, altar: 1.0, counter: 1.1, crate: 0.8, barrel: 1.0,
  chest: 0.78, bench: 0.5, shelf: 1.2, cabinet: 1.9, coffin: 0.7,
  workbench: 0.92, filing_cabinet: 1.35,
};
const SAFE_SPAWN_RADIUS = 0.9;
const DEFAULT_ENVIRONMENT: SceneEnvironment = {
  backgroundColor: '#0e1117',
  fogColor: '#121620',
  ambientColor: '#9ab0c9',
  timeOfDay: 'dusk',
  weather: 'clear',
};

type RecordValue = Record<string, unknown>;
type Side = 'north' | 'south' | 'east' | 'west';

interface RoomOpening {
  side: Side;
  offset: number;
  width: number;
  type: 'opening' | 'door' | 'window';
}

interface NormalizedRoom {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  floorMaterial?: string;
  wallMaterial?: string;
  floorColor?: string;
  wallColor?: string;
  openings: RoomOpening[];
}

function isRecord(value: unknown): value is RecordValue {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number, min: number, max: number) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function text(value: unknown, maxLength: number) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : undefined;
}

function token(value: unknown) {
  return text(value, 40)?.toLocaleLowerCase().replace(/[\s-]+/g, '_');
}

function validColor(value: unknown) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
}

/**
 * Em Three.js (linear workflow), cores sRGB abaixo de ~#4a4a4a multiplicadas por texturas PBR
 * viram preto absoluto (~0.004 linear). Eleva suavemente cores excessivamente escuras de pisos/paredes
 * preservando o matiz para manter ladrilhos, tábuas e pedras sempre legíveis no diorama.
 */
function readableSurfaceColor(value: unknown, minLuma = 92): string | undefined {
  const hex = validColor(value);
  if (!hex) return undefined;
  let r = parseInt(hex.slice(1, 3), 16);
  let g = parseInt(hex.slice(3, 5), 16);
  let b = parseInt(hex.slice(5, 7), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma >= minLuma) return hex;
  if (luma < 6) {
    r = minLuma;
    g = minLuma;
    b = Math.min(255, minLuma + 8);
  } else {
    const boost = minLuma / luma;
    const lift = Math.max(0, minLuma - luma) * 0.35;
    r = Math.min(235, Math.round(r * boost * 0.7 + r + lift));
    g = Math.min(235, Math.round(g * boost * 0.7 + g + lift));
    b = Math.min(235, Math.round(b * boost * 0.7 + b + lift));
  }
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`;
}

function validMaterial(value: unknown) {
  const material = token(value);
  return material && MATERIALS.has(material) ? material : undefined;
}

function validVariant(value: unknown) {
  const variant = token(value);
  return variant && VARIANTS.has(variant) ? variant : undefined;
}

function validImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 4_000_000) return undefined;
  if (/^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,|\/)/i.test(trimmed)) return trimmed;
  return undefined;
}

function normalizeEnvironment(value: unknown, fallback = DEFAULT_ENVIRONMENT): SceneEnvironment {
  const environment = isRecord(value) ? value : {};
  const battlemapUrl = validImageUrl(environment.battlemapUrl) ?? fallback.battlemapUrl;
  const battlemapSize = environment.battlemapSize !== undefined
    ? numberOr(environment.battlemapSize, 28, 10, 64)
    : fallback.battlemapSize;
  return {
    backgroundColor: validColor(environment.backgroundColor) || fallback.backgroundColor,
    fogColor: validColor(environment.fogColor) || fallback.fogColor,
    ambientColor: validColor(environment.ambientColor) || fallback.ambientColor,
    ...(text(environment.timeOfDay, 24) ? { timeOfDay: token(environment.timeOfDay) } : fallback.timeOfDay ? { timeOfDay: fallback.timeOfDay } : {}),
    ...(text(environment.weather, 24) ? { weather: token(environment.weather) } : fallback.weather ? { weather: fallback.weather } : {}),
    ...(battlemapUrl ? { battlemapUrl } : {}),
    ...(battlemapSize ? { battlemapSize } : {}),
  };
}

function extractJson(response: string): RecordValue {
  const firstBrace = response.indexOf('{');
  const lastBrace = response.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace < firstBrace) {
    throw new Error('A resposta da IA não veio em JSON. Esperado um objeto com "rooms" e/ou "objects".');
  }
  try {
    const parsed: unknown = JSON.parse(response.slice(firstBrace, lastBrace + 1));
    if (!isRecord(parsed)) throw new Error('O JSON da IA deve ter um objeto na raiz.');
    return parsed;
  } catch (error) {
    if (error instanceof Error && error.message === 'O JSON da IA deve ter um objeto na raiz.') throw error;
    throw new Error('A IA retornou JSON malformado; não foi possível montar o mapa. Tente gerar novamente.');
  }
}

function normalizeObject(raw: unknown, createId: () => string, knownAssetIds: ReadonlySet<string>): SceneObject | null {
  if (!isRecord(raw)) return null;
  const kind = raw.kind;
  if (typeof kind !== 'string' || !ALLOWED_KINDS.has(kind as SceneObjectKind)) return null;

  const requestedAssetId = text(raw.assetId, 100);
  if (requestedAssetId && !knownAssetIds.has(requestedAssetId)) {
    throw new Error(`A IA usou o asset desconhecido "${requestedAssetId}". Use somente IDs da biblioteca informada.`);
  }
  if (kind === 'asset' && !requestedAssetId) return null;

  const position = isRecord(raw.position) ? raw.position : {};
  const dimensions = isRecord(raw.dimensions) ? raw.dimensions : null;
  const requestedScale = isRecord(raw.scale) ? raw.scale : {};
  const variant = validVariant(raw.variant);
  const material = validMaterial(raw.material);
  const color = (kind === 'floor' || kind === 'wall')
    ? readableSurfaceColor(raw.color, 56)
    : readableSurfaceColor(raw.color, 44);
  const assetName = text(raw.assetName, 80);

  return {
    id: createId(),
    kind: kind as SceneObjectKind,
    ...(requestedAssetId ? { assetId: requestedAssetId } : {}),
    ...(assetName ? { assetName } : {}),
    ...(variant ? { variant } : {}),
    ...(material ? { material } : {}),
    ...(color ? { color } : {}),
    ...(dimensions ? {
      dimensions: {
        x: numberOr(dimensions.x, 1, 0.1, WORLD_LIMIT * 2),
        y: numberOr(dimensions.y, 1, 0.1, 8),
        z: numberOr(dimensions.z, 1, 0.1, WORLD_LIMIT * 2),
      },
    } : {}),
    position: {
      x: numberOr(position.x, 0, -WORLD_LIMIT, WORLD_LIMIT),
      y: numberOr(position.y, 0, 0, 6),
      z: numberOr(position.z, 0, -WORLD_LIMIT, WORLD_LIMIT),
    },
    rotationY: numberOr(raw.rotationY, 0, -Math.PI * 4, Math.PI * 4),
    scale: {
      x: numberOr(requestedScale.x, 1, 0.5, 3),
      y: numberOr(requestedScale.y, 1, 0.5, 3),
      z: numberOr(requestedScale.z, 1, 0.5, 3),
    },
  };
}

function normalizeSide(value: unknown): Side | null {
  const side = token(value);
  if (side === 'north' || side === 'norte' || side === 'n') return 'north';
  if (side === 'south' || side === 'sul' || side === 's') return 'south';
  if (side === 'east' || side === 'leste' || side === 'e') return 'east';
  if (side === 'west' || side === 'oeste' || side === 'w' || side === 'o') return 'west';
  return null;
}

function normalizeRoom(raw: unknown): NormalizedRoom | null {
  if (!isRecord(raw)) return null;
  const position = isRecord(raw.position) ? raw.position : {};
  const dimensions = isRecord(raw.dimensions) ? raw.dimensions : {};
  const size = isRecord(raw.size) ? raw.size : {};
  const width = numberOr(raw.width ?? dimensions.x ?? size.x, 10, 3, ROOM_MAX_SIZE);
  const depth = numberOr(raw.depth ?? dimensions.z ?? size.z, 10, 3, ROOM_MAX_SIZE);
  const height = numberOr(raw.height ?? raw.wallHeight ?? dimensions.y, 3, 2.2, 4);
  const centerX = numberOr(raw.x ?? position.x, 0, -WORLD_LIMIT, WORLD_LIMIT);
  const centerZ = numberOr(raw.z ?? position.z, 0, -WORLD_LIMIT, WORLD_LIMIT);
  const requestedOpenings = [
    ...(Array.isArray(raw.openings) ? raw.openings : []),
    ...(Array.isArray(raw.doors) ? raw.doors.map((door) => isRecord(door) ? { ...door, type: 'door' } : door) : []),
  ].slice(0, 20);

  const openings = requestedOpenings.flatMap((value): RoomOpening[] => {
    if (!isRecord(value)) return [];
    const side = normalizeSide(value.side);
    if (!side) return [];
    const sideLength = side === 'north' || side === 'south' ? width : depth;
    const widthLimit = Math.max(0.8, sideLength - 0.6);
    const openingWidth = numberOr(value.width, 1.4, 0.8, Math.min(4, widthLimit));
    const offsetLimit = Math.max(0, sideLength / 2 - openingWidth / 2 - 0.25);
    const requestedType = token(value.type ?? value.kind);
    const type: RoomOpening['type'] = value.door === true || requestedType === 'door' || requestedType === 'porta'
      ? 'door'
      : requestedType === 'window' || requestedType === 'janela' ? 'window' : 'opening';
    return [{
      side,
      offset: numberOr(value.offset ?? value.at, 0, -offsetLimit, offsetLimit),
      width: openingWidth,
      type,
    }];
  });

  return {
    x: clamp(centerX, -WORLD_LIMIT + width / 2, WORLD_LIMIT - width / 2),
    z: clamp(centerZ, -WORLD_LIMIT + depth / 2, WORLD_LIMIT - depth / 2),
    width,
    depth,
    height,
    floorMaterial: validMaterial(raw.floorMaterial),
    wallMaterial: validMaterial(raw.wallMaterial),
    floorColor: readableSurfaceColor(raw.floorColor, 96),
    wallColor: readableSurfaceColor(raw.wallColor, 104),
    openings,
  };
}

function resolveRoomLayout(rooms: NormalizedRoom[]): NormalizedRoom[] {
  const placed: NormalizedRoom[] = [];
  for (const raw of rooms) {
    const width = Math.max(4, Math.round(raw.width));
    const depth = Math.max(4, Math.round(raw.depth));
    let x = Math.round(raw.x * 2) / 2;
    let z = Math.round(raw.z * 2) / 2;

    // Prevent overlapping rooms by snapping colliding rooms flush edge-to-edge
    for (let pass = 0; pass < 6; pass += 1) {
      let moved = false;
      for (const other of placed) {
        const minDx = (width + other.width) / 2;
        const minDz = (depth + other.depth) / 2;
        const dx = x - other.x;
        const dz = z - other.z;
        const overlapX = minDx - Math.abs(dx);
        const overlapZ = minDz - Math.abs(dz);
        if (overlapX > 0.15 && overlapZ > 0.15) {
          if (overlapX <= overlapZ) {
            const signX = dx >= 0 ? 1 : -1;
            x = other.x + signX * minDx;
          } else {
            const signZ = dz >= 0 ? 1 : -1;
            z = other.z + signZ * minDz;
          }
          x = clamp(x, -WORLD_LIMIT + width / 2, WORLD_LIMIT - width / 2);
          z = clamp(z, -WORLD_LIMIT + depth / 2, WORLD_LIMIT - depth / 2);
          moved = true;
        }
      }
      if (!moved) break;
    }

    placed.push({
      ...raw,
      x,
      z,
      width,
      depth,
      openings: [...raw.openings],
    });
  }

  // Ensure adjacent rooms share a connecting doorway opening
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i];
      const b = placed[j];
      const touchEastWest = Math.abs(Math.abs(a.x - b.x) - (a.width + b.width) / 2) < 0.35;
      const touchNorthSouth = Math.abs(Math.abs(a.z - b.z) - (a.depth + b.depth) / 2) < 0.35;

      if (touchEastWest) {
        const minZ = Math.max(a.z - a.depth / 2, b.z - b.depth / 2);
        const maxZ = Math.min(a.z + a.depth / 2, b.z + b.depth / 2);
        if (maxZ - minZ >= 2.0) {
          const sharedZ = (minZ + maxZ) / 2;
          const sideA: Side = a.x < b.x ? 'east' : 'west';
          const sideB: Side = a.x < b.x ? 'west' : 'east';
          if (!a.openings.some((o) => o.side === sideA)) {
            a.openings.push({ side: sideA, offset: clamp(sharedZ - a.z, -a.depth / 2 + 1, a.depth / 2 - 1), width: 1.6, type: 'door' });
          }
          if (!b.openings.some((o) => o.side === sideB)) {
            b.openings.push({ side: sideB, offset: clamp(sharedZ - b.z, -b.depth / 2 + 1, b.depth / 2 - 1), width: 1.6, type: 'opening' });
          }
        }
      } else if (touchNorthSouth) {
        const minX = Math.max(a.x - a.width / 2, b.x - b.width / 2);
        const maxX = Math.min(a.x + a.width / 2, b.x + b.width / 2);
        if (maxX - minX >= 2.0) {
          const sharedX = (minX + maxX) / 2;
          const sideA: Side = a.z < b.z ? 'south' : 'north';
          const sideB: Side = a.z < b.z ? 'north' : 'south';
          if (!a.openings.some((o) => o.side === sideA)) {
            a.openings.push({ side: sideA, offset: clamp(sharedX - a.x, -a.width / 2 + 1, a.width / 2 - 1), width: 1.6, type: 'door' });
          }
          if (!b.openings.some((o) => o.side === sideB)) {
            b.openings.push({ side: sideB, offset: clamp(sharedX - b.x, -b.width / 2 + 1, b.width / 2 - 1), width: 1.6, type: 'opening' });
          }
        }
      }
    }
  }

  return placed;
}

function buildRoom(room: NormalizedRoom, createId: () => string, allRooms: NormalizedRoom[] = [room], roomIndex = 0): SceneObject[] {
  const thickness = 0.24;
  const objects: SceneObject[] = [{
    id: createId(),
    kind: 'floor',
    variant: 'terrain',
    ...(room.floorMaterial ? { material: room.floorMaterial } : { material: 'wood' }),
    ...(room.floorColor ? { color: room.floorColor } : {}),
    dimensions: { x: room.width, y: 0.1, z: room.depth },
    position: { x: room.x, y: 0, z: room.z },
    rotationY: 0,
    scale: { x: 1, y: 1, z: 1 },
  }];

  const sideData = (side: Side) => {
    const horizontal = side === 'north' || side === 'south';
    const length = horizontal ? room.width : room.depth;
    return {
      horizontal,
      length,
      fixedX: side === 'west' ? room.x - room.width / 2 : side === 'east' ? room.x + room.width / 2 : room.x,
      fixedZ: side === 'north' ? room.z - room.depth / 2 : side === 'south' ? room.z + room.depth / 2 : room.z,
    };
  };

  // Detect if another room abuts this side (shared interior wall)
  const neighborOnSide = (side: Side): { exists: boolean; ownedByEarlier: boolean } => {
    const data = sideData(side);
    let exists = false;
    let ownedByEarlier = false;
    allRooms.forEach((other, idx) => {
      if (idx === roomIndex) return;
      if (data.horizontal) {
        const otherZ = side === 'north' ? other.z + other.depth / 2 : other.z - other.depth / 2;
        const overlapX = Math.min(room.x + room.width / 2, other.x + other.width / 2) - Math.max(room.x - room.width / 2, other.x - other.width / 2);
        if (Math.abs(data.fixedZ - otherZ) < 0.4 && overlapX > 1.2) {
          exists = true;
          if (idx < roomIndex) ownedByEarlier = true;
        }
      } else {
        const otherX = side === 'west' ? other.x + other.width / 2 : other.x - other.width / 2;
        const overlapZ = Math.min(room.z + room.depth / 2, other.z + other.depth / 2) - Math.max(room.z - room.depth / 2, other.z - other.depth / 2);
        if (Math.abs(data.fixedX - otherX) < 0.4 && overlapZ > 1.2) {
          exists = true;
          if (idx < roomIndex) ownedByEarlier = true;
        }
      }
    });
    return { exists, ownedByEarlier };
  };

  // 3/4 Isometric Diorama Cutaway (estilo Enigma do Medo / Ordem Paranormal):
  // - Paredes de fundo (north / west): altura total para emoldurar estantes, janelas e luzes.
  // - Paredes divisórias internas: meia-altura em corte (1.55m) para leitura clara dos cômodos.
  // - Paredes frontais externas (south / east, voltadas para a câmera 3/4): corte arquitetônico baixo (0.48m).
  const wallHeightForSide = (side: Side, isInterior: boolean) => {
    if (isInterior) return Math.min(1.55, room.height);
    if (side === 'south' || side === 'east') return 0.48;
    return room.height;
  };

  const addWall = (side: Side, offset: number, length: number, baseY: number, height: number) => {
    if (length < 0.12 || height < 0.1) return;
    const data = sideData(side);
    objects.push({
      id: createId(),
      kind: 'wall',
      ...(room.wallMaterial ? { material: room.wallMaterial } : { material: 'stone' }),
      ...(room.wallColor ? { color: room.wallColor } : {}),
      dimensions: { x: length, y: height, z: thickness },
      position: {
        x: data.horizontal ? room.x + offset : data.fixedX,
        y: baseY,
        z: data.horizontal ? data.fixedZ : room.z + offset,
      },
      rotationY: data.horizontal ? 0 : Math.PI / 2,
      scale: { x: 1, y: 1, z: 1 },
    });
  };

  (['north', 'south', 'east', 'west'] as Side[]).forEach((side) => {
    const neighbor = neighborOnSide(side);
    if (neighbor.ownedByEarlier) return; // Evita parede dupla entre duas salas vizinhas

    const data = sideData(side);
    const sideHeight = wallHeightForSide(side, neighbor.exists);
    const isCutawayFront = !neighbor.exists && (side === 'south' || side === 'east');

    const openings = room.openings
      .filter((opening) => opening.side === side)
      .sort((a, b) => a.offset - b.offset)
      .slice(0, 6);
    let cursor = -data.length / 2;

    openings.forEach((opening) => {
      const start = opening.offset - opening.width / 2;
      const end = opening.offset + opening.width / 2;
      if (start > cursor) addWall(side, (cursor + start) / 2, start - cursor, 0, sideHeight);
      if (end <= cursor) return;
      cursor = Math.max(cursor, end);

      const position = {
        x: data.horizontal ? room.x + opening.offset : data.fixedX,
        y: 0,
        z: data.horizontal ? data.fixedZ : room.z + opening.offset,
      };
      if (opening.type === 'door') {
        objects.push({
          id: createId(),
          kind: 'door',
          variant: 'door',
          material: 'wood',
          dimensions: {
            x: opening.width,
            y: isCutawayFront ? 1.15 : Math.min(2.2, room.height - 0.1),
            z: thickness * 0.75,
          },
          position,
          rotationY: data.horizontal ? 0 : Math.PI / 2,
          scale: { x: 1, y: 1, z: 1 },
        });
      } else if (opening.type === 'window' && !isCutawayFront) {
        const sillHeight = Math.min(0.9, sideHeight * 0.3);
        const headerBase = Math.min(2.1, sideHeight - 0.2);
        addWall(side, opening.offset, opening.width, 0, sillHeight);
        if (sideHeight > headerBase + 0.12) {
          addWall(side, opening.offset, opening.width, headerBase, sideHeight - headerBase);
        }
        objects.push({
          id: createId(),
          kind: 'window',
          variant: 'window',
          material: 'glass',
          dimensions: { x: opening.width, y: Math.max(0.5, Math.min(sideHeight, headerBase) - sillHeight), z: 0.12 },
          position,
          rotationY: data.horizontal ? 0 : Math.PI / 2,
          scale: { x: 1, y: 1, z: 1 },
        });
      } else if (opening.type === 'window' && isCutawayFront) {
        addWall(side, opening.offset, opening.width, 0, sideHeight);
      }
    });
    if (cursor < data.length / 2) addWall(side, (cursor + data.length / 2) / 2, data.length / 2 - cursor, 0, sideHeight);
  });

  return objects;
}

function footprint(object: SceneObject) {
  if (object.dimensions) return { x: object.dimensions.x, z: object.dimensions.z };
  if (object.kind === 'wall' || object.kind === 'wall_module') return { x: 3, z: 0.24 };
  if (object.kind === 'door' || object.kind === 'door_module') return { x: 1.2, z: 0.2 };
  if (object.kind === 'window' || object.kind === 'window_module') return { x: 1.5, z: 0.2 };
  return { x: 1.4, z: 1.4 };
}

function blocksSpawn(object: SceneObject) {
  if (
    ['floor', 'floor_module', 'ceiling', 'ceiling_module'].includes(object.kind) ||
    object.variant === 'rug' ||
    object.variant === 'road_marking' ||
    object.variant === 'ceiling_light'
  ) {
    return false;
  }
  if (object.position.y > 2.5 && object.kind !== 'wall') return false;
  const size = footprint(object);
  const halfX = size.x * (object.scale?.x ?? 1) / 2;
  const halfZ = size.z * (object.scale?.z ?? 1) / 2;
  const dx = object.position.x;
  const dz = object.position.z - 3;
  const cosine = Math.cos(object.rotationY);
  const sine = Math.sin(object.rotationY);
  const localX = cosine * dx - sine * dz;
  const localZ = sine * dx + cosine * dz;
  const closestX = clamp(localX, -halfX, halfX);
  const closestZ = clamp(localZ, -halfZ, halfZ);
  const distanceX = localX - closestX;
  const distanceZ = localZ - closestZ;
  return distanceX * distanceX + distanceZ * distanceZ < SAFE_SPAWN_RADIUS * SAFE_SPAWN_RADIUS;
}

function containsPoint(object: SceneObject, x: number, z: number, margin = 0) {
  const size = footprint(object);
  const halfX = size.x * (object.scale?.x ?? 1) / 2 + margin;
  const halfZ = size.z * (object.scale?.z ?? 1) / 2 + margin;
  const dx = x - object.position.x;
  const dz = z - object.position.z;
  const cosine = Math.cos(object.rotationY);
  const sine = Math.sin(object.rotationY);
  const localX = cosine * dx - sine * dz;
  const localZ = sine * dx + cosine * dz;
  return Math.abs(localX) <= halfX && Math.abs(localZ) <= halfZ;
}

function supportFootprint(object: SceneObject) {
  const defaults: Record<string, { x: number; z: number }> = {
    table: { x: 1.8, z: 1.05 }, desk: { x: 1.6, z: 0.8 }, altar: { x: 2, z: 1 }, counter: { x: 3.2, z: 0.8 },
    crate: { x: 0.9, z: 0.9 }, barrel: { x: 0.8, z: 0.8 }, chest: { x: 1.05, z: 0.7 }, bench: { x: 1.8, z: 0.5 },
    shelf: { x: 1.4, z: 0.4 }, cabinet: { x: 1.2, z: 0.6 }, coffin: { x: 0.8, z: 2.1 },
    workbench: { x: 2.2, z: 0.9 }, computer: { x: 1.4, z: 0.8 }, lab_tank: { x: 1.2, z: 1.2 },
    server_rack: { x: 0.9, z: 0.8 }, stretcher: { x: 0.95, z: 2.1 }, filing_cabinet: { x: 0.6, z: 0.65 },
    locker: { x: 0.9, z: 0.55 }, control_panel: { x: 1.4, z: 0.55 }, sink: { x: 1.1, z: 0.65 },
  };
  return object.dimensions ? { x: object.dimensions.x, z: object.dimensions.z } : defaults[object.variant || ''] || { x: 1, z: 1 };
}

/**
 * As peças procedurais já nascem apoiadas no chão (origem na base). A IA
 * costuma enviar y = metade da altura, o que fazia móveis e luzes flutuarem.
 * Aqui tudo é apoiado no piso; apenas velas podem ficar sobre um tampo.
 */
function groundObjects(objects: SceneObject[]) {
  const supports = objects.filter((object) => object.kind === 'furniture' && object.variant && SURFACE_HEIGHTS[object.variant] !== undefined);

  objects.forEach((object) => {
    if (object.kind === 'ceiling' || object.kind === 'ceiling_module') return;
    if (object.kind === 'wall' && object.position.y > 0) return; // vergas e peitoris de janelas criados pelas salas

    if (object.kind === 'light' && object.variant === 'candle') {
      const support = supports.find((candidate) => {
        const size = supportFootprint(candidate);
        return containsPoint({ ...candidate, dimensions: { x: size.x, y: 1, z: size.z } }, object.position.x, object.position.z, 0.05);
      });
      object.position.y = support ? SURFACE_HEIGHTS[support.variant!] * (support.scale?.y ?? 1) : 0;
      return;
    }
    object.position.y = 0;
  });

  // Pisos sobrepostos no mesmo plano piscavam (z-fighting). O maior fica
  // embaixo e os menores sobem alguns milímetros.
  objects
    .filter((object) => object.kind === 'floor' || object.kind === 'floor_module')
    .sort((a, b) => {
      const area = (item: SceneObject) => (item.dimensions?.x ?? 4) * (item.dimensions?.z ?? 4) * (item.scale?.x ?? 1) * (item.scale?.z ?? 1);
      return area(b) - area(a);
    })
    .forEach((floor, index) => {
      floor.position.y = Math.min(0.08, index * 0.006);
    });
  return objects;
}

function propRadius(object: SceneObject): number {
  if (object.variant === 'house' || object.variant === 'building_modern') return 2.8;
  if (object.variant === 'car' || object.variant === 'police_car') return 1.5;
  if (object.variant === 'table' || object.variant === 'bed' || object.variant === 'sofa' || object.variant === 'counter' || object.variant === 'workbench' || object.variant === 'fireplace') return 1.05;
  if (object.variant === 'chair' || object.variant === 'stool' || object.kind === 'light' || object.kind === 'npc') return 0.42;
  const size = supportFootprint(object);
  return Math.max(0.48, Math.min(2.6, Math.max(size.x, size.z) * (object.scale?.x ?? 1) * 0.4));
}

const WALL_HUGGING_VARIANTS = new Set([
  'bookshelf', 'shelf', 'cabinet', 'locker', 'filing_cabinet',
  'server_rack', 'control_panel', 'fireplace', 'sink', 'vending_machine',
]);

const ORTHOGONAL_FURNITURE_VARIANTS = new Set([
  'table', 'desk', 'workbench', 'computer', 'bed', 'sofa',
  'counter', 'altar', 'stretcher', 'rug', 'coffin',
]);

const TABLE_ANCHOR_VARIANTS = new Set([
  'table', 'desk', 'workbench', 'computer', 'counter',
]);

function findContainingRoom(x: number, z: number, rooms: NormalizedRoom[]): NormalizedRoom | null {
  for (const room of rooms) {
    if (
      Math.abs(x - room.x) <= room.width / 2 + 0.8 &&
      Math.abs(z - room.z) <= room.depth / 2 + 0.8
    ) {
      return room;
    }
  }
  return null;
}

function nearRoomOpening(room: NormalizedRoom, side: Side, coordAlongWall: number, margin = 1.15): boolean {
  return room.openings.some(
    (op) => op.side === side && Math.abs(coordAlongWall - op.offset) < op.width / 2 + margin,
  );
}

/**
 * Organizador espacial arquitetônico:
 * - Mantém móveis internos estritamente dentro dos limites de sua sala;
 * - Encosta estantes, armários, racks, painéis e pias nas paredes virados para o centro (preferindo paredes de fundo north/west);
 * - Alinha mesas, camas, bancadas e tapetes ortogonalmente às paredes;
 * - Orienta cadeiras e banquetas para olhar diretamente para a mesa/bancada mais próxima.
 */
function organizeInteriorLayout(objects: SceneObject[], rooms: NormalizedRoom[]): SceneObject[] {
  if (!rooms.length) return objects;

  for (const obj of objects) {
    if (['floor', 'floor_module', 'ceiling', 'ceiling_module', 'wall', 'wall_module', 'door', 'door_module', 'window', 'window_module'].includes(obj.kind)) {
      continue;
    }
    const room = findContainingRoom(obj.position.x, obj.position.z, rooms);
    if (!room) continue;

    const size = supportFootprint(obj);
    const halfW = (size.x * (obj.scale?.x ?? 1)) / 2;
    const halfD = (size.z * (obj.scale?.z ?? 1)) / 2;
    const margin = Math.max(0.45, Math.min(halfW, halfD) + 0.18);

    const minX = room.x - room.width / 2 + margin;
    const maxX = room.x + room.width / 2 - margin;
    const minZ = room.z - room.depth / 2 + margin;
    const maxZ = room.z + room.depth / 2 - margin;

    if (minX < maxX) obj.position.x = clamp(obj.position.x, minX, maxX);
    if (minZ < maxZ) obj.position.z = clamp(obj.position.z, minZ, maxZ);

    if (obj.variant && WALL_HUGGING_VARIANTS.has(obj.variant)) {
      const distNorth = Math.abs(obj.position.z - (room.z - room.depth / 2));
      const distWest = Math.abs(obj.position.x - (room.x - room.width / 2));
      const distEast = Math.abs(obj.position.x - (room.x + room.width / 2)) + 0.75; // penaliza paredes em corte
      const distSouth = Math.abs(obj.position.z - (room.z + room.depth / 2)) + 0.75;

      const candidates: Array<{ side: Side; score: number }> = [
        { side: 'north', score: distNorth },
        { side: 'west', score: distWest },
        { side: 'east', score: distEast },
        { side: 'south', score: distSouth },
      ];
      candidates.sort((a, b) => a.score - b.score);
      const chosen = candidates[0];

      if (chosen && chosen.score < 3.4) {
        const wallFlush = halfD + 0.22;
        if (chosen.side === 'north') {
          obj.position.z = room.z - room.depth / 2 + wallFlush;
          obj.rotationY = 0;
          if (nearRoomOpening(room, 'north', obj.position.x - room.x)) {
            obj.position.x = clamp(obj.position.x + 1.8, minX, maxX);
          }
        } else if (chosen.side === 'west') {
          obj.position.x = room.x - room.width / 2 + wallFlush;
          obj.rotationY = Math.PI / 2;
          if (nearRoomOpening(room, 'west', obj.position.z - room.z)) {
            obj.position.z = clamp(obj.position.z + 1.8, minZ, maxZ);
          }
        } else if (chosen.side === 'east') {
          obj.position.x = room.x + room.width / 2 - wallFlush;
          obj.rotationY = -Math.PI / 2;
          if (nearRoomOpening(room, 'east', obj.position.z - room.z)) {
            obj.position.z = clamp(obj.position.z - 1.8, minZ, maxZ);
          }
        } else {
          obj.position.z = room.z + room.depth / 2 - wallFlush;
          obj.rotationY = Math.PI;
          if (nearRoomOpening(room, 'south', obj.position.x - room.x)) {
            obj.position.x = clamp(obj.position.x - 1.8, minX, maxX);
          }
        }
      }
    } else if (obj.variant && ORTHOGONAL_FURNITURE_VARIANTS.has(obj.variant)) {
      const quarterTurn = Math.PI / 2;
      obj.rotationY = Math.round(obj.rotationY / quarterTurn) * quarterTurn;
    }
  }

  // Orienta cadeiras e banquetas para olhar para a mesa/bancada/computador mais próxima
  const anchors = objects.filter((o) => o.variant && TABLE_ANCHOR_VARIANTS.has(o.variant));
  if (anchors.length) {
    for (const obj of objects) {
      if (obj.variant !== 'chair' && obj.variant !== 'stool') continue;
      let nearest: SceneObject | null = null;
      let bestDistSq = 2.6 * 2.6;
      for (const anchor of anchors) {
        const dx = anchor.position.x - obj.position.x;
        const dz = anchor.position.z - obj.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq && dSq > 0.04) {
          bestDistSq = dSq;
          nearest = anchor;
        }
      }
      if (nearest) {
        obj.rotationY = Number(Math.atan2(nearest.position.x - obj.position.x, nearest.position.z - obj.position.z).toFixed(3));
      }
    }
  }

  return objects;
}

function deoverlapProps(objects: SceneObject[], rooms: NormalizedRoom[] = []): SceneObject[] {
  const placed: Array<{ x: number; z: number; r: number }> = [];
  for (const object of objects) {
    if (['floor', 'floor_module', 'ceiling', 'ceiling_module', 'wall', 'wall_module', 'door', 'door_module', 'window', 'window_module'].includes(object.kind)) {
      continue;
    }
    if (
      object.variant === 'rug' ||
      object.variant === 'road_marking' ||
      object.variant === 'ceiling_light' ||
      (object.kind === 'light' && object.variant === 'candle' && object.position.y > 0)
    ) {
      continue;
    }

    const room = rooms.length ? findContainingRoom(object.position.x, object.position.z, rooms) : null;
    const minBoundX = room ? room.x - room.width / 2 + 0.55 : -WORLD_LIMIT + 1;
    const maxBoundX = room ? room.x + room.width / 2 - 0.55 : WORLD_LIMIT - 1;
    const minBoundZ = room ? room.z - room.depth / 2 + 0.55 : -WORLD_LIMIT + 1;
    const maxBoundZ = room ? room.z + room.depth / 2 - 0.55 : WORLD_LIMIT - 1;

    const r = propRadius(object);
    const overlaps = (x: number, z: number) => placed.some((other) => {
      const minDist = r + other.r;
      const dx = x - other.x;
      const dz = z - other.z;
      return dx * dx + dz * dz < minDist * minDist;
    });

    if (overlaps(object.position.x, object.position.z)) {
      let resolved = false;
      for (const dist of [0.95, 1.75, 2.6, 3.5]) {
        for (let step = 0; step < 12; step += 1) {
          const angle = (step / 12) * Math.PI * 2;
          const nx = clamp(object.position.x + Math.cos(angle) * dist, minBoundX, maxBoundX);
          const nz = clamp(object.position.z + Math.sin(angle) * dist, minBoundZ, maxBoundZ);
          if (!overlaps(nx, nz)) {
            object.position.x = Number(nx.toFixed(2));
            object.position.z = Number(nz.toFixed(2));
            resolved = true;
            break;
          }
        }
        if (resolved) break;
      }
    }
    placed.push({ x: object.position.x, z: object.position.z, r });
  }
  return objects;
}

function finishScene(objects: SceneObject[], environment: SceneEnvironment, rooms: NormalizedRoom[] = []): BuiltMapScene {
  const organized = organizeInteriorLayout(objects, rooms);
  const safeObjects = deoverlapProps(groundObjects(organized), rooms).filter((object) => !blocksSpawn(object)).slice(0, MAX_SCENE_OBJECTS);
  if (!safeObjects.length) {
    throw new Error('A IA não retornou salas ou objetos válidos para construir um mapa jogável.');
  }
  return { objects: safeObjects, environment };
}

export function buildGeneratedScene(
  response: string,
  knownAssetIds: ReadonlySet<string>,
  createId: () => string,
): BuiltMapScene {
  const parsed = extractJson(response);
  if (parsed.rooms !== undefined && !Array.isArray(parsed.rooms)) {
    throw new Error('O campo "rooms" da IA deve ser uma lista de salas retangulares.');
  }
  if (parsed.objects !== undefined && !Array.isArray(parsed.objects)) {
    throw new Error('O campo "objects" da IA deve ser uma lista de objetos 3D.');
  }
  if (!Array.isArray(parsed.rooms) && !Array.isArray(parsed.objects)) {
    throw new Error('A IA não retornou "rooms" nem "objects"; não há geometria para construir o mapa.');
  }

  const objects: SceneObject[] = [];
  const normalizedRooms: NormalizedRoom[] = [];
  if (Array.isArray(parsed.rooms)) {
    parsed.rooms.slice(0, MAX_ROOMS).forEach((raw) => {
      const room = normalizeRoom(raw);
      if (room) normalizedRooms.push(room);
    });
  }
  const resolvedRooms = resolveRoomLayout(normalizedRooms);
  resolvedRooms.forEach((room, idx) => {
    objects.push(...buildRoom(room, createId, resolvedRooms, idx));
  });

  if (Array.isArray(parsed.objects)) {
    const random = seededRandom(hashSeed(response.slice(0, 2000)));
    parsed.objects.slice(0, MAX_SCENE_OBJECTS).flatMap((raw) => expandGroup(raw, random)).forEach((raw) => {
      if (objects.length >= MAX_SCENE_OBJECTS * 1.5) return;
      const object = normalizeObject(raw, createId, knownAssetIds);
      if (object) objects.push(object);
    });
  }

  // Garante que cada sala fechada tenha ao menos 1 ponto de luz interna para nunca ficar escura
  for (const room of resolvedRooms) {
    const hasLightInRoom = objects.some(
      (obj) =>
        obj.kind === 'light' &&
        Math.abs(obj.position.x - room.x) <= room.width / 2 &&
        Math.abs(obj.position.z - room.z) <= room.depth / 2,
    );
    if (!hasLightInRoom && objects.length < MAX_SCENE_OBJECTS) {
      const modernRoom = room.floorMaterial === 'tile' || room.floorMaterial === 'metal' || room.wallMaterial === 'metal';
      objects.push({
        id: createId(),
        kind: 'light',
        variant: 'ceiling_light',
        material: 'metal',
        color: modernRoom ? '#c4e4ff' : '#ffc987',
        position: {
          x: Number(room.x.toFixed(2)),
          y: 0,
          z: Number(room.z.toFixed(2)),
        },
        rotationY: 0,
        scale: { x: 1, y: 1, z: 1 },
      });
    }
  }

  return finishScene(objects, normalizeEnvironment(parsed.environment), resolvedRooms);
}

function hashSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let result = value;
    result = Math.imul(result ^ result >>> 15, result | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * Permite que a IA descreva muitas peças com poucos tokens:
 * - "count" + "area" {x,z,width,depth}: espalha cópias sem sobreposição (florestas, túmulos, casas);
 * - "count" + "step" {x,z}: fileira a partir de position (bancos de igreja, colunas, barracas);
 * - "count" + "radius": círculo ao redor de position (cadeiras na mesa, pedras de ritual).
 */
function expandGroup(raw: unknown, random: () => number): unknown[] {
  if (!isRecord(raw)) return [raw];
  const count = Math.round(numberOr(raw.count ?? raw.quantity, 1, 1, MAX_GROUP_COUNT));
  if (count <= 1) return [raw];

  const { count: _count, quantity: _quantity, area: rawArea, step: rawStep, radius: rawRadius, ...base } = raw;
  const position = isRecord(base.position) ? base.position : {};
  const startX = numberOr(position.x, 0, -WORLD_LIMIT, WORLD_LIMIT);
  const startZ = numberOr(position.z, 0, -WORLD_LIMIT, WORLD_LIMIT);
  const baseRotation = numberOr(base.rotationY, 0, -Math.PI * 4, Math.PI * 4);
  const natural = base.kind === 'vegetation' || base.variant === 'debris' || base.variant === 'rock';
  const copy = (x: number, z: number, rotationY: number, scaleJitter = 1) => ({
    ...base,
    position: { ...position, x, z },
    rotationY,
    ...(scaleJitter !== 1 ? {
      scale: {
        x: (isRecord(base.scale) ? numberOr(base.scale.x, 1, 0.5, 3) : 1) * scaleJitter,
        y: (isRecord(base.scale) ? numberOr(base.scale.y, 1, 0.5, 3) : 1) * scaleJitter,
        z: (isRecord(base.scale) ? numberOr(base.scale.z, 1, 0.5, 3) : 1) * scaleJitter,
      },
    } : {}),
  });

  if (isRecord(rawArea)) {
    const centerX = numberOr(rawArea.x, startX, -WORLD_LIMIT, WORLD_LIMIT);
    const centerZ = numberOr(rawArea.z, startZ, -WORLD_LIMIT, WORLD_LIMIT);
    const width = numberOr(rawArea.width, 10, 1, WORLD_LIMIT * 2);
    const depth = numberOr(rawArea.depth, 10, 1, WORLD_LIMIT * 2);
    const spacing = Math.max(0.9, Math.min(4, Math.sqrt((width * depth) / count) * 0.7));
    const placed: Array<[number, number]> = [];
    for (let attempt = 0; attempt < count * 25 && placed.length < count; attempt += 1) {
      const x = clamp(centerX + (random() - 0.5) * width, -WORLD_LIMIT, WORLD_LIMIT);
      const z = clamp(centerZ + (random() - 0.5) * depth, -WORLD_LIMIT, WORLD_LIMIT);
      if (placed.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 >= spacing * spacing)) placed.push([x, z]);
    }
    return placed.map(([x, z]) => copy(
      x, z,
      natural || base.randomRotation === true ? random() * Math.PI * 2 : baseRotation,
      natural ? 0.8 + random() * 0.45 : 1,
    ));
  }

  if (isRecord(rawStep)) {
    const stepX = numberOr(rawStep.x, 0, -12, 12);
    const stepZ = numberOr(rawStep.z, 0, -12, 12);
    return Array.from({ length: count }, (_, index) => copy(
      clamp(startX + stepX * index, -WORLD_LIMIT, WORLD_LIMIT),
      clamp(startZ + stepZ * index, -WORLD_LIMIT, WORLD_LIMIT),
      baseRotation,
    ));
  }

  const radius = numberOr(rawRadius, 2, 0.5, WORLD_LIMIT);
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    // Cada peça olha para o centro do círculo.
    return copy(
      clamp(startX + Math.sin(angle) * radius, -WORLD_LIMIT, WORLD_LIMIT),
      clamp(startZ + Math.cos(angle) * radius, -WORLD_LIMIT, WORLD_LIMIT),
      angle + Math.PI,
    );
  });
}

type FallbackOptions = {
  y?: number;
  rotationY?: number;
  material?: string;
  color?: string;
  dimensions?: { x: number; y: number; z: number };
  scale?: { x: number; y: number; z: number };
  assetName?: string;
};

type FallbackTheme = 'interior' | 'forest' | 'ruin' | 'dungeon' | 'laboratory';

function fallbackTheme(description: string): FallbackTheme {
  if (/laborat|lab\b|cientif|pesquisa|bunker|clinica|hospital|necrot|experimento/.test(description)) return 'laboratory';
  if (/floresta|forest|bosque|selva|jungle|acampamento|camp\b/.test(description)) return 'forest';
  if (/ruina|ruin|abandonad|templo antigo|ancient/.test(description)) return 'ruin';
  if (/masmorra|dungeon|cripta|catacumba|caverna|cave|prisao|calabouco/.test(description)) return 'dungeon';
  return 'interior';
}

function fallbackEnvironment(theme: FallbackTheme, description: string): SceneEnvironment {
  const night = /noite|noturn|night|lua cheia|escur/.test(description);
  const weather = /chuva|rain|tempestade|storm/.test(description) ? 'rain'
    : /neve|snow/.test(description) ? 'snow'
      : /nevoa|neblina|fog/.test(description) ? 'fog' : 'clear';
  const timeOfDay = night ? 'night' : /por do sol|entardecer|sunset|dusk/.test(description) ? 'dusk' : 'day';
  if (theme === 'forest') {
    return {
      backgroundColor: night ? '#101b24' : '#91b8c2',
      fogColor: night ? '#17242a' : '#a6bdb2',
      ambientColor: night ? '#73829d' : '#d4e4d1',
      timeOfDay,
      weather,
    };
  }
  if (theme === 'ruin') {
    return {
      backgroundColor: night ? '#171923' : '#9c9b91',
      fogColor: night ? '#20222b' : '#aaa89c',
      ambientColor: night ? '#777c99' : '#d4cbb9',
      timeOfDay,
      weather,
    };
  }
  return {
    backgroundColor: theme === 'dungeon' ? '#0b0d12' : '#12151d',
    fogColor: theme === 'dungeon' ? '#10131a' : '#161a24',
    ambientColor: theme === 'dungeon' ? '#7d8494' : '#9eb0c4',
    timeOfDay: night || theme === 'dungeon' ? 'night' : 'dusk',
    weather,
  };
}

function createUuid(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function buildProceduralFallback(description: string): BuiltMapScene {
  const normalizedDescription = description.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const theme = fallbackTheme(normalizedDescription);
  const seed = hashSeed(normalizedDescription || `mapa-${theme}`);
  const random = seededRandom(seed);
  // Cada mapa salvo precisa de UUIDs únicos para map_objects.id (chave primária uuid).
  const nextId = () => createUuid();
  const objects: SceneObject[] = [];
  const add = (kind: SceneObjectKind, variant: string, x: number, z: number, options: FallbackOptions = {}) => {
    objects.push({
      id: nextId(),
      kind,
      variant,
      ...(options.assetName ? { assetName: options.assetName } : {}),
      ...(options.material ? { material: options.material } : {}),
      ...(options.color ? { color: options.color } : {}),
      ...(options.dimensions ? { dimensions: options.dimensions } : {}),
      position: { x, y: options.y ?? 0, z },
      rotationY: options.rotationY ?? 0,
      scale: options.scale ?? { x: 1, y: 1, z: 1 },
    });
  };

  if (theme === 'forest') {
    add('floor', 'terrain', 0, 0, { material: 'grass', color: '#425c38', dimensions: { x: 20, y: 0.12, z: 20 } });
    for (let index = -2; index <= 2; index += 1) {
      const coordinate = index * 3.8;
      const jitter = () => (random() - 0.5) * 0.7;
      add('vegetation', index % 3 === 0 ? 'dead_tree' : 'tree', coordinate + jitter(), -9 + jitter(), { material: 'wood', scale: { x: 0.9, y: 0.9 + random() * 0.25, z: 0.9 } });
      add('vegetation', 'tree', coordinate + jitter(), 9 + jitter(), { material: 'wood', scale: { x: 0.9, y: 0.9 + random() * 0.25, z: 0.9 } });
      if (index !== 0) {
        add('vegetation', 'tree', -9 + jitter(), coordinate + jitter(), { material: 'wood' });
        add('vegetation', 'tree', 9 + jitter(), coordinate + jitter(), { material: 'wood' });
      }
    }
    add('light', 'campfire', 0, -0.8, { material: 'stone', color: '#ffad55' });
    add('furniture', 'tent', -4.2, -3.5, { material: 'fabric', color: '#80664a', rotationY: 0.35 });
    add('furniture', 'tent', 4.1, -4.1, { material: 'fabric', color: '#5f6d55', rotationY: -0.5 });
    add('furniture', 'bench', -2.1, 0.2, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'bench', 2.2, -0.1, { material: 'wood', rotationY: -Math.PI / 2 });
    add('furniture', 'crate', 4.5, -1.8, { material: 'wood' });
    add('furniture', 'sign', -3.8, 4.8, { material: 'wood', rotationY: 0.2 });
    add('furniture', 'fence', -4.5, 7.3, { material: 'wood' });
    add('furniture', 'fence', 4.5, 7.3, { material: 'wood' });
    [[-5, 2], [5.7, 2.8], [-6.2, -5.8], [6.4, -6]].forEach(([x, z], index) => {
      add('vegetation', index % 2 ? 'rock' : 'bush', x, z, { material: index % 2 ? 'stone' : 'leaves', color: index % 2 ? '#666860' : '#355037' });
    });
    [[-2.8, 3.8], [3.5, 3.4], [-5.5, 0], [5.6, -0.2], [1.8, -5.8]].forEach(([x, z], index) => {
      add('vegetation', index % 2 ? 'mushroom' : 'flower', x, z, { material: 'leaves', color: index % 2 ? '#b78b63' : '#b56575', scale: { x: 0.8, y: 0.8, z: 0.8 } });
    });
  } else if (theme === 'laboratory') {
    const room = normalizeRoom({
      x: 0,
      z: 0,
      width: 20,
      depth: 18,
      height: 3.4,
      floorMaterial: 'tile',
      wallMaterial: 'plaster',
      floorColor: '#374046',
      wallColor: '#6b757a',
      openings: [
        { side: 'south', width: 1.6, type: 'door' },
        { side: 'north', offset: -4, width: 2.2, type: 'window' },
        { side: 'north', offset: 4, width: 2.2, type: 'window' },
      ],
    });
    if (room) objects.push(...buildRoom(room, nextId));
    [[-4.2, -3.5], [4.2, -3.5]].forEach(([x, z]) => add('furniture', 'lab_tank', x, z, { material: 'glass', color: '#45d4b0' }));
    add('furniture', 'workbench', 0, -4.5, { material: 'metal', color: '#495259' });
    add('furniture', 'computer', -6.8, 1.5, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'control_panel', 0, -8.3, { material: 'metal' });
    add('furniture', 'stretcher', 5.2, 2.2, { material: 'metal', rotationY: -0.2 });
    add('furniture', 'server_rack', -8.2, -6.5, { material: 'metal' });
    add('furniture', 'server_rack', -6.8, -6.5, { material: 'metal' });
    add('furniture', 'locker', 8.2, -6.2, { material: 'metal', rotationY: -Math.PI / 2 });
    add('furniture', 'filing_cabinet', 8.2, -4.2, { material: 'metal', rotationY: -Math.PI / 2 });
    add('furniture', 'sink', 8.2, 0.2, { material: 'metal', rotationY: -Math.PI / 2 });
    add('furniture', 'stool', -1.1, -3.3, { material: 'metal' });
    add('furniture', 'stool', 1.1, -3.3, { material: 'metal' });
    [[-6, -2], [6, -2], [-5, 5], [5, 5]].forEach(([x, z]) => add('light', 'lamp', x, z, { material: 'metal', color: '#b8e2ff' }));
  } else {
    const dungeon = theme === 'dungeon';
    const ruin = theme === 'ruin';
    const room = normalizeRoom({
      x: 0,
      z: 0,
      width: dungeon ? 16 : ruin ? 18 : 14,
      depth: dungeon ? 16 : ruin ? 18 : 14,
      height: dungeon ? 3.5 : ruin ? 2.7 : 3,
      floorMaterial: dungeon || ruin ? 'stone' : 'wood',
      wallMaterial: dungeon ? 'brick' : 'stone',
      floorColor: dungeon ? '#484a48' : ruin ? '#77766c' : '#74583e',
      wallColor: dungeon ? '#4d4b49' : ruin ? '#747269' : '#8a7964',
      openings: ruin
        ? [{ side: 'north', width: 4 }, { side: 'south', width: 4 }, { side: 'east', width: 3 }, { side: 'west', width: 3 }]
        : [{ side: 'south', width: 1.6, type: dungeon ? 'opening' : 'door' }],
    });
    if (room) objects.push(...buildRoom(room, nextId));

    if (dungeon) {
      [[-4, -3], [4, -3], [-4, 3.8], [4, 3.8]].forEach(([x, z]) => add('furniture', 'pillar', x, z, { material: 'stone', color: '#64635e' }));
      add('furniture', 'altar', 0, -5.3, { material: 'marble', color: '#77736c' });
      add('furniture', 'statue', -5.8, -5.5, { material: 'stone' });
      add('furniture', 'chest', 5.5, -5.2, { material: 'wood', rotationY: -0.25 });
      add('furniture', 'cauldron', 5.5, 0.2, { material: 'metal', color: '#343b3c' });
      add('furniture', 'gravestone', -5.8, 0.2, { material: 'stone' });
      add('furniture', 'debris', -1.8, -2.8, { material: 'stone' });
      add('furniture', 'debris', 2.2, 1.1, { material: 'stone' });
      [[-6.4, -1.8], [6.4, -1.8], [-2.5, -6.3], [2.5, -6.3]].forEach(([x, z]) => add('light', 'torch', x, z, { material: 'wood', color: '#ff9d4d' }));
    } else if (ruin) {
      [[-5, -4], [5, -4], [-5, 4], [5, 4]].forEach(([x, z], index) => add('furniture', index === 2 ? 'ruin' : 'pillar', x, z, { material: 'stone', color: '#77756b', scale: index === 1 ? { x: 1, y: 0.65, z: 1 } : { x: 1, y: 1, z: 1 } }));
      add('furniture', 'fountain', 0, -1.7, { material: 'stone', color: '#7a7a71' });
      add('furniture', 'ruin', -6.5, 0, { material: 'brick' });
      add('furniture', 'gravestone', 6.3, 1.2, { material: 'stone', rotationY: -0.2 });
      add('furniture', 'debris', -2.5, -4.8, { material: 'stone' });
      add('furniture', 'debris', 3.5, 2.1, { material: 'brick' });
      add('vegetation', 'dead_tree', -6.8, 6.1, { material: 'wood' });
      add('vegetation', 'bush', 6.5, -6.1, { material: 'leaves', color: '#46513b' });
      add('vegetation', 'flower', -3.5, 3.7, { material: 'leaves', color: '#9b795e' });
      add('light', 'lamp', 2.7, -5.8, { material: 'metal', color: '#ffc177' });
    } else {
      add('furniture', 'rug', 0, 1.3, { material: 'fabric', color: '#6d3438', dimensions: { x: 3.4, y: 0.04, z: 2.8 } });
      add('furniture', 'table', 0, -1.3, { material: 'wood', color: '#69492f' });
      add('furniture', 'chair', -1.55, -1.3, { material: 'wood', rotationY: Math.PI / 2 });
      add('furniture', 'chair', 1.55, -1.3, { material: 'wood', rotationY: -Math.PI / 2 });
      add('furniture', 'chair', 0, -2.65, { material: 'wood' });
      add('furniture', 'sofa', -4.5, 2.7, { material: 'fabric', color: '#66505a', rotationY: Math.PI / 2 });
      add('furniture', 'cabinet', 5.3, -4.8, { material: 'wood' });
      add('furniture', 'bookshelf', -5.5, -4.7, { material: 'wood' });
      add('furniture', 'barrel', 5.4, 4.8, { material: 'wood' });
      add('furniture', 'crate', 4.2, 5.2, { material: 'wood', rotationY: 0.2 });
      [[-4.8, -1], [4.8, -1], [-3, 5.2], [3, 5.2]].forEach(([x, z]) => add('light', 'lamp', x, z, { material: 'metal', color: '#ffbd72' }));
      if (/biblioteca|library|estudo|study/.test(normalizedDescription)) {
        add('furniture', 'shelf', 0, -5.8, { material: 'wood' });
        add('furniture', 'desk', 3.7, -3.5, { material: 'wood' });
      }
      if (/ferraria|forge|forja|oficina|blacksmith/.test(normalizedDescription)) {
        add('furniture', 'anvil', -3.8, -3.5, { material: 'metal' });
        add('furniture', 'cauldron', -4.8, -2, { material: 'metal' });
      }
      if (/mercado|market|bazar|feira/.test(normalizedDescription)) {
        add('furniture', 'market_stall', 3.8, 1.8, { material: 'wood', color: '#865443' });
      }
    }
  }

  return finishScene(objects, fallbackEnvironment(theme, normalizedDescription));
}
