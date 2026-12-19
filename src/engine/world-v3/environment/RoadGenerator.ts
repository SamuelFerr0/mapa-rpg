import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { RoadSegment, WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import type { HeightmapGenerator } from '../terrain/HeightmapGenerator';

export function generateRoads(
  seed: string,
  biome: BiomeType,
  boundsWidth: number,
  boundsDepth: number,
  heightmap: HeightmapGenerator,
  buildings: BuildingDefinition[],
  waterBodies: WaterBody[],
): RoadSegment[] {
  const rng = createSeededRng(deriveSeed(seed, 'roads'));
  const profile = getBiomeProfile(biome);
  const roads: RoadSegment[] = [];

  // Main curved road traversing the region
  const mainPoints: Array<{ x: number; y: number; z: number }> = [];
  const halfW = boundsWidth * 0.45;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = -halfW + t * (halfW * 2);
    const z = Math.sin(t * Math.PI * 1.5) * 14 + (rng() - 0.5) * 3;
    const y = heightmap.getHeightAt(x, z) + 0.06;
    mainPoints.push({ x, y, z });
  }

  roads.push({
    id: `road-main-${seed.slice(0, 6)}`,
    kind: 'main_road',
    width: 4.5,
    points: mainPoints,
    material: profile.roadMaterial,
  });

  // Connect each building entrance to the nearest point on the main road
  buildings.forEach((b, idx) => {
    const start = {
      x: b.position.x,
      y: heightmap.getHeightAt(b.position.x, b.position.z) + 0.05,
      z: b.position.z + b.footprint.depth * 0.5 + 1.5,
    };
    const mid = {
      x: start.x * 0.5,
      y: heightmap.getHeightAt(start.x * 0.5, start.z * 0.5) + 0.05,
      z: start.z * 0.5,
    };
    const end = {
      x: start.x * 0.2,
      y: heightmap.getHeightAt(start.x * 0.2, 0) + 0.05,
      z: 0,
    };
    roads.push({
      id: `road-path-${idx}`,
      kind: 'secondary_path',
      width: 2.4,
      points: [start, mid, end],
      material: profile.secondaryMaterial,
    });
  });

  // Forest trails leading outward
  const halfD = boundsDepth * 0.45;
  roads.push({
    id: `road-trail-north`,
    kind: 'trail',
    width: 1.8,
    points: [
      { x: 0, y: heightmap.getHeightAt(0, 0) + 0.05, z: 0 },
      { x: 10, y: heightmap.getHeightAt(10, -halfD * 0.5) + 0.05, z: -halfD * 0.5 },
      { x: 18, y: heightmap.getHeightAt(18, -halfD) + 0.05, z: -halfD },
    ],
    material: 'mud_cracked_dry_03',
  });

  // Bridge if a water body crosses near center
  if (waterBodies.length > 0) {
    const w = waterBodies[0];
    const midIdx = Math.floor(w.points.length / 2);
    const wp = w.points[midIdx];
    roads.push({
      id: `road-bridge-main`,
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
