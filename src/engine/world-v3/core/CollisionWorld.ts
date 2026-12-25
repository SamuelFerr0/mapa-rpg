import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import {
  ENTRANCE_RAMP_HALF_WIDTH,
  ENTRANCE_RAMP_LENGTH,
  EXTERIOR_WALL,
  floorGeometry,
  floorTopY,
  getBuildingGeometry,
} from '../architecture/BuildingGeometry';

/**
 * Colisão e altura do jogador. Usa a MESMA geometria que o renderer desenha
 * (BuildingGeometry): não há mais parede invisível nem parede sem física.
 */

export interface TerrainLike {
  heightAt(x: number, z: number): number;
}

export interface FloorHint {
  buildingId: string | null;
  floor: number;
}

export interface SurfaceResult {
  y: number;
  floor: number;
  buildingId: string | null;
}

export const PLAYER_RADIUS = 0.35;

export function worldToLocal(b: BuildingDefinition, x: number, z: number): { lx: number; lz: number } {
  const dx = x - b.position.x;
  const dz = z - b.position.z;
  const c = Math.cos(b.rotationY);
  const s = Math.sin(b.rotationY);
  return { lx: dx * c - dz * s, lz: dx * s + dz * c };
}

export function localToWorld(b: BuildingDefinition, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(b.rotationY);
  const s = Math.sin(b.rotationY);
  return { x: b.position.x + lx * c + lz * s, z: b.position.z - lx * s + lz * c };
}

function nearby(b: BuildingDefinition, x: number, z: number, extra = 3): boolean {
  const r = Math.hypot(b.footprint.width, b.footprint.depth) / 2 + extra + (b.annex ? b.annex.width : 0);
  return Math.hypot(x - b.position.x, z - b.position.z) <= r;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Posição da porta de entrada no mundo, o ponto de fora, o de dentro e a normal. */
export function getBuildingDoor(b: BuildingDefinition): {
  door: { x: number; z: number };
  outside: { x: number; z: number };
  inside: { x: number; z: number };
  nx: number;
  nz: number;
} {
  const g = getBuildingGeometry(b);
  const hd = b.footprint.depth / 2;
  const door = localToWorld(b, g.entrance.x, hd);
  const outside = localToWorld(b, g.entrance.x, hd + ENTRANCE_RAMP_LENGTH + 0.6);
  const inside = localToWorld(b, g.entrance.x, hd - 1.3);
  const nx = Math.sin(b.rotationY);
  const nz = Math.cos(b.rotationY);
  return { door, outside, inside, nx, nz };
}

export function surfaceAt(
  buildings: BuildingDefinition[],
  terrain: TerrainLike,
  x: number,
  z: number,
  hint?: FloorHint | null,
): SurfaceResult {
  for (const b of buildings) {
    if (!nearby(b, x, z)) continue;
    const g = getBuildingGeometry(b);
    const { lx, lz } = worldToLocal(b, x, z);
    const hw = g.width / 2;
    const hd = g.depth / 2;
    const hintMatches = Boolean(hint && hint.buildingId === b.id);

    // 1) escadas
    for (const s of g.stairs) {
      if (Math.abs(lx - s.cx) > s.width / 2 || lz < s.cz - s.depth / 2 || lz > s.cz + s.depth / 2) continue;
      const eligible = hintMatches ? hint!.floor === s.fromFloor || hint!.floor === s.toFloor : s.fromFloor === 0;
      if (!eligible) continue;
      const t = clamp((lz - (s.cz - s.depth / 2)) / s.depth, 0, 1);
      let floor = hintMatches ? hint!.floor : s.fromFloor;
      if (t < 0.15) floor = s.fromFloor;
      else if (t > 0.85) floor = s.toFloor;
      return { y: b.position.y + floorTopY(g, s.fromFloor) + t * s.rise, floor, buildingId: b.id };
    }

    // 2) rampa/degraus da porta de entrada (parte de fora)
    const wallOuter = hd + EXTERIOR_WALL / 2;
    if (Math.abs(lx - g.entrance.x) <= ENTRANCE_RAMP_HALF_WIDTH && lz > hd && lz < wallOuter + ENTRANCE_RAMP_LENGTH) {
      const top = b.position.y + floorTopY(g, 0);
      const ground = terrain.heightAt(x, z);
      const s = clamp(1 - (lz - wallOuter) / ENTRANCE_RAMP_LENGTH, 0, 1);
      return { y: ground + (top - ground) * s, floor: 0, buildingId: null };
    }

    // 3) dentro da pegada
    if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) {
      let floor = hintMatches ? hint!.floor : 0;
      if (!floorGeometry(g, floor)) floor = 0;
      return { y: b.position.y + floorTopY(g, floor), floor, buildingId: b.id };
    }
  }
  return { y: terrain.heightAt(x, z), floor: 0, buildingId: null };
}

/** Deduz em que prédio e andar o jogador está a partir da altura (posição salva sem dica). */
export function inferHint(buildings: BuildingDefinition[], pos: { x: number; y: number; z: number }): FloorHint {
  for (const b of buildings) {
    if (!nearby(b, pos.x, pos.z, 1)) continue;
    const g = getBuildingGeometry(b);
    const { lx, lz } = worldToLocal(b, pos.x, pos.z);
    if (Math.abs(lx) > g.width / 2 || Math.abs(lz) > g.depth / 2) continue;
    let best = 0;
    let bestD = Infinity;
    for (const f of g.floors) {
      const d = Math.abs(b.position.y + floorTopY(g, f.floorIndex) - pos.y);
      if (d < bestD) {
        bestD = d;
        best = f.floorIndex;
      }
    }
    return { buildingId: b.id, floor: best };
  }
  return { buildingId: null, floor: 0 };
}

function pushOut(
  x: number,
  z: number,
  buildings: BuildingDefinition[],
  hint: FloorHint | null,
  radius: number,
): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const b of buildings) {
      if (!nearby(b, px, pz, 2)) continue;
      const g = getBuildingGeometry(b);
      const floorIdx = hint && hint.buildingId === b.id ? hint.floor : 0;
      const fg = floorGeometry(g, floorIdx);
      if (!fg) continue;
      const loc = worldToLocal(b, px, pz);
      let lx = loc.lx;
      let lz = loc.lz;
      let touched = false;
      for (const p of fg.pieces) {
        if (!p.blocks) continue;
        const hx = p.sx / 2;
        const hz = p.sz / 2;
        const nxp = clamp(lx, p.cx - hx, p.cx + hx);
        const nzp = clamp(lz, p.cz - hz, p.cz + hz);
        const ddx = lx - nxp;
        const ddz = lz - nzp;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          lx += (ddx / d) * push;
          lz += (ddz / d) * push;
        } else {
          const penX = hx - Math.abs(lx - p.cx);
          const penZ = hz - Math.abs(lz - p.cz);
          if (penX < penZ) lx += (lx >= p.cx ? 1 : -1) * (penX + radius);
          else lz += (lz >= p.cz ? 1 : -1) * (penZ + radius);
        }
        touched = true;
      }
      if (touched) {
        const w = localToWorld(b, lx, lz);
        px = w.x;
        pz = w.z;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { x: px, z: pz };
}

/** Move um círculo em passos curtos (sem atravessar paredes), deslizando ao longo delas. */
export function resolveCircleMove(
  from: { x: number; z: number },
  to: { x: number; z: number },
  buildings: BuildingDefinition[],
  hint: FloorHint | null,
  radius = PLAYER_RADIUS,
): { x: number; z: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.18));
  let x = from.x;
  let z = from.z;
  // se já nasce encostado/dentro de uma parede, empurra para fora primeiro
  ({ x, z } = pushOut(x, z, buildings, hint, radius));
  for (let i = 1; i <= steps; i++) {
    x += dx / steps;
    z += dz / steps;
    ({ x, z } = pushOut(x, z, buildings, hint, radius));
  }
  return { x, z };
}

/** Há uma parede sólida do térreo neste ponto? (usado por testes e checagens simples) */
export function isBlockedAtGround(x: number, z: number, buildings: BuildingDefinition[], radius = PLAYER_RADIUS): boolean {
  for (const b of buildings) {
    if (!nearby(b, x, z, 2)) continue;
    const g = getBuildingGeometry(b);
    const fg = floorGeometry(g, 0);
    if (!fg) continue;
    const { lx, lz } = worldToLocal(b, x, z);
    for (const p of fg.pieces) {
      if (!p.blocks) continue;
      const nxp = clamp(lx, p.cx - p.sx / 2, p.cx + p.sx / 2);
      const nzp = clamp(lz, p.cz - p.sz / 2, p.cz + p.sz / 2);
      if ((lx - nxp) ** 2 + (lz - nzp) ** 2 < radius * radius) return true;
    }
  }
  return false;
}
