import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { HeightmapGenerator } from '../terrain/HeightmapGenerator';
import { buildTerrainChunkGeometry } from '../terrain/TerrainChunkGenerator';
import { getPBRMaterial } from './PBRMaterialLibrary';

interface TerrainRendererProps {
  location: LocationDefinition;
}

export const TerrainRenderer: React.FC<TerrainRendererProps> = ({ location }) => {
  const biomeProfile = useMemo(() => getBiomeProfile(location.biome), [location.biome]);

  const terrainMaterial = useMemo(
    () =>
      getPBRMaterial(biomeProfile.primaryMaterial, {
        repeatX: 10,
        repeatY: 10,
        color: '#d8d8d8',
        roughness: 0.92,
        metalness: 0.03,
        vertexColors: true,
      }),
    [biomeProfile.primaryMaterial],
  );

  const chunks = useMemo(() => {
    const heightmap = new HeightmapGenerator(location.seed, location.biome);
    const chunkSize = location.bounds.chunkSize;
    const halfChunksX = Math.max(1, Math.floor(location.bounds.width / chunkSize / 2));
    const halfChunksZ = Math.max(1, Math.floor(location.bounds.depth / chunkSize / 2));

    const result = [];
    for (let cx = -halfChunksX; cx < halfChunksX; cx++) {
      for (let cz = -halfChunksZ; cz < halfChunksZ; cz++) {
        const dist = Math.hypot(cx + 0.5, cz + 0.5);
        // LOD: full 129x129 near center, 65x65 for outer chunks
        const res = dist <= 1.5 ? location.bounds.chunkResolution : 65;
        const data = buildTerrainChunkGeometry(heightmap, location.biome, cx, cz, chunkSize, res);
        result.push(data);
      }
    }
    return result;
  }, [location.seed, location.biome, location.bounds]);

  return (
    <group name="terrain-chunks">
      {chunks.map((chunk) => (
        <RigidBody key={`${chunk.chunkX}-${chunk.chunkZ}`} type="fixed" colliders="trimesh">
          <mesh
            geometry={chunk.geometry}
            material={terrainMaterial}
            position={[chunk.chunkX * chunk.size, 0, chunk.chunkZ * chunk.size]}
            receiveShadow
          />
        </RigidBody>
      ))}
    </group>
  );
};
