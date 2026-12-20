import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type {
  TerrainCorridorModifier,
  TerrainModifier,
  TerrainPadModifier,
  WaterBody,
} from '../schemas/LocationDefinition.schema';
import type { InterpretedWorldPlan } from './WorldInterpreter';
type BuildingPlanSpec = InterpretedWorldPlan['buildings'][number];
import type { TerrainField } from '../terrain/TerrainField';

export interface StreetPolyline {
  id: string;
  kind: 'main_road' | 'secondary_path';
  width: number;
  points: Array<{ x: number; y: number; z: number }>;
}

export interface PlannedLot {
  spec: BuildingPlanSpec;
  centerX: number;
  centerZ: number;
  targetHeight: number;
  width: number;
  depth: number;
  rotationY: number; // local +Z faces the street
  pad: TerrainPadModifier;
  streetPoint: { x: number; y: number; z: number };
}

export interface SettlementPlanResult {
  plazaCenter: { x: number; y: number; z: number };
  streets: StreetPolyline[];
  lots: PlannedLot[];
  modifiers: TerrainModifier[];
}

function distToWater(x: number, z: number, waterBodies: WaterBody[]): number {
  let minDist = Infinity;
  for (const wb of waterBodies) {
    for (let i = 0; i < wb.points.length - 1; i++) {
      const a = wb.points[i];
      const b = wb.points[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const d = Math.hypot(x - px, z - pz) - wb.width * 0.5;
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

function smoothHeights(points: Array<{ x: number; y: number; z: number }>, passes = 2): Array<{ x: number; y: number; z: number }> {
  let current = points.map((p) => ({ ...p }));
  for (let pass = 0; pass < passes; pass++) {
    const next = current.map((p, idx) => {
      if (idx === 0 || idx === current.length - 1) return { ...p };
      const avgY = (current[idx - 1].y + current[idx].y * 2 + current[idx + 1].y) / 4;
      return { ...p, y: avgY };
    });
    current = next;
  }
  return current;
}

export function planSettlement(
  seed: string,
  terrain: TerrainField,
  waterBodies: WaterBody[],
  buildingSpecs: BuildingPlanSpec[],
  isInterior: boolean,
): SettlementPlanResult {
  const rng = createSeededRng(deriveSeed(seed, 'settlement-planner'));

  if (isInterior) {
    const centerH = terrain.heightAt(0, 0);
    const lots: PlannedLot[] = buildingSpecs.map((spec, idx) => {
      const width = 10;
      const depth = 10;
      const pad: TerrainPadModifier = {
        kind: 'pad',
        id: `pad-interior-${idx}`,
        centerX: 0,
        centerZ: 0,
        width,
        depth,
        rotationY: 0,
        targetHeight: centerH,
        margin: 2,
        falloff: 4,
        surface: 'pad',
      };
      return {
        spec,
        centerX: 0,
        centerZ: 0,
        targetHeight: centerH,
        width,
        depth,
        rotationY: 0,
        pad,
        streetPoint: { x: 0, y: centerH, z: 6 },
      };
    });
    return {
      plazaCenter: { x: 0, y: centerH, z: 0 },
      streets: [],
      lots,
      modifiers: lots.map((l) => l.pad),
    };
  }

  // 1. Find flattest point for the plaza
  let bestPlaza = { x: 0, z: 0, slope: Infinity, height: terrain.heightAt(0, 0) };
  for (let x = -32; x <= 32; x += 8) {
    for (let z = -32; z <= 32; z += 8) {
      if (distToWater(x, z, waterBodies) < 8) continue;
      const s = terrain.sampleAt(x, z);
      if (s.slope < bestPlaza.slope) {
        bestPlaza = { x, z, slope: s.slope, height: s.height };
      }
    }
  }
  const plazaCenter = { x: bestPlaza.x, y: bestPlaza.height, z: bestPlaza.z };

  const plazaPad: TerrainPadModifier = {
    kind: 'pad',
    id: 'pad-plaza',
    centerX: plazaCenter.x,
    centerZ: plazaCenter.z,
    width: 14,
    depth: 14,
    rotationY: 0,
    targetHeight: plazaCenter.y,
    margin: 2,
    falloff: 5,
    surface: 'plaza',
  };

  // 2. Curved main street passing through the plaza
  const mainAngle = rng() * Math.PI;
  const dirX = Math.cos(mainAngle);
  const dirZ = Math.sin(mainAngle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const curveAmp = (rng() - 0.5) * 14;

  const mainRawPoints: Array<{ x: number; y: number; z: number }> = [];
  for (let t = -80; t <= 80; t += 10) {
    const bend = Math.sin((t / 80) * Math.PI) * curveAmp;
    const x = plazaCenter.x + dirX * t + perpX * bend;
    const z = plazaCenter.z + dirZ * t + perpZ * bend;
    mainRawPoints.push({ x, y: terrain.baseHeightAt(x, z), z });
  }
  const mainPoints = smoothHeights(mainRawPoints, 3);
  const streets: StreetPolyline[] = [
    {
      id: 'street-main',
      kind: 'main_road',
      width: 5.0,
      points: mainPoints,
    },
  ];

  // 3. 1 to 3 branch streets
  const branchCount = 1 + Math.floor(rng() * 3); // 1..3
  for (let b = 0; b < branchCount; b++) {
    const anchorIdx = Math.min(mainPoints.length - 3, Math.max(2, Math.floor((mainPoints.length / (branchCount + 1)) * (b + 1))));
    const anchor = mainPoints[anchorIdx];
    const side = b % 2 === 0 ? 1 : -1;
    const bAngle = mainAngle + side * (Math.PI * 0.42 + (rng() - 0.5) * 0.3);
    const bDirX = Math.cos(bAngle);
    const bDirZ = Math.sin(bAngle);
    const branchRaw: Array<{ x: number; y: number; z: number }> = [];
    for (let d = 0; d <= 50; d += 10) {
      const x = anchor.x + bDirX * d;
      const z = anchor.z + bDirZ * d;
      branchRaw.push({ x, y: terrain.baseHeightAt(x, z), z });
    }
    streets.push({
      id: `street-branch-${b}`,
      kind: 'secondary_path',
      width: 3.5,
      points: smoothHeights(branchRaw, 2),
    });
  }

  // Build corridor modifiers for streets
  const corridorModifiers: TerrainCorridorModifier[] = streets.map((st) => ({
    kind: 'corridor',
    id: `corridor-${st.id}`,
    points: st.points,
    width: st.width,
    shoulder: 1.5,
    falloff: 4.0,
  }));

  // 4. Prioritize building placement: tavern/church near plaza, smithy along main road, others along streets
  const sortedSpecs = [...buildingSpecs].sort((a, b) => {
    const rank = (fn: string) => (fn === 'tavern' || fn === 'church' ? 0 : fn === 'smithy' ? 1 : 2);
    return rank(a.buildingFunction) - rank(b.buildingFunction);
  });

  // Generate candidate lot anchors along streets
  interface Candidate {
    street: StreetPolyline;
    sx: number;
    sy: number;
    sz: number;
    nx: number;
    nz: number;
    distToPlaza: number;
  }
  const candidates: Candidate[] = [];
  for (const st of streets) {
    for (let i = 1; i < st.points.length - 1; i++) {
      const prev = st.points[i - 1];
      const curr = st.points[i];
      const next = st.points[i + 1];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      for (const frac of [0, 0.5]) {
        const sx = curr.x + (next.x - curr.x) * frac;
        const sy = curr.y + (next.y - curr.y) * frac;
        const sz = curr.z + (next.z - curr.z) * frac;
        for (const side of [1, -1]) {
          candidates.push({
            street: st,
            sx,
            sy,
            sz,
            nx: nx * side,
            nz: nz * side,
            distToPlaza: Math.hypot(sx - plazaCenter.x, sz - plazaCenter.z),
          });
        }
      }
    }
  }
  candidates.sort((a, b) => a.distToPlaza - b.distToPlaza);

  const lots: PlannedLot[] = [];
  const pads: TerrainPadModifier[] = [plazaPad];

  for (let idx = 0; idx < sortedSpecs.length; idx++) {
    const spec = sortedSpecs[idx];
    const lotWidth = 8 + rng() * 6; // 8..14 m
    const lotDepth = 8 + rng() * 4; // 8..12 m
    const setback = 2 + rng() * 2; // 2..4 m
    const jitterAngle = ((rng() - 0.5) * 12 * Math.PI) / 180; // +-6 deg

    let chosen: { cx: number; cz: number; h: number; rotY: number; sx: number; sy: number; sz: number } | null = null;

    for (const cand of candidates) {
      const offset = cand.street.width * 0.5 + setback + lotDepth * 0.5;
      const cx = cand.sx + cand.nx * offset;
      const cz = cand.sz + cand.nz * offset;

      if (Math.hypot(cx - plazaCenter.x, cz - plazaCenter.z) < 10) continue;
      if (distToWater(cx, cz, waterBodies) < 4) continue;

      const sample = terrain.sampleAt(cx, cz);
      if (sample.slope > 0.35) continue;

      // Minimum 3m clearance between buildings
      const radius = Math.hypot(lotWidth * 0.5, lotDepth * 0.5);
      const overlaps = lots.some((other) => {
        const otherR = Math.hypot(other.width * 0.5, other.depth * 0.5);
        return Math.hypot(cx - other.centerX, cz - other.centerZ) < radius + otherR + 3.0;
      });
      if (overlaps) continue;

      // Door (+Z in local space) faces the street (-cand.nx, -cand.nz)
      const baseRotY = Math.atan2(-cand.nx, -cand.nz);
      const rotY = baseRotY + jitterAngle;
      chosen = { cx, cz, h: cand.sy, rotY, sx: cand.sx, sy: cand.sy, sz: cand.sz };
      break;
    }

    // Fallback if all candidates were filtered
    if (!chosen) {
      const angle = (idx / Math.max(1, sortedSpecs.length)) * Math.PI * 2;
      const cx = plazaCenter.x + Math.cos(angle) * (24 + idx * 4);
      const cz = plazaCenter.z + Math.sin(angle) * (24 + idx * 4);
      const h = terrain.baseHeightAt(cx, cz);
      const rotY = Math.atan2(plazaCenter.x - cx, plazaCenter.z - cz);
      chosen = { cx, cz, h, rotY, sx: plazaCenter.x, sy: plazaCenter.y, sz: plazaCenter.z };
    }

    const pad: TerrainPadModifier = {
      kind: 'pad',
      id: `pad-bldg-${idx}`,
      centerX: chosen.cx,
      centerZ: chosen.cz,
      width: lotWidth,
      depth: lotDepth,
      rotationY: chosen.rotY,
      targetHeight: chosen.h,
      margin: 1.0,
      falloff: 4.0,
      surface: 'pad',
    };
    pads.push(pad);

    lots.push({
      spec,
      centerX: chosen.cx,
      centerZ: chosen.cz,
      targetHeight: chosen.h,
      width: lotWidth,
      depth: lotDepth,
      rotationY: chosen.rotY,
      pad,
      streetPoint: { x: chosen.sx, y: chosen.sy, z: chosen.sz },
    });
  }

  return {
    plazaCenter,
    streets,
    lots,
    modifiers: [...corridorModifiers, ...pads],
  };
}
