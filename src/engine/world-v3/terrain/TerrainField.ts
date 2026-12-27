import type {
  TerrainChannelModifier,
  TerrainCorridorModifier,
  TerrainModifier,
  TerrainPadModifier,
} from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { HeightmapGenerator, type HeightSample } from './HeightmapGenerator';

export type TerrainSurfaceMask = 'road' | 'pad' | 'plaza' | 'natural';

export interface TerrainSample extends HeightSample {
  surface: TerrainSurfaceMask;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function evaluateChannel(
  channel: TerrainChannelModifier,
  x: number,
  z: number,
): { weight: number; bedHeight: number } {
  const pts = channel.points;
  if (pts.length < 2) return { weight: 0, bedHeight: 0 };

  let bestDistSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) bestDistSq = dSq;
  }

  const dist = Math.sqrt(bestDistSq);
  const halfW = channel.width * 0.5;
  const bedHeight = channel.waterLevel - channel.depth;
  if (dist <= halfW) {
    return { weight: 1, bedHeight };
  }
  const outDist = dist - halfW;
  if (outDist >= channel.bankWidth) {
    return { weight: 0, bedHeight };
  }
  return { weight: 1 - smoothstep(outDist / channel.bankWidth), bedHeight };
}

function evaluatePad(
  pad: TerrainPadModifier,
  x: number,
  z: number,
): { weight: number; targetHeight: number; insideCore: boolean } {
  const dx = x - pad.centerX;
  const dz = z - pad.centerZ;
  const cos = Math.cos(pad.rotationY);
  const sin = Math.sin(pad.rotationY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const halfW = pad.width * 0.5 + pad.margin;
  const halfD = pad.depth * 0.5 + pad.margin;
  const ox = Math.max(0, Math.abs(lx) - halfW);
  const oz = Math.max(0, Math.abs(lz) - halfD);
  const dist = Math.hypot(ox, oz);

  if (dist <= 0) {
    return { weight: 1, targetHeight: pad.targetHeight, insideCore: true };
  }
  if (dist >= pad.falloff) {
    return { weight: 0, targetHeight: pad.targetHeight, insideCore: false };
  }
  const weight = 1 - smoothstep(dist / pad.falloff);
  return { weight, targetHeight: pad.targetHeight, insideCore: false };
}

function evaluateCorridor(
  corridor: TerrainCorridorModifier,
  x: number,
  z: number,
): { weight: number; targetHeight: number; insideCore: boolean } {
  const pts = corridor.points;
  if (pts.length < 2) {
    return { weight: 0, targetHeight: 0, insideCore: false };
  }

  let bestDistSq = Infinity;
  let bestY = pts[0].y;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = a.y + (b.y - a.y) * t;
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const coreRadius = corridor.width * 0.5 + corridor.shoulder;
  if (dist <= coreRadius) {
    return { weight: 1, targetHeight: bestY, insideCore: true };
  }
  const outDist = dist - coreRadius;
  if (outDist >= corridor.falloff) {
    return { weight: 0, targetHeight: bestY, insideCore: false };
  }
  const weight = 1 - smoothstep(outDist / corridor.falloff);
  return { weight, targetHeight: bestY, insideCore: false };
}

export class TerrainField {
  private readonly base: HeightmapGenerator;
  private modifiers: TerrainModifier[];

  constructor(seed: string, biome: BiomeType, modifiers: TerrainModifier[] = []) {
    this.base = new HeightmapGenerator(seed, biome);
    this.modifiers = [...modifiers];
  }

  public addModifier(modifier: TerrainModifier): void {
    this.modifiers.push(modifier);
  }

  public getModifiers(): TerrainModifier[] {
    return this.modifiers;
  }

  public baseHeightAt(x: number, z: number): number {
    return this.base.getHeightAt(x, z);
  }

  public heightAt(x: number, z: number): number {
    let h = this.base.getHeightAt(x, z);

    // 0. Apply channel modifiers (carve real riverbeds/streams)
    for (const mod of this.modifiers) {
      if (mod.kind !== 'channel') continue;
      const res = evaluateChannel(mod, x, z);
      if (res.weight > 0 && res.bedHeight < h) {
        h = h * (1 - res.weight) + res.bedHeight * res.weight;
      }
    }

    // 1. Apply corridor modifiers (roads)
    let bestCorridorWeight = 0;
    let corridorSum = 0;
    let corridorWeightTotal = 0;
    for (const mod of this.modifiers) {
      if (mod.kind !== 'corridor') continue;
      const res = evaluateCorridor(mod, x, z);
      if (res.weight > 0) {
        bestCorridorWeight = Math.max(bestCorridorWeight, res.weight);
        corridorSum += res.targetHeight * res.weight;
        corridorWeightTotal += res.weight;
      }
    }
    if (bestCorridorWeight > 0 && corridorWeightTotal > 0) {
      const corridorTarget = corridorSum / corridorWeightTotal;
      h = h * (1 - bestCorridorWeight) + corridorTarget * bestCorridorWeight;
    }

    // 2. Apply pad modifiers (buildings & plazas take priority over corridors)
    let bestPadWeight = 0;
    let padSum = 0;
    let padWeightTotal = 0;
    let bestCoreDist = Infinity;
    let bestCoreHeight: number | null = null;
    for (const mod of this.modifiers) {
      if (mod.kind !== 'pad') continue;
      const res = evaluatePad(mod, x, z);
      if (res.insideCore && mod.surface === 'pad') {
        const d = Math.hypot(x - mod.centerX, z - mod.centerZ);
        if (d < bestCoreDist) {
          bestCoreDist = d;
          bestCoreHeight = res.targetHeight;
        }
      }
      if (res.weight > 0) {
        bestPadWeight = Math.max(bestPadWeight, res.weight);
        padSum += res.targetHeight * res.weight;
        padWeightTotal += res.weight;
      }
    }
    if (bestCoreHeight !== null) {
      return bestCoreHeight;
    }
    if (bestPadWeight > 0 && padWeightTotal > 0) {
      const padTarget = padSum / padWeightTotal;
      h = h * (1 - bestPadWeight) + padTarget * bestPadWeight;
    }

    return h;
  }

  public getHeightAt(x: number, z: number): number {
    return this.heightAt(x, z);
  }

  public sampleAt(x: number, z: number): TerrainSample {
    const height = this.heightAt(x, z);
    const eps = 0.5;
    const hx = this.heightAt(x + eps, z) - this.heightAt(x - eps, z);
    const hz = this.heightAt(x, z + eps) - this.heightAt(x, z - eps);
    const slope = Math.min(1, Math.hypot(hx, hz) / (2 * eps));

    const baseSample = this.base.sampleAt(x, z);
    let surface: TerrainSurfaceMask = 'natural';

    for (const mod of this.modifiers) {
      if (mod.kind === 'pad') {
        const res = evaluatePad(mod, x, z);
        if (res.insideCore) {
          surface = mod.surface === 'plaza' ? 'plaza' : 'pad';
          break;
        }
      }
    }
    if (surface === 'natural') {
      for (const mod of this.modifiers) {
        if (mod.kind === 'corridor') {
          const res = evaluateCorridor(mod, x, z);
          if (res.insideCore) {
            surface = 'road';
            break;
          }
        }
      }
    }

    return {
      height,
      slope,
      moisture: baseSample.moisture,
      isValleyFloor: baseSample.isValleyFloor,
      surface,
    };
  }

  public getSampleAt(x: number, z: number): TerrainSample {
    return this.sampleAt(x, z);
  }
}
