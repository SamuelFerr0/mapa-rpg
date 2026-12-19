import * as THREE from 'three';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { getBiomeProfile } from './BiomeSystem';
import type { HeightmapGenerator } from './HeightmapGenerator';

export interface TerrainChunkData {
  chunkX: number;
  chunkZ: number;
  size: number;
  resolution: number;
  geometry: THREE.BufferGeometry;
}

/**
 * Generates a 64x64m terrain chunk with 129x129 vertices (or lower for LOD).
 * Adjacent chunks share exact boundary coordinates so there are zero cracks.
 */
export function buildTerrainChunkGeometry(
  heightmap: HeightmapGenerator,
  biome: BiomeType,
  chunkX: number,
  chunkZ: number,
  chunkSize = 64,
  resolution = 129,
): TerrainChunkData {
  const profile = getBiomeProfile(biome);
  const groundColor = new THREE.Color(profile.groundColor);
  const slopeColor = new THREE.Color(profile.slopeColor);
  const wetColor = new THREE.Color('#3b3328');

  const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, resolution - 1, resolution - 1);
  geometry.rotateX(-Math.PI / 2);

  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const worldOffsetX = chunkX * chunkSize;
  const worldOffsetZ = chunkZ * chunkSize;

  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = worldOffsetX + lx;
    const wz = worldOffsetZ + lz;
    const sample = heightmap.sampleAt(wx, wz);

    pos.setY(i, sample.height);

    // Multi-layer vertex color blending (ground <-> slope <-> moisture)
    tmpColor.copy(groundColor);
    if (sample.slope > 0.22) {
      const t = Math.min(1, (sample.slope - 0.22) / 0.45);
      tmpColor.lerp(slopeColor, t);
    }
    if (sample.moisture > 0.65) {
      const m = Math.min(0.45, (sample.moisture - 0.65) * 1.2);
      tmpColor.lerp(wetColor, m);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  return {
    chunkX,
    chunkZ,
    size: chunkSize,
    resolution,
    geometry,
  };
}
