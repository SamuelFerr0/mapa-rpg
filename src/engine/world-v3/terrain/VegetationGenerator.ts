import { BUILDING_FRONT_EXTENSION } from '../architecture/BuildingGenerator';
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

interface BiomeVegPools {
  trees: Array<{ assetId: string; kind: 'tree_old' | 'tree_young' | 'dead_wood'; scale: [number, number]; weight: number }>;
  shrubs: Array<{ assetId: string; kind: 'shrub' | 'fern' | 'grass' | 'flower'; scale: [number, number]; weight: number }>;
  rocks: Array<{ assetId: string; scale: [number, number] }>;
}

function getBiomeVegPools(biome: BiomeType): BiomeVegPools {
  switch (biome) {
    case 'snowy':
      return {
        trees: [
          { assetId: 'fir_sapling', kind: 'tree_old', scale: [2.4, 3.9], weight: 5 },
          { assetId: 'pine_sapling_small', kind: 'tree_young', scale: [2.2, 3.5], weight: 4 },
          { assetId: 'tree_stump_01', kind: 'dead_wood', scale: [0.9, 1.3], weight: 1 },
        ],
        shrubs: [
          { assetId: 'shrub_01', kind: 'shrub', scale: [0.9, 1.5], weight: 3 },
          { assetId: 'bark_debris_01', kind: 'shrub', scale: [0.9, 1.4], weight: 2 },
        ],
        rocks: [
          { assetId: 'boulder_01', scale: [0.85, 1.65] },
          { assetId: 'rock_moss_set_01', scale: [0.85, 1.5] },
        ],
      };
    case 'mountainous':
    case 'rocky':
      return {
        trees: [
          { assetId: 'pine_sapling_small', kind: 'tree_old', scale: [2.1, 3.4], weight: 5 },
          { assetId: 'fir_sapling', kind: 'tree_young', scale: [2.0, 3.2], weight: 3 },
          { assetId: 'dead_tree_trunk', kind: 'dead_wood', scale: [0.75, 1.1], weight: 1 },
        ],
        shrubs: [
          { assetId: 'shrub_01', kind: 'shrub', scale: [0.9, 1.5], weight: 3 },
          { assetId: 'cheiridopsis_succulent', kind: 'shrub', scale: [1.0, 1.6], weight: 2 },
        ],
        rocks: [
          { assetId: 'boulder_01', scale: [0.9, 1.8] },
          { assetId: 'coast_land_rocks_02', scale: [0.75, 1.35] },
          { assetId: 'rock_moss_set_01', scale: [0.8, 1.5] },
        ],
      };
    case 'swamp':
    case 'blighted':
      return {
        trees: [
          { assetId: 'dead_tree_trunk', kind: 'dead_wood', scale: [0.85, 1.35], weight: 4 },
          { assetId: 'island_tree_02', kind: 'tree_old', scale: [1.25, 1.95], weight: 3 },
          { assetId: 'tree_stump_01', kind: 'dead_wood', scale: [0.9, 1.35], weight: 2 },
        ],
        shrubs: [
          { assetId: 'shrub_02', kind: 'shrub', scale: [0.85, 1.35], weight: 3 },
          { assetId: 'fern_02', kind: 'fern', scale: [1.0, 1.6], weight: 3 },
          { assetId: 'calathea_orbifolia_01', kind: 'shrub', scale: [0.9, 1.4], weight: 2 },
          { assetId: 'grass_medium_02', kind: 'grass', scale: [1.1, 1.7], weight: 3 },
        ],
        rocks: [
          { assetId: 'rock_moss_set_01', scale: [0.85, 1.55] },
          { assetId: 'coast_land_rocks_02', scale: [0.7, 1.25] },
        ],
      };
    case 'coast':
      return {
        trees: [
          { assetId: 'island_tree_02', kind: 'tree_old', scale: [1.3, 2.05], weight: 5 },
          { assetId: 'pine_sapling_small', kind: 'tree_young', scale: [2.0, 3.0], weight: 2 },
        ],
        shrubs: [
          { assetId: 'shrub_02', kind: 'shrub', scale: [0.85, 1.3], weight: 3 },
          { assetId: 'grass_medium_02', kind: 'grass', scale: [1.1, 1.7], weight: 4 },
        ],
        rocks: [
          { assetId: 'coast_land_rocks_02', scale: [0.85, 1.6] },
          { assetId: 'boulder_01', scale: [0.75, 1.35] },
        ],
      };
    case 'dense_forest':
    case 'temperate_forest':
    case 'valley':
    case 'rural':
    case 'plains':
    case 'urban':
    default:
      return {
        trees: [
          { assetId: 'island_tree_02', kind: 'tree_old', scale: [1.35, 2.2], weight: 5 },
          { assetId: 'fir_sapling', kind: 'tree_old', scale: [2.3, 3.7], weight: 4 },
          { assetId: 'pine_sapling_small', kind: 'tree_young', scale: [2.0, 3.2], weight: 3 },
          { assetId: 'tree_stump_01', kind: 'dead_wood', scale: [0.85, 1.25], weight: 1 },
        ],
        shrubs: [
          { assetId: 'shrub_01', kind: 'shrub', scale: [1.0, 1.6], weight: 3 },
          { assetId: 'shrub_02', kind: 'shrub', scale: [0.8, 1.25], weight: 3 },
          { assetId: 'fern_02', kind: 'fern', scale: [1.0, 1.55], weight: 3 },
          { assetId: 'grass_medium_01', kind: 'grass', scale: [1.1, 1.7], weight: 4 },
          { assetId: 'celandine_01', kind: 'flower', scale: [1.0, 1.5], weight: 2 },
        ],
        rocks: [
          { assetId: 'rock_moss_set_01', scale: [0.8, 1.5] },
          { assetId: 'boulder_01', scale: [0.7, 1.35] },
        ],
      };
  }
}

function insideBuildingObb(x: number, z: number, b: BuildingDefinition, margin: number): boolean {
  const dx = x - b.position.x;
  const dz = z - b.position.z;
  const c = Math.cos(b.rotationY);
  const s = Math.sin(b.rotationY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const annexExtra = b.annex ? b.annex.width : 0;
  const hw = b.footprint.width * 0.5 + annexExtra + margin;
  const hd = b.footprint.depth * 0.5 + BUILDING_FRONT_EXTENSION + margin;
  return Math.abs(lx) < hw && Math.abs(lz) < hd;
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
  const pools = getBiomeVegPools(biome);
  const instances: VegetationInstance[] = [];

  const targetTrees = Math.floor(135 * profile.treeDensity);
  const targetShrubs = Math.floor(160 * profile.shrubDensity);
  const targetRocks = Math.floor(55 * profile.rockDensity);

  const halfW = boundsWidth * 0.46;
  const halfD = boundsDepth * 0.46;
  const placed: Array<{ x: number; z: number; r: number }> = [];

  // Centros de bosquetes naturais para agrupar árvores organicamente
  const groveCount = 6 + Math.floor(rng() * 5);
  const groves: Array<{ x: number; z: number; radius: number }> = [];
  for (let g = 0; g < groveCount; g++) {
    const angle = (g / groveCount) * Math.PI * 2 + (rng() - 0.5) * 0.5;
    const dist = 34 + rng() * (Math.min(halfW, halfD) - 42);
    groves.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      radius: 16 + rng() * 22,
    });
  }

  const isClear = (x: number, z: number, minRadius: number): boolean => {
    for (const b of buildings) {
      if (insideBuildingObb(x, z, b, minRadius + 2.2)) return false;
    }
    for (const road of roads) {
      const clearDist = road.width * 0.5 + minRadius + 1.1;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        if (distToSegmentSq(x, z, a.x, a.z, b.x, b.z) < clearDist * clearDist) return false;
      }
    }
    for (const w of waterBodies) {
      const clearDist = w.width * 0.5 + minRadius + 0.9;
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

  const pickWeighted = <T extends { weight: number }>(items: T[]): T => {
    const total = items.reduce((s, it) => s + it.weight, 0);
    let r = rng() * total;
    for (const it of items) {
      r -= it.weight;
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  };

  // 1. Árvores agrupadas em bosquetes + espalhadas nas bordas
  let treeAttempts = 0;
  let treesAdded = 0;
  while (treesAdded < targetTrees && treeAttempts < targetTrees * 12) {
    treeAttempts++;
    let x: number;
    let z: number;
    if (rng() < 0.68 && groves.length > 0) {
      const g = groves[Math.floor(rng() * groves.length)];
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * g.radius;
      x = g.x + Math.cos(a) * r;
      z = g.z + Math.sin(a) * r;
    } else {
      x = (rng() - 0.5) * 2 * halfW;
      z = (rng() - 0.5) * 2 * halfD;
    }
    if (Math.abs(x) > halfW || Math.abs(z) > halfD) continue;

    const sample = heightmap.sampleAt(x, z) as { height: number; slope: number; surface?: string };
    if (sample.surface && sample.surface !== 'natural') continue;
    if (sample.slope > 0.5) continue;
    if (!isClear(x, z, 2.4)) continue;

    const entry = pickWeighted(pools.trees);
    const scale = entry.scale[0] + rng() * (entry.scale[1] - entry.scale[0]);
    placed.push({ x, z, r: 2.2 });
    instances.push({
      id: `veg-tree-${treesAdded}`,
      assetId: entry.assetId,
      kind: entry.kind,
      position: { x, y: sample.height, z },
      rotationY: rng() * Math.PI * 2,
      scale,
    });
    treesAdded++;
  }

  // 2. Arbustos, samambaias e tufos de vegetação rasteira (frequentemente próximos aos bosquetes)
  let shrubAttempts = 0;
  let shrubsAdded = 0;
  while (shrubsAdded < targetShrubs && shrubAttempts < targetShrubs * 10) {
    shrubAttempts++;
    let x: number;
    let z: number;
    if (rng() < 0.55 && groves.length > 0) {
      const g = groves[Math.floor(rng() * groves.length)];
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * (g.radius * 1.25);
      x = g.x + Math.cos(a) * r;
      z = g.z + Math.sin(a) * r;
    } else {
      x = (rng() - 0.5) * 2 * halfW;
      z = (rng() - 0.5) * 2 * halfD;
    }
    if (Math.abs(x) > halfW || Math.abs(z) > halfD) continue;

    const sample = heightmap.sampleAt(x, z) as { height: number; slope: number; surface?: string };
    if (sample.surface && sample.surface !== 'natural') continue;
    if (sample.slope > 0.58) continue;
    if (!isClear(x, z, 1.0)) continue;

    const entry = pickWeighted(pools.shrubs);
    const scale = entry.scale[0] + rng() * (entry.scale[1] - entry.scale[0]);
    placed.push({ x, z, r: 0.9 });
    instances.push({
      id: `veg-shrub-${shrubsAdded}`,
      assetId: entry.assetId,
      kind: entry.kind,
      position: { x, y: sample.height, z },
      rotationY: rng() * Math.PI * 2,
      scale,
    });
    shrubsAdded++;
  }

  // 3. Rochas e matacões
  let rockAttempts = 0;
  let rocksAdded = 0;
  while (rocksAdded < targetRocks && rockAttempts < targetRocks * 10) {
    rockAttempts++;
    const x = (rng() - 0.5) * 2 * halfW;
    const z = (rng() - 0.5) * 2 * halfD;
    const sample = heightmap.sampleAt(x, z) as { height: number; slope: number; surface?: string };
    if (sample.surface && sample.surface !== 'natural') continue;
    if (sample.slope > 0.72) continue;
    if (!isClear(x, z, 1.6)) continue;

    const entry = pools.rocks[Math.floor(rng() * pools.rocks.length)];
    const scale = entry.scale[0] + rng() * (entry.scale[1] - entry.scale[0]);
    placed.push({ x, z, r: 1.5 });
    instances.push({
      id: `veg-rock-${rocksAdded}`,
      assetId: entry.assetId,
      kind: 'rock',
      position: { x, y: sample.height, z },
      rotationY: rng() * Math.PI * 2,
      scale,
    });
    rocksAdded++;
  }

  return instances;
}
