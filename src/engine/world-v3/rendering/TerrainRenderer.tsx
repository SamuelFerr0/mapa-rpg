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
    const isSnowy = location.biome === 'snowy';
    const baseMat = getPBRMaterial(biomeProfile.primaryMaterial, {
      repeatX: 16,
      repeatY: 16,
      color: '#ffffff',
      roughness: isSnowy ? 0.78 : 0.92,
      metalness: 0.02,
      vertexColors: true,
    });
    const mat = baseMat.clone();
    mat.customProgramCacheKey = () => `terrain-v3-${location.biome}`;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying float vWorldNormalY;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWorldNormalY = normalize(mat3(modelMatrix) * objectNormal).y;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying float vWorldNormalY;')
        .replace(
          '#include <color_fragment>',
          isSnowy
            ? `#include <color_fragment>
          float macroA = sin(vWorldPos.x * 0.06) * cos(vWorldPos.z * 0.06) * 0.5 + 0.5;
          float macroB = sin(vWorldPos.x * 0.019 + 1.3) * sin(vWorldPos.z * 0.021) * 0.5 + 0.5;
          vec3 snowWarm = vec3(1.04, 1.03, 1.01);
          vec3 snowCool = vec3(0.92, 0.96, 1.04);
          diffuseColor.rgb *= mix(snowCool, snowWarm, macroA * 0.55 + macroB * 0.45);
          // Rocha fria apenas em encostas realmente íngremes
          float slopeFactor = smoothstep(0.74, 0.50, vWorldNormalY);
          vec3 cliffRock = vec3(0.44, 0.47, 0.52);
          diffuseColor.rgb = mix(diffuseColor.rgb, cliffRock, slopeFactor * 0.72);`
            : `#include <color_fragment>
          float macroA = sin(vWorldPos.x * 0.07) * cos(vWorldPos.z * 0.07) * 0.5 + 0.5;
          float macroB = sin(vWorldPos.x * 0.021 + 1.7) * sin(vWorldPos.z * 0.019) * 0.5 + 0.5;
          vec3 tintWarm = vec3(1.08, 1.04, 0.90);
          vec3 tintCool = vec3(0.88, 0.97, 0.84);
          diffuseColor.rgb *= mix(tintCool, tintWarm, macroA * 0.6 + macroB * 0.4);
          float slopeFactor = smoothstep(0.80, 0.56, vWorldNormalY);
          vec3 rockTint = vec3(0.48, 0.46, 0.43);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35 + rockTint * 0.65, slopeFactor * 0.75);`,
        );
    };
    return mat;
  }, [biomeProfile.primaryMaterial, location.biome]);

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
