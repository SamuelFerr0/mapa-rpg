import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import type { TerrainField } from '../terrain/TerrainField';
import {
  inferHint,
  isBlockedAtGround,
  resolveCircleMove,
  surfaceAt,
  type FloorHint,
} from './CollisionWorld';

export interface Vec3Point {
  x: number;
  y: number;
  z: number;
}

export interface PlayerPose extends Vec3Point {
  floor: number;
  buildingId: string | null;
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
 * Há parede sólida (do térreo) neste ponto? Usa a mesma geometria que o renderer desenha.
 */
export function isBlockedByBuildingWalls(
  x: number,
  z: number,
  buildings: BuildingDefinition[],
  playerRadius = 0.4,
): boolean {
  return isBlockedAtGround(x, z, buildings, playerRadius);
}

/**
 * Move o jogador do ponto `from` para `to` sem atravessar paredes (varredura em passos curtos,
 * com deslize) e devolve a altura certa da superfície (terreno, piso do andar, escada ou degrau).
 */
export function resolvePlayerMove(
  from: Vec3Point,
  to: { x: number; z: number },
  location: LocationDefinition,
  terrain: TerrainField,
  hint?: FloorHint | null,
): PlayerPose {
  const clamped = clampToLocationBounds(to.x, to.z, location.bounds);
  const h = hint ?? inferHint(location.buildings, from);
  const p = resolveCircleMove({ x: from.x, z: from.z }, clamped, location.buildings, h);
  const s = surfaceAt(location.buildings, terrain, p.x, p.z, h);
  return { x: p.x, y: s.y, z: p.z, floor: s.floor, buildingId: s.buildingId };
}

/** Altura e andar de um ponto (sem mover). */
export function poseAt(
  at: Vec3Point,
  location: LocationDefinition,
  terrain: TerrainField,
  hint?: FloorHint | null,
): PlayerPose {
  const h = hint ?? inferHint(location.buildings, at);
  const s = surfaceAt(location.buildings, terrain, at.x, at.z, h);
  return { x: at.x, y: s.y, z: at.z, floor: s.floor, buildingId: s.buildingId };
}
