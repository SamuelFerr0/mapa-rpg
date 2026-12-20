import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import type { TerrainField } from '../terrain/TerrainField';

export interface Vec3Point {
  x: number;
  y: number;
  z: number;
}

export function clampToLocationBounds(
  x: number,
  z: number,
  bounds: { width: number; depth: number },
  margin = 1.5,
): { x: number; z: number } {
  const halfW = Math.max(2, bounds.width * 0.5 - margin);
  const halfD = Math.max(2, bounds.depth * 0.5 - margin);
  return {
    x: Math.max(-halfW, Math.min(halfW, x)),
    z: Math.max(-halfD, Math.min(halfD, z)),
  };
}

/**
 * Checks if a 2D point (x, z) collides with any building's exterior wall segments,
 * leaving a doorway gap on the front (+Z) wall.
 */
export function isBlockedByBuildingWalls(
  x: number,
  z: number,
  buildings: BuildingDefinition[],
  playerRadius = 0.4,
): boolean {
  const wallThickness = 0.45 + playerRadius;
  const doorHalfWidth = 1.25;

  for (const b of buildings) {
    const dx = x - b.position.x;
    const dz = z - b.position.z;
    const cos = Math.cos(b.rotationY);
    const sin = Math.sin(b.rotationY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const hw = b.footprint.width * 0.5;
    const hd = b.footprint.depth * 0.5;

    if (Math.abs(lx) > hw + wallThickness || Math.abs(lz) > hd + wallThickness) {
      continue;
    }

    // Back wall (-hd)
    if (Math.abs(lz + hd) <= wallThickness && Math.abs(lx) <= hw + wallThickness) return true;
    // Left wall (-hw)
    if (Math.abs(lx + hw) <= wallThickness && Math.abs(lz) <= hd + wallThickness) return true;
    // Right wall (+hw)
    if (Math.abs(lx - hw) <= wallThickness && Math.abs(lz) <= hd + wallThickness) return true;
    // Front wall (+hd) with door gap at |lx| < doorHalfWidth
    if (Math.abs(lz - hd) <= wallThickness && Math.abs(lx) <= hw + wallThickness) {
      if (Math.abs(lx) >= doorHalfWidth) return true;
    }
  }
  return false;
}

export function resolvePlayerMove(
  from: Vec3Point,
  to: { x: number; z: number },
  location: LocationDefinition,
  terrain: TerrainField,
): Vec3Point {
  const clamped = clampToLocationBounds(to.x, to.z, location.bounds);
  let nextX = clamped.x;
  let nextZ = clamped.z;

  if (isBlockedByBuildingWalls(nextX, nextZ, location.buildings)) {
    if (!isBlockedByBuildingWalls(nextX, from.z, location.buildings)) {
      nextZ = from.z;
    } else if (!isBlockedByBuildingWalls(from.x, nextZ, location.buildings)) {
      nextX = from.x;
    } else {
      nextX = from.x;
      nextZ = from.z;
    }
  }

  const y = location.scope === 'interior' ? 0.05 : terrain.heightAt(nextX, nextZ);
  return { x: nextX, y, z: nextZ };
}
