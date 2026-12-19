import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { HeightmapGenerator } from '../terrain/HeightmapGenerator';
import { buildTerrainChunkGeometry } from '../terrain/TerrainChunkGenerator';

interface TerrainRendererProps {
  location: LocationDefinition;
}

export const TerrainRenderer: React.FC<TerrainRendererProps> = ({ location }) => {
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
            position={[chunk.chunkX * chunk.size, 0, chunk.chunkZ * chunk.size]}
            receiveShadow
          >
            <meshStandardMaterial vertexColors roughness={0.92} metalness={0.04} />
          </mesh>
        </RigidBody>
      ))}
    </group>
  );
};
