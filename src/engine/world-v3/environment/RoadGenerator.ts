import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { RoadSegment, WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import type { StreetPolyline } from '../planning/SettlementPlanner';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import type { TerrainField } from '../terrain/TerrainField';
import { getBuildingDoor } from '../core/CollisionWorld';

function resamplePolyline(
  rawPoints: Array<{ x: number; y: number; z: number }>,
  terrain: TerrainField,
  stepMeters = 1.0,
): Array<{ x: number; y: number; z: number }> {
  if (rawPoints.length < 2) return rawPoints;
  const out: Array<{ x: number; y: number; z: number }> = [];

  for (let i = 0; i < rawPoints.length - 1; i++) {
    const a = rawPoints[i];
    const b = rawPoints[i + 1];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / stepMeters));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      out.push({ x, y: terrain.heightAt(x, z), z });
    }
  }
  const last = rawPoints[rawPoints.length - 1];
  out.push({ x: last.x, y: terrain.heightAt(last.x, last.z), z: last.z });
  return out;
}

function findNearestStreetPoint(
  px: number,
  pz: number,
  streets: StreetPolyline[],
  forwardX?: number,
  forwardZ?: number,
  minDot = 0.85,
): { x: number; y: number; z: number } | null {
  let bestDistSq = Infinity;
  let best: { x: number; y: number; z: number } | null = null;

  for (const st of streets) {
    for (let i = 0; i < st.points.length - 1; i++) {
      const a = st.points[i];
      const b = st.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(len / 1.0));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const cx = a.x + (b.x - a.x) * t;
        const cz = a.z + (b.z - a.z) * t;
        const dx = cx - px;
        const dz = cz - pz;
        const dSq = dx * dx + dz * dz;
        if (forwardX !== undefined && forwardZ !== undefined) {
          const d = Math.sqrt(dSq) || 1;
          const dot = (dx / d) * forwardX + (dz / d) * forwardZ;
          if (dot < minDot) continue;
        }
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = { x: cx, y: a.y + (b.y - a.y) * t, z: cz };
        }
      }
    }
  }
  return best;
}

export function generateRoads(
  _seed: string,
  biome: BiomeType,
  _boundsWidth: number,
  _boundsDepth: number,
  terrain: TerrainField,
  buildings: BuildingDefinition[],
  waterBodies: WaterBody[],
  streets: StreetPolyline[] = [],
  _lotStreetPoints?: Array<{ x: number; y: number; z: number }>,
  options: { isTown?: boolean } = {},
): RoadSegment[] {
  const profile = getBiomeProfile(biome);
  const roads: RoadSegment[] = [];
  const mainMat = options.isTown && biome !== 'snowy' ? 'cobblestone_floor_04' : profile.roadMaterial;

  // 1. Convert planned street polylines, resampled <= 1m on TerrainField
  for (const st of streets) {
    const resampled = resamplePolyline(st.points, terrain, 1.0);
    roads.push({
      id: st.id,
      kind: st.kind,
      width: st.width,
      points: resampled,
      material: st.kind === 'main_road' ? mainMat : profile.secondaryMaterial,
    });
  }

  // 2. Liga a porta de cada prédio (a porta REAL desenhada) ao ponto mais próximo da rua à frente
  if (streets.length > 0) {
    buildings.forEach((b, idx) => {
      const sin = Math.sin(b.rotationY);
      const cos = Math.cos(b.rotationY);
      const door = getBuildingDoor(b);
      const inFront = findNearestStreetPoint(door.outside.x, door.outside.z, streets, sin, cos);
      const near =
        inFront && Math.hypot(inFront.x - door.outside.x, inFront.z - door.outside.z) <= 16 ? inFront : null;
      // sem rua à frente: segue em linha reta para a frente (praça ou gramado)
      const ahead = {
        x: door.outside.x + sin * 3.0,
        y: terrain.heightAt(door.outside.x + sin * 3.0, door.outside.z + cos * 3.0),
        z: door.outside.z + cos * 3.0,
      };
      const nearest = near ?? ahead;
      {
        const pathPoints = resamplePolyline(
          [{ x: door.outside.x, y: terrain.heightAt(door.outside.x, door.outside.z), z: door.outside.z }, nearest],
          terrain,
          1.0,
        );
        roads.push({
          id: `road-door-${idx}`,
          kind: 'secondary_path',
          width: 2.2,
          points: pathPoints,
          material: profile.secondaryMaterial,
        });
      }
    });
  }

  // 3. Bridge if a water body crosses near center
  if (waterBodies.length > 0) {
    const w = waterBodies[0];
    const midIdx = Math.floor(w.points.length / 2);
    const wp = w.points[midIdx];
    roads.push({
      id: 'road-bridge-main',
      kind: 'bridge',
      width: 4.0,
      points: [
        { x: wp.x - w.width * 0.8, y: wp.y + 0.6, z: wp.z },
        { x: wp.x + w.width * 0.8, y: wp.y + 0.6, z: wp.z },
      ],
      material: 'wood_planks',
    });
  }

  return roads;
}
