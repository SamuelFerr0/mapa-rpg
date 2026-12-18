import type { SceneObject } from '@/types';
import { WORLD_LIMIT } from './scene-builder';

export interface AABB3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface SpatialValidationReport {
  repairedCount: number;
  removedCount: number;
  outOfBoundsCount: number;
  overlapCount: number;
  blockedDoorsCount: number;
  warnings: string[];
}

export interface SpatialValidationResult {
  objects: SceneObject[];
  report: SpatialValidationReport;
}

const DEFAULT_DIMENSIONS: Record<string, { x: number; y: number; z: number }> = {
  wall: { x: 4, y: 3, z: 0.35 },
  door: { x: 1.4, y: 2.3, z: 0.25 },
  window: { x: 1.6, y: 1.4, z: 0.22 },
  floor: { x: 6, y: 0.12, z: 6 },
  ceiling: { x: 6, y: 0.12, z: 6 },
  table: { x: 1.8, y: 0.82, z: 1.0 },
  chair: { x: 0.55, y: 0.92, z: 0.55 },
  bed: { x: 1.6, y: 1.0, z: 2.2 },
  bookshelf: { x: 1.3, y: 2.05, z: 0.45 },
  chest: { x: 0.9, y: 0.78, z: 0.6 },
  barrel: { x: 0.72, y: 0.95, z: 0.72 },
  crate: { x: 0.85, y: 0.78, z: 0.85 },
  counter: { x: 2.6, y: 1.1, z: 0.8 },
  altar: { x: 1.6, y: 1.05, z: 1.0 },
  tree: { x: 2.4, y: 4.5, z: 2.4 },
  dead_tree: { x: 1.6, y: 2.4, z: 1.6 },
  dead_tree_trunk: { x: 1.8, y: 1.2, z: 1.8 },
  rock: { x: 1.4, y: 0.95, z: 1.2 },
  rock_moss_set_01: { x: 1.4, y: 0.85, z: 1.2 },
  bush: { x: 1.1, y: 0.85, z: 1.1 },
  fern_02: { x: 0.8, y: 0.65, z: 0.8 },
  npc: { x: 0.75, y: 1.75, z: 0.75 },
  house: { x: 6.0, y: 4.5, z: 6.0 },
  building_modern: { x: 7.0, y: 8.0, z: 7.0 },
  market_stall: { x: 3.2, y: 2.6, z: 2.2 },
  well: { x: 1.8, y: 1.6, z: 1.8 },
  car: { x: 4.2, y: 1.5, z: 1.9 },
  police_car: { x: 4.4, y: 1.6, z: 2.0 },
  sofa: { x: 2.1, y: 0.9, z: 0.95 },
  fireplace: { x: 1.8, y: 1.6, z: 0.8 },
  workbench: { x: 1.8, y: 0.95, z: 0.85 },
  lab_tank: { x: 1.1, y: 2.2, z: 1.1 },
  anvil: { x: 0.9, y: 0.85, z: 0.6 },
};

const MAX_PROP_EXTENT_METERS = 6.5;
const DOOR_CLEARANCE_RADIUS = 1.35;

export function getObjectDimensions(obj: SceneObject): { x: number; y: number; z: number } {
  const key = obj.assetId || obj.variant || obj.kind;
  const base = DEFAULT_DIMENSIONS[key] || { x: 1.0, y: 1.0, z: 1.0 };
  const sx = Math.abs(obj.scale?.x ?? 1);
  const sy = Math.abs(obj.scale?.y ?? 1);
  const sz = Math.abs(obj.scale?.z ?? 1);
  return {
    x: base.x * sx,
    y: base.y * sy,
    z: base.z * sz,
  };
}

export function computeObjectAABB(obj: SceneObject): AABB3D {
  const dim = getObjectDimensions(obj);
  const halfX = dim.x / 2;
  const halfZ = dim.z / 2;
  const minY = obj.position.y;
  return {
    minX: obj.position.x - halfX,
    maxX: obj.position.x + halfX,
    minY,
    maxY: minY + dim.y,
    minZ: obj.position.z - halfZ,
    maxZ: obj.position.z + halfZ,
  };
}

export function aabbIntersects2D(a: AABB3D, b: AABB3D, padding = 0.05): boolean {
  return (
    a.minX + padding < b.maxX &&
    a.maxX - padding > b.minX &&
    a.minZ + padding < b.maxZ &&
    a.maxZ - padding > b.minZ
  );
}

function isStructuralOrGround(obj: SceneObject): boolean {
  return (
    obj.kind === 'floor' ||
    obj.kind === 'ceiling' ||
    obj.kind === 'floor_module' ||
    obj.kind === 'ceiling_module' ||
    obj.kind === 'wall' ||
    obj.kind === 'wall_module' ||
    obj.kind === 'door' ||
    obj.kind === 'door_module' ||
    obj.kind === 'window' ||
    obj.kind === 'window_module'
  );
}

function isHangingLight(obj: SceneObject): boolean {
  return obj.kind === 'light' || obj.variant === 'ceiling_light' || obj.assetId === 'Chandelier_02';
}

export function clampObjectScaleToRealWorld(obj: SceneObject): { object: SceneObject; clamped: boolean } {
  if (isStructuralOrGround(obj)) return { object: obj, clamped: false };
  const base = DEFAULT_DIMENSIONS[obj.assetId || obj.variant || obj.kind] || { x: 1, y: 1, z: 1 };
  const sx = Math.max(0.2, Math.abs(obj.scale?.x ?? 1));
  const sy = Math.max(0.2, Math.abs(obj.scale?.y ?? 1));
  const sz = Math.max(0.2, Math.abs(obj.scale?.z ?? 1));

  const maxDim = Math.max(base.x * sx, base.y * sy, base.z * sz);
  if (maxDim <= MAX_PROP_EXTENT_METERS) {
    return { object: obj, clamped: false };
  }

  const factor = MAX_PROP_EXTENT_METERS / maxDim;
  return {
    clamped: true,
    object: {
      ...obj,
      scale: {
        x: Number((sx * factor).toFixed(3)),
        y: Number((sy * factor).toFixed(3)),
        z: Number((sz * factor).toFixed(3)),
      },
    },
  };
}

export function validateAndRepairScene(
  inputObjects: SceneObject[],
  options: { worldLimit?: number } = {},
): SpatialValidationResult {
  const limit = options.worldLimit ?? WORLD_LIMIT;
  const warnings: string[] = [];
  let repairedCount = 0;
  let removedCount = 0;
  let outOfBoundsCount = 0;
  let overlapCount = 0;
  let blockedDoorsCount = 0;

  const normalized: SceneObject[] = inputObjects.map((raw) => {
    const { object: scaledObj, clamped } = clampObjectScaleToRealWorld(raw);
    if (clamped) {
      repairedCount += 1;
      warnings.push(`Escala excessiva ajustada em "${scaledObj.label || scaledObj.id}".`);
    }

    let x = scaledObj.position.x;
    let y = scaledObj.position.y;
    let z = scaledObj.position.z;

    if (Math.abs(x) > limit || Math.abs(z) > limit) {
      outOfBoundsCount += 1;
      repairedCount += 1;
      x = Math.max(-limit + 0.5, Math.min(limit - 0.5, x));
      z = Math.max(-limit + 0.5, Math.min(limit - 0.5, z));
    }

    if (!isStructuralOrGround(scaledObj) && !isHangingLight(scaledObj)) {
      if (y < 0 || y > 0.25) {
        repairedCount += 1;
        y = 0;
      }
    }

    return {
      ...scaledObj,
      position: { x, y, z },
    };
  });

  const doors = normalized.filter((o) => o.kind === 'door' || o.kind === 'door_module');
  const placedSolids: AABB3D[] = [];
  const finalObjects: SceneObject[] = [];

  for (const obj of normalized) {
    if (isStructuralOrGround(obj) || isHangingLight(obj) || obj.variant === 'rug') {
      finalObjects.push(obj);
      continue;
    }

    // Verifica obstrução de portas
    const nearDoor = doors.some((door) => {
      const dx = obj.position.x - door.position.x;
      const dz = obj.position.z - door.position.z;
      return Math.hypot(dx, dz) < DOOR_CLEARANCE_RADIUS;
    });

    if (nearDoor) {
      blockedDoorsCount += 1;
      // Tenta deslocar lateralmente para desobstruir a passagem
      const nudged: SceneObject = {
        ...obj,
        position: {
          ...obj.position,
          x: Math.max(-limit + 0.5, Math.min(limit - 0.5, obj.position.x + 1.6)),
        },
      };
      const stillNearDoor = doors.some((door) => Math.hypot(nudged.position.x - door.position.x, nudged.position.z - door.position.z) < DOOR_CLEARANCE_RADIUS);
      if (stillNearDoor) {
        removedCount += 1;
        warnings.push(`Objeto "${obj.label || obj.id}" removido por bloquear passagem de porta.`);
        continue;
      }
      repairedCount += 1;
      finalObjects.push(nudged);
      placedSolids.push(computeObjectAABB(nudged));
      continue;
    }

    const box = computeObjectAABB(obj);
    const hasOverlap = placedSolids.some((existing) => aabbIntersects2D(box, existing, 0.08));
    if (hasOverlap) {
      overlapCount += 1;
      // Tenta reposicionar em espiral curta
      let resolved: SceneObject | null = null;
      const offsets = [
        [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1.6, 1.6], [-1.6, -1.6],
      ];
      for (const [ox, oz] of offsets) {
        const candidate: SceneObject = {
          ...obj,
          position: {
            ...obj.position,
            x: Math.max(-limit + 0.5, Math.min(limit - 0.5, obj.position.x + ox)),
            z: Math.max(-limit + 0.5, Math.min(limit - 0.5, obj.position.z + oz)),
          },
        };
        const candBox = computeObjectAABB(candidate);
        if (!placedSolids.some((existing) => aabbIntersects2D(candBox, existing, 0.08))) {
          resolved = candidate;
          placedSolids.push(candBox);
          break;
        }
      }
      if (resolved) {
        repairedCount += 1;
        finalObjects.push(resolved);
      } else {
        removedCount += 1;
        warnings.push(`Objeto "${obj.label || obj.id}" removido por sobreposição sem espaço livre.`);
      }
      continue;
    }

    placedSolids.push(box);
    finalObjects.push(obj);
  }

  return {
    objects: finalObjects,
    report: {
      repairedCount,
      removedCount,
      outOfBoundsCount,
      overlapCount,
      blockedDoorsCount,
      warnings,
    },
  };
}
