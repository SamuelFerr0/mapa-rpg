import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { getBiomeProfile } from './BiomeSystem';

export interface HeightSample {
  height: number;
  slope: number;
  moisture: number;
  isValleyFloor: boolean;
}

export class HeightmapGenerator {
  private readonly noiseMain: NoiseFunction2D;
  private readonly noiseWarpX: NoiseFunction2D;
  private readonly noiseWarpZ: NoiseFunction2D;
  private readonly noiseMoisture: NoiseFunction2D;
  private readonly biome: BiomeType;

  constructor(seed: string, biome: BiomeType) {
    this.biome = biome;
    this.noiseMain = createNoise2D(createSeededRng(deriveSeed(seed, 'height-main')));
    this.noiseWarpX = createNoise2D(createSeededRng(deriveSeed(seed, 'warp-x')));
    this.noiseWarpZ = createNoise2D(createSeededRng(deriveSeed(seed, 'warp-z')));
    this.noiseMoisture = createNoise2D(createSeededRng(deriveSeed(seed, 'moisture')));
  }

  private fbm(x: number, z: number, octaves = 5, lacunarity = 2.05, gain = 0.5): number {
    let amplitude = 1;
    let frequency = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amplitude * this.noiseMain(x * frequency, z * frequency);
      norm += amplitude;
      amplitude *= gain;
      frequency *= lacunarity;
    }
    return sum / norm;
  }

  public getHeightAt(x: number, z: number): number {
    const profile = getBiomeProfile(this.biome);
    const freq = profile.frequency;

    // Domain warping for natural organic landforms
    const warpStrength = 18.0;
    const wx = x + this.noiseWarpX(x * freq * 0.6, z * freq * 0.6) * warpStrength;
    const wz = z + this.noiseWarpZ(x * freq * 0.6, z * freq * 0.6) * warpStrength;

    const baseFbm = this.fbm(wx * freq, wz * freq, 5);
    const ridge = 1.0 - Math.abs(this.fbm(wx * freq * 1.4, wz * freq * 1.4, 3));
    const combined = baseFbm * (1 - profile.ridgeWeight) + (ridge * 2 - 1) * profile.ridgeWeight;

    let height = profile.baseElevation + combined * profile.amplitude;

    // Valley & steep mountain/snowy biomes: gentle central valley/clearing surrounded by taller outer peaks
    if (this.biome === 'valley') {
      const distFromCenter = Math.hypot(x, z);
      const basinFactor = Math.min(1, Math.max(0, (distFromCenter - 45) / 85));
      height = height * (0.25 + 0.75 * basinFactor) + basinFactor * 9.0;
    } else if (this.biome === 'snowy' || this.biome === 'mountainous' || this.biome === 'rocky') {
      const distFromCenter = Math.hypot(x, z);
      const t = Math.min(1, Math.max(0, (distFromCenter - 52) / 72));
      const smooth = t * t * (3 - 2 * t);
      const gentle = profile.baseElevation * 0.4 + combined * (profile.amplitude * 0.24);
      height = gentle * (1 - smooth) + (height + smooth * 4.5) * smooth;
    }

    return height;
  }

  public sampleAt(x: number, z: number): HeightSample {
    const h = this.getHeightAt(x, z);
    const eps = 0.5;
    const hx = this.getHeightAt(x + eps, z);
    const hz = this.getHeightAt(x, z + eps);
    const dx = (hx - h) / eps;
    const dz = (hz - h) / eps;
    const slope = Math.min(1, Math.hypot(dx, dz) / 1.5);
    const profile = getBiomeProfile(this.biome);
    const moisture = Math.min(
      1,
      Math.max(0, profile.moisture + this.noiseMoisture(x * 0.01, z * 0.01) * 0.25),
    );
    return {
      height: h,
      slope,
      moisture,
      isValleyFloor: slope < 0.18 && h < profile.baseElevation + 3.0,
    };
  }
}
