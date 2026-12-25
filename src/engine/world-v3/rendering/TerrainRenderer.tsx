import React, { useMemo } from 'react';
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
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0.03,
      vertexColors: true,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying float vWorldNormalY;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWorldNormalY = normalize(mat3(modelMatrix) * objectNormal).y;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying float vWorldNormalY;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // macro variation: breaks texture tiling
          float macroA = sin(vWorldPos.x * 0.07) * cos(vWorldPos.z * 0.07) * 0.5 + 0.5;
          float macroB = sin(vWorldPos.x * 0.021 + 1.7) * sin(vWorldPos.z * 0.019) * 0.5 + 0.5;
          vec3 tintWarm = vec3(1.10, 1.05, 0.86);
          vec3 tintCool = vec3(0.84, 0.94, 0.78);
          diffuseColor.rgb *= mix(tintCool, tintWarm, macroA * 0.6 + macroB * 0.4);
          // rock only on truly steep terrain (uses the normal, not the color)
          float slopeFactor = smoothstep(0.86, 0.66, vWorldNormalY);
          vec3 rockTint = vec3(0.46, 0.44, 0.41);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35 + rockTint * 0.65, slopeFactor * 0.8);`,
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
        <mesh
          key={`${chunk.chunkX}-${chunk.chunkZ}`}
          geometry={chunk.geometry}
          material={terrainMaterial}
          position={[chunk.chunkX * chunk.size, 0, chunk.chunkZ * chunk.size]}
          receiveShadow
        />
      ))}
    </group>
  );
};
