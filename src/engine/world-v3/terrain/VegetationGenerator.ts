import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { RoadSegment, VegetationInstance, WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { getBiomeProfile } from './BiomeSystem';
import type { HeightmapGenerator } from './HeightmapGenerator';

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = wx * vx + wz * vz;
  if (c1 <= 0) return wx * wx + wz * wz;
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return (px - bx) ** 2 + (pz - bz) ** 2;
  const b = c1 / c2;
  const pbx = ax + b * vx;
  const pbz = az + b * vz;
  return (px - pbx) ** 2 + (pz - pbz) ** 2;
}

export function generateVegetation(
  seed: string,
  biome: BiomeType,
  boundsWidth: number,
  boundsDepth: number,
  heightmap: HeightmapGenerator,
  buildings: BuildingDefinition[],
  roads: RoadSegment[],
  waterBodies: WaterBody[],
): VegetationInstance[] {
  const rng = createSeededRng(deriveSeed(seed, 'vegetation'));
  const profile = getBiomeProfile(biome);
  const instances: VegetationInstance[] = [];

  const targetTrees = Math.floor(45 * profile.treeDensity);
  const targetShrubs = Math.floor(70 * profile.shrubDensity);
  const targetRocks = Math.floor(35 * profile.rockDensity);

  const halfW = boundsWidth * 0.45;
  const halfD = boundsDepth * 0.45;
  const placed: Array<{ x: number; z: number; r: number }> = [];

  const isClear = (x: number, z: number, minRadius: number): boolean => {
    for (const b of buildings) {
      const bw = b.footprint.width * 0.5 + minRadius + 2.5;
      const bd = b.footprint.depth * 0.5 + minRadius + 2.5;
      if (Math.abs(x - b.position.x) < bw && Math.abs(z - b.position.z) < bd) return false;
    }
    for (const road of roads) {
      const clearDist = road.width * 0.5 + minRadius + 1.0;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        if (distToSegmentSq(x, z, a.x, a.z, b.x, b.z) < clearDist * clearDist) return false;
      }
    }
    for (const w of waterBodies) {
      const clearDist = w.width * 0.5 + minRadius + 1.0;
      for (let i = 0; i < w.points.length - 1; i++) {
        const a = w.points[i];
        const b = w.points[i + 1];
        if (distToSegmentSq(x, z, a.x, a.z, b.x, b.z) < clearDist * clearDist) return false;
      }
    }
    for (const p of placed) {
      const d = minRadius + p.r;
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < d * d) return false;
    }
    return true;
  };

  const tryPlace = (
    count: number,
    minRadius: number,
    kind: VegetationInstance['kind'],
    assetPool: string[],
    scaleRange: [number, number],
  ) => {
    let attempts = 0;
    let added = 0;
    while (added < count && attempts < count * 8) {
      attempts++;
      const x = (rng() - 0.5) * 2 * halfW;
      const z = (rng() - 0.5) * 2 * halfD;
      const sample = heightmap.sampleAt(x, z);
      if (sample.slope > 0.65) continue;
      if (!isClear(x, z, minRadius)) continue;

      const assetId = assetPool[Math.floor(rng() * assetPool.length)];
      const scale = scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]);
      placed.push({ x, z, r: minRadius });
      instances.push({
        id: `veg-${kind}-${added}-${Math.floor(rng() * 10000)}`,
        assetId,
        kind,
        position: { x, y: sample.height, z },
        rotationY: rng() * Math.PI * 2,
        scale,
      });
      added++;
    }
  };

  tryPlace(targetTrees, 3.8, 'tree_old', ['dead_tree_trunk'], [0.85, 1.45]);
  tryPlace(targetShrubs, 1.4, 'fern', ['fern_02', 'anthurium_botany_01', 'calathea_orbifolia_01', 'celandine_01'], [0.8, 1.3]);
  tryPlace(targetRocks, 2.2, 'rock', ['rock_moss_set_01', 'boulder_01', 'coast_land_rocks_02'], [0.7, 1.5]);

  return instances;
}
