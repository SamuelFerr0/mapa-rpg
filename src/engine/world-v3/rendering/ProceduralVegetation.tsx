import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { VegetationInstance } from '../schemas/LocationDefinition.schema';
import type { TerrainField } from '../terrain/TerrainField';

/**
 * Vegetação viva procedural instanciada (InstancedMesh): zero clones por planta.
 * Usada como fallback de alta performance quando modelos externos CC0 de árvore viva não estão no bundle.
 */
export const InstancedProceduralVegetation: React.FC<{
  vegetation: VegetationInstance[];
}> = ({ vegetation }) => {
  const { trees, shrubs } = useMemo(() => {
    const t: VegetationInstance[] = [];
    const s: VegetationInstance[] = [];
    for (const v of vegetation) {
      if (v.kind === 'tree_old' || v.kind === 'tree_young') t.push(v);
      else if (v.kind === 'shrub' || v.kind === 'fern') s.push(v);
    }
    return { trees: t, shrubs: s };
  }, [vegetation]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);

  const trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.18, 0.34, 3.6, 7), []);
  const canopyGeo = useMemo(() => new THREE.IcosahedronGeometry(1.9, 1), []);
  const shrubGeo = useMemo(() => new THREE.DodecahedronGeometry(0.75, 0), []);

  const trunkMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5b4029', roughness: 0.94 }), []);
  const canopyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f6b2e', roughness: 0.88 }), []);
  const shrubMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4d7a36', roughness: 0.9 }), []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    if (trunkRef.current && canopyRef.current) {
      trees.forEach((v, i) => {
        const sc = Math.max(0.6, Math.min(2.0, v.scale));
        dummy.position.set(v.position.x, v.position.y + 1.8 * sc, v.position.z);
        dummy.rotation.set(0, v.rotationY, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(v.position.x, v.position.y + 4.0 * sc, v.position.z);
        dummy.scale.set(sc * (v.kind === 'tree_old' ? 1.15 : 0.9), sc * (v.kind === 'tree_old' ? 1.0 : 1.25), sc * (v.kind === 'tree_old' ? 1.15 : 0.9));
        dummy.updateMatrix();
        canopyRef.current!.setMatrixAt(i, dummy.matrix);

        const hueShift = ((i * 37) % 10) / 100;
        color.setHSL(0.28 + hueShift * 0.5, 0.36, 0.28 + hueShift * 0.4);
        canopyRef.current!.setColorAt(i, color);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
    }

    if (shrubRef.current) {
      shrubs.forEach((v, i) => {
        const sc = Math.max(0.5, Math.min(1.6, v.scale));
        dummy.position.set(v.position.x, v.position.y + 0.4 * sc, v.position.z);
        dummy.rotation.set(0, v.rotationY, 0);
        dummy.scale.set(sc * 1.1, sc * 0.85, sc * 1.1);
        dummy.updateMatrix();
        shrubRef.current!.setMatrixAt(i, dummy.matrix);
      });
      shrubRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [trees, shrubs]);

  return (
    <group name="procedural-instanced-vegetation">
      {trees.length > 0 && (
        <>
          <instancedMesh ref={trunkRef} args={[trunkGeo, trunkMat, trees.length]} castShadow receiveShadow />
          <instancedMesh ref={canopyRef} args={[canopyGeo, canopyMat, trees.length]} castShadow receiveShadow />
        </>
      )}
      {shrubs.length > 0 && (
        <instancedMesh ref={shrubRef} args={[shrubGeo, shrubMat, shrubs.length]} castShadow receiveShadow />
      )}
    </group>
  );
};

export const InstancedGrassField: React.FC<{
  terrain: TerrainField;
  center: { x: number; z: number };
  quality: 'low' | 'medium' | 'high';
}> = ({ terrain, center, quality }) => {
  const count = quality === 'high' ? 4500 : quality === 'medium' ? 1800 : 0;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.PlaneGeometry(0.14, 0.55), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#567d38', side: THREE.DoubleSide, roughness: 0.92 }), []);

  // Recicla a posição apenas quando o jogador anda > 4 m
  const anchorX = Math.round(center.x / 4) * 4;
  const anchorZ = Math.round(center.z / 4) * 4;

  useEffect(() => {
    if (!meshRef.current || count === 0) return;
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < count * 2 && placed < count; i++) {
      const a = (i * 2.3999632) % (Math.PI * 2);
      const r = Math.sqrt((i % 1000) / 1000) * 24;
      const x = anchorX + Math.cos(a) * r;
      const z = anchorZ + Math.sin(a) * r;
      if (terrain.sampleAt(x, z).surface !== 'natural') continue;
      const y = terrain.heightAt(x, z);
      dummy.position.set(x, y + 0.24, z);
      dummy.rotation.set(0, a, ((i % 7) - 3) * 0.05);
      const sc = 0.7 + ((i * 13) % 10) * 0.06;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(placed, dummy.matrix);
      placed += 1;
    }
    meshRef.current.count = placed;
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [terrain, anchorX, anchorZ, count]);

  if (count === 0) return null;
  return <instancedMesh ref={meshRef} args={[geo, mat, count]} receiveShadow />;
};
