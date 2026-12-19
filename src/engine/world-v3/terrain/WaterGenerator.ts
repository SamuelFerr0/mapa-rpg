import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import type { HeightmapGenerator } from './HeightmapGenerator';

export function generateWaterBodies(
  seed: string,
  biome: BiomeType,
  boundsWidth: number,
  boundsDepth: number,
  heightmap: HeightmapGenerator,
  requirements: string[],
): WaterBody[] {
  const rng = createSeededRng(deriveSeed(seed, 'water'));
  const reqText = requirements.join(' ').toLowerCase();
  const wantsStream =
    reqText.includes('riacho') ||
    reqText.includes('rio') ||
    reqText.includes('stream') ||
    reqText.includes('river') ||
    biome === 'valley' ||
    biome === 'swamp' ||
    biome === 'coast';

  if (!wantsStream) return [];

  const halfW = boundsWidth * 0.48;
  const halfD = boundsDepth * 0.48;
  const points: Array<{ x: number; y: number; z: number }> = [];
  const steps = 16;
  const baseOffset = (rng() - 0.5) * 30;
  let minHeight = Infinity;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = -halfD + t * (halfD * 2);
    const x = baseOffset + Math.sin(t * Math.PI * 2.2) * 18 + (rng() - 0.5) * 4;
    const h = heightmap.getHeightAt(x, z);
    if (h < minHeight) minHeight = h;
    points.push({ x: Math.max(-halfW, Math.min(halfW, x)), y: h, z });
  }

  const waterLevel = minHeight + 0.15;
  for (const p of points) {
    p.y = waterLevel;
  }

  return [
    {
      id: `water-stream-${seed.slice(0, 6)}`,
      kind: biome === 'swamp' ? 'marsh' : reqText.includes('rio') ? 'river' : 'stream',
      points,
      width: biome === 'swamp' ? 10 : 4.5,
      depth: 1.2,
      waterLevel,
    },
  ];
}
