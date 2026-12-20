import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { TerrainField } from '../terrain/TerrainField';
import { buildTerrainChunkGeometry } from '../terrain/TerrainChunkGenerator';
import { getPBRMaterial } from './PBRMaterialLibrary';

interface TerrainRendererProps {
  location: LocationDefinition;
}

export const TerrainRenderer: React.FC<TerrainRendererProps> = ({ location }) => {
  const biomeProfile = useMemo(() => getBiomeProfile(location.biome), [location.biome]);

  const terrainMaterial = useMemo(() => {
    const mat = getPBRMaterial(biomeProfile.primaryMaterial, {
      repeatX: 10,
      repeatY: 10,
      color: '#d8d8d8',
      roughness: 0.92,
      metalness: 0.03,
      vertexColors: true,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float macroNoise = sin(vWorldPos.x * 0.07) * cos(vWorldPos.z * 0.07) * 0.5 + 0.5;
          vec3 secondaryTint = mix(vec3(0.42, 0.48, 0.32), vec3(0.55, 0.49, 0.38), macroNoise);
          vec3 rockTint = vec3(0.42, 0.41, 0.39);
          float slopeFactor = smoothstep(0.25, 0.65, 1.0 - diffuseColor.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, secondaryTint, macroNoise * 0.28);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockTint, slopeFactor * 0.55);`,
        );
    };
    return mat;
  }, [biomeProfile.primaryMaterial]);

  const chunks = useMemo(() => {
    const heightmap = new TerrainField(location.seed, location.biome, location.terrainModifiers ?? []);
    const chunkSize = location.bounds.chunkSize;
    const halfChunksX = Math.max(1, Math.floor(location.bounds.width / chunkSize / 2));
    const halfChunksZ = Math.max(1, Math.floor(location.bounds.depth / chunkSize / 2));

    const result = [];
    for (let cx = -halfChunksX; cx < halfChunksX; cx++) {
      for (let cz = -halfChunksZ; cz < halfChunksZ; cz++) {
        const dist = Math.hypot(cx + 0.5, cz + 0.5);
        // LOD: full 129x129 near center, 65x65 for outer chunks
        const res = dist <= 1.5 ? location.bounds.chunkResolution : 65;
        const data = buildTerrainChunkGeometry(heightmap as never, location.biome, cx, cz, chunkSize, res);
        result.push(data);
      }
    }
    return result;
  }, [location.seed, location.biome, location.bounds, location.terrainModifiers]);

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
