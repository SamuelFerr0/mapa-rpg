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
  const isSnowy = biome === 'snowy';
  const isCoast = biome === 'coast';
  // Vertex color multiplica a textura PBR: clareia hacia branco para não esmagar o albedo real
  const groundColor = isSnowy
    ? new THREE.Color('#f5f9fd')
    : new THREE.Color(profile.groundColor).lerp(new THREE.Color('#ffffff'), 0.55);
  const slopeColor = isSnowy
    ? new THREE.Color('#838c96')
    : new THREE.Color(profile.slopeColor).lerp(new THREE.Color('#ffffff'), 0.4);
  const wetColor = isSnowy
    ? new THREE.Color('#dce8f5')
    : isCoast
      ? new THREE.Color('#cbb994')
      : new THREE.Color('#6e624f');
  const pathTint = isSnowy ? new THREE.Color('#e2eaf2') : new THREE.Color('#a89982');

  const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, resolution - 1, resolution - 1);
  geometry.rotateX(-Math.PI / 2);

  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const worldOffsetX = chunkX * chunkSize;
  const worldOffsetZ = chunkZ * chunkSize;

  const tmpColor = new THREE.Color();
  const slopeThreshold = isSnowy ? 0.42 : 0.28;

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = worldOffsetX + lx;
    const wz = worldOffsetZ + lz;
    const sample = heightmap.sampleAt(wx, wz) as { height: number; slope: number; moisture: number; surface?: string };

    pos.setY(i, sample.height);

    // Multi-layer vertex color blending (ground <-> slope <-> moisture <-> compacted road/pad)
    tmpColor.copy(groundColor);
    if (sample.surface === 'road' || sample.surface === 'plaza' || sample.surface === 'pad') {
      tmpColor.lerp(pathTint, 0.35);
    } else {
      if (sample.slope > slopeThreshold) {
        const t = Math.min(1, (sample.slope - slopeThreshold) / 0.42);
        tmpColor.lerp(slopeColor, t);
      }
      if (sample.moisture > 0.65) {
        const m = Math.min(0.35, (sample.moisture - 0.65) * 0.9);
        tmpColor.lerp(wetColor, m);
      }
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
