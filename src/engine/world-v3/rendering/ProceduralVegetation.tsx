import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import type { VegetationInstance } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import type { TerrainField } from '../terrain/TerrainField';

interface ExtractedPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
  isFoliage: boolean;
}

/**
 * Renderiza todas as ocorrências de um único modelo GLB CC0 usando InstancedMesh por sub-malha
 * (zero `scene.clone()` por planta, preservando texturas PBR reais, alpha cutout e sombras).
 */
const InstancedGltfAssetGroup: React.FC<{
  assetId: string;
  instances: VegetationInstance[];
  biome: BiomeType;
}> = ({ assetId, instances, biome }) => {
  const meta = ASSET_REGISTRY[assetId];
  const { scene } = useGLTF(meta.file);

  const parts = useMemo<ExtractedPart[]>(() => {
    scene.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const bbox = new THREE.Box3().setFromObject(scene);
    const centerOffsetX = Number.isFinite(bbox.min.x) ? -(bbox.min.x + bbox.max.x) * 0.5 : 0;
    const centerOffsetZ = Number.isFinite(bbox.min.z) ? -(bbox.min.z + bbox.max.z) * 0.5 : 0;
    const groundOffsetY = Number.isFinite(bbox.min.y) ? -bbox.min.y : 0;
    const recenter = new THREE.Matrix4().makeTranslation(centerOffsetX, groundOffsetY, centerOffsetZ);

    const extracted: ExtractedPart[] = [];
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      const rel = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
      const localMatrix = new THREE.Matrix4().multiplyMatrices(recenter, rel);
      const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!srcMat) return;

      const clonedMat = srcMat.clone();
      const matName = `${obj.name} ${clonedMat.name}`.toLowerCase();
      const std = clonedMat as THREE.MeshStandardMaterial;
      const hasAlpha = Boolean(std.alphaMap || clonedMat.transparent || clonedMat.alphaTest > 0 || /leaf|leaves|needle|twig|frond|grass|fern|branch|foliage/i.test(matName));
      if (hasAlpha) {
        clonedMat.alphaTest = Math.max(clonedMat.alphaTest || 0, 0.35);
        clonedMat.transparent = false;
        clonedMat.depthWrite = true;
        clonedMat.side = THREE.DoubleSide;
      }
      extracted.push({
        geometry: obj.geometry,
        material: clonedMat,
        localMatrix,
        isFoliage: hasAlpha || /leaf|leaves|needle|pine|fir|shrub|grass|fern/i.test(`${assetId} ${matName}`),
      });
    });
    return extracted;
  }, [scene, assetId]);

  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);

  useEffect(() => {
    const parentMatrix = new THREE.Matrix4();
    const finalMatrix = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const euler = new THREE.Euler();
    const tint = new THREE.Color();
    const isSnowy = biome === 'snowy';

    parts.forEach((part, pIdx) => {
      const imesh = meshRefs.current[pIdx];
      if (!imesh) return;
      instances.forEach((inst, idx) => {
        const s = inst.scale * (meta.scale || 1);
        // Leve inclinação natural (< 2.5°) para quebrar rigidez
        const tiltX = (((idx * 17) % 9) - 4) * 0.009;
        const tiltZ = (((idx * 31) % 9) - 4) * 0.009;
        pos.set(inst.position.x, inst.position.y - 0.03, inst.position.z);
        euler.set(tiltX, inst.rotationY, tiltZ);
        quat.setFromEuler(euler);
        scl.set(s, s * (0.94 + ((idx * 13) % 13) * 0.01), s);
        parentMatrix.compose(pos, quat, scl);
        finalMatrix.multiplyMatrices(parentMatrix, part.localMatrix);
        imesh.setMatrixAt(idx, finalMatrix);

        if (isSnowy && part.isFoliage) {
          // Pinheiros e arbustos na neve recebem leve cobertura fria/nevada
          const frost = 0.78 + ((idx * 23) % 10) * 0.025;
          tint.setRGB(frost * 0.96, frost * 1.0, frost * 1.05);
        } else {
          const v = 0.88 + ((idx * 29) % 11) * 0.022;
          tint.setRGB(v, v * (0.97 + ((idx * 7) % 5) * 0.015), v * 0.95);
        }
        imesh.setColorAt(idx, tint);
      });
      imesh.count = instances.length;
      imesh.instanceMatrix.needsUpdate = true;
      if (imesh.instanceColor) imesh.instanceColor.needsUpdate = true;
      imesh.computeBoundingSphere();
    });
  }, [parts, instances, meta.scale, biome]);

  if (parts.length === 0 || instances.length === 0) return null;

  const castShadow = meta.category === 'vegetation' && !meta.tags.includes('grass') && !meta.tags.includes('flower');

  return (
    <group name={`instanced-gltf-${assetId}`}>
      {parts.map((part, pIdx) => (
        <instancedMesh
          key={`${assetId}-part-${pIdx}`}
          ref={(el) => {
            meshRefs.current[pIdx] = el;
          }}
          args={[part.geometry, part.material, instances.length]}
          castShadow={castShadow}
          receiveShadow
          frustumCulled
        />
      ))}
    </group>
  );
};

export const InstancedProceduralVegetation: React.FC<{
  vegetation: VegetationInstance[];
  biome?: BiomeType;
}> = ({ vegetation, biome = 'temperate_forest' }) => {
  const grouped = useMemo(() => {
    const map = new Map<string, VegetationInstance[]>();
    for (const v of vegetation) {
      if (!ASSET_REGISTRY[v.assetId]) continue;
      const list = map.get(v.assetId);
      if (list) list.push(v);
      else map.set(v.assetId, [v]);
    }
    return Array.from(map.entries());
  }, [vegetation]);

  return (
    <group name="world-v3-instanced-vegetation">
      {grouped.map(([assetId, list]) => (
        <Suspense key={assetId} fallback={null}>
          <InstancedGltfAssetGroup assetId={assetId} instances={list} biome={biome} />
        </Suspense>
      ))}
    </group>
  );
};

/** Constrói um tufo orgânico de 3 lâminas curvas e afiladas (raiz escura -> ponta iluminada). */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const bladeCount = 3;
  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI + (b === 1 ? 0.35 : -0.2);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const offsetX = Math.cos(b * 2.1) * 0.045;
    const offsetZ = Math.sin(b * 2.1) * 0.045;
    const h = 0.34 + (b % 2) * 0.09;
    const lean = 0.08 + b * 0.025;
    const baseW = 0.038;
    const midW = 0.024;

    const baseIdx = positions.length / 3;
    // 5 vértices por lâmina: base esq, base dir, meio esq, meio dir, ponta
    const verts: Array<[number, number, number, number]> = [
      [-baseW, 0, 0, 0.48],
      [baseW, 0, 0, 0.48],
      [-midW, h * 0.52, lean * 0.4, 0.82],
      [midW, h * 0.52, lean * 0.4, 0.82],
      [0, h, lean, 1.12],
    ];

    for (const [lx, ly, lz, shade] of verts) {
      const wx = offsetX + lx * cos - lz * sin;
      const wz = offsetZ + lx * sin + lz * cos;
      positions.push(wx, ly, wz);
      normals.push(-sin * 0.3, 0.9, cos * 0.3);
      colors.push(shade, shade, shade * 0.92);
    }

    indices.push(
      baseIdx + 0, baseIdx + 1, baseIdx + 2,
      baseIdx + 1, baseIdx + 3, baseIdx + 2,
      baseIdx + 2, baseIdx + 3, baseIdx + 4,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function hash2d(ix: number, iz: number, salt: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export const InstancedGrassField: React.FC<{
  terrain: TerrainField;
  center: { x: number; z: number };
  playerRef?: React.MutableRefObject<{ x: number; y: number; z: number }>;
  biome?: BiomeType;
  quality: 'low' | 'medium' | 'high';
}> = ({ terrain, center, playerRef, biome = 'temperate_forest', quality }) => {
  const isSnowy = biome === 'snowy';
  const baseCount = quality === 'high' ? 5200 : quality === 'medium' ? 2200 : 0;
  const count = isSnowy ? Math.floor(baseCount * 0.16) : biome === 'rocky' || biome === 'mountainous' ? Math.floor(baseCount * 0.55) : baseCount;

  const meshRef = useRef<THREE.InstancedMesh>(null);
  const timeUniform = useMemo(() => ({ value: 0 }), []);
  const geo = useMemo(() => createGrassTuftGeometry(), []);

  const mat = useMemo(() => {
    const baseHex =
      biome === 'snowy'
        ? '#b8b6a6'
        : biome === 'coast'
          ? '#75884a'
          : biome === 'swamp' || biome === 'blighted'
            ? '#4d5f34'
            : biome === 'plains'
              ? '#6c843c'
              : '#4f7633';
    const m = new THREE.MeshStandardMaterial({
      color: baseHex,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.02,
      vertexColors: true,
    });
    m.customProgramCacheKey = () => `grass-tuft-v3-${biome}`;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uGrassTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uGrassTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #else
            vec3 instPos = vec3(0.0);
          #endif
          float sway = sin(uGrassTime * 1.7 + instPos.x * 0.45 + instPos.z * 0.35) * 0.055 * ( position.y * position.y * 4.0 );
          transformed.x += sway;
          transformed.z += sway * 0.6;`,
        );
    };
    return m;
  }, [biome, timeUniform]);

  const [anchor, setAnchor] = useState(() => ({
    x: Math.round(center.x / 6) * 6,
    z: Math.round(center.z / 6) * 6,
  }));

  useFrame((_, delta) => {
    timeUniform.value += delta;
    if (playerRef) {
      const nx = Math.round(playerRef.current.x / 6) * 6;
      const nz = Math.round(playerRef.current.z / 6) * 6;
      if (nx !== anchor.x || nz !== anchor.z) {
        setAnchor({ x: nx, z: nz });
      }
    }
  });

  useEffect(() => {
    if (!meshRef.current || count === 0) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const radius = 26;
    const step = Math.max(0.42, (radius * 2) / Math.sqrt(count * 1.7));
    let placed = 0;

    for (let gx = anchor.x - radius; gx <= anchor.x + radius && placed < count; gx += step) {
      for (let gz = anchor.z - radius; gz <= anchor.z + radius && placed < count; gz += step) {
        const ix = Math.round(gx * 10);
        const iz = Math.round(gz * 10);
        const jx = (hash2d(ix, iz, 1) - 0.5) * step * 1.35;
        const jz = (hash2d(ix, iz, 2) - 0.5) * step * 1.35;
        const x = gx + jx;
        const z = gz + jz;
        if ((x - anchor.x) ** 2 + (z - anchor.z) ** 2 > radius * radius) continue;

        // Agrupamento orgânico em manchas naturais (sem espiral ou grade visível)
        const patch = Math.sin(x * 0.16) * Math.cos(z * 0.15) * 0.5 + 0.5;
        const densityRoll = hash2d(ix, iz, 3);
        if (isSnowy ? patch < 0.65 || densityRoll > 0.45 : densityRoll > 0.32 + patch * 0.65) continue;

        const sample = terrain.sampleAt(x, z);
        if (sample.surface !== 'natural') continue;
        if (sample.slope > (isSnowy ? 0.28 : 0.38)) continue;

        const rot = hash2d(ix, iz, 4) * Math.PI * 2;
        const sc = (0.75 + patch * 0.55) * (0.8 + hash2d(ix, iz, 5) * 0.45);
        dummy.position.set(x, sample.height - 0.02, z);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(placed, dummy.matrix);

        const tintVar = 0.86 + hash2d(ix, iz, 6) * 0.28;
        if (isSnowy) {
          color.setRGB(tintVar * 1.02, tintVar * 1.02, tintVar * 1.06);
        } else {
          color.setRGB(tintVar * (0.95 + patch * 0.1), tintVar, tintVar * 0.88);
        }
        meshRef.current.setColorAt(placed, color);
        placed++;
      }
    }

    meshRef.current.count = placed;
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    meshRef.current.computeBoundingSphere();
  }, [terrain, anchor.x, anchor.z, count, isSnowy]);

  if (count === 0) return null;
  return <instancedMesh ref={meshRef} args={[geo, mat, count]} receiveShadow frustumCulled />;
};
