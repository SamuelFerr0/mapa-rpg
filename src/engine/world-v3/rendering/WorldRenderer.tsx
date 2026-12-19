import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Sky, useGLTF } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { BuildingRenderer } from './BuildingRenderer';
import { TerrainRenderer } from './TerrainRenderer';

const VegetationMesh: React.FC<{ assetId: string; position: [number, number, number]; rotationY: number; scale: number }> = ({
  assetId,
  position,
  rotationY,
  scale,
}) => {
  const meta = ASSET_REGISTRY[assetId];
  if (!meta) return null;
  const { scene } = useGLTF(meta.file);
  return (
    <primitive
      object={scene.clone()}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale * meta.scale}
      castShadow
      receiveShadow
    />
  );
};

interface WorldRendererProps {
  location: LocationDefinition;
  className?: string;
}

export const WorldRenderer: React.FC<WorldRendererProps> = ({ location, className }) => {
  const isInterior = location.scope === 'interior';

  const roadGeometries = useMemo(() => {
    return location.roads.map((road) => {
      const curve = new THREE.CatmullRomCurve3(
        road.points.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      );
      const geom = new THREE.TubeGeometry(curve, 32, road.width * 0.45, 6, false);
      geom.scale(1, 0.08, 1);
      return { id: road.id, kind: road.kind, geom };
    });
  }, [location.roads]);

  const waterGeometries = useMemo(() => {
    return location.waterBodies.map((w) => {
      const curve = new THREE.CatmullRomCurve3(
        w.points.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      );
      const geom = new THREE.TubeGeometry(curve, 32, w.width * 0.5, 6, false);
      geom.scale(1, 0.05, 1);
      return { id: w.id, geom };
    });
  }, [location.waterBodies]);

  return (
    <div className={className ?? 'w-full h-full'}>
      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera
          makeDefault
          fov={60}
          near={0.2}
          far={600}
          position={[location.spawnPoint.x + 18, location.spawnPoint.y + 14, location.spawnPoint.z + 22]}
        />
        <OrbitControls
          target={[location.spawnPoint.x, location.spawnPoint.y + 1, location.spawnPoint.z]}
          maxPolarAngle={Math.PI * 0.48}
          minDistance={4}
          maxDistance={140}
        />

        <fogExp2 attach="fog" args={[location.atmosphere.fogColor, location.atmosphere.fogDensity]} />
        <ambientLight color={location.atmosphere.ambientColor} intensity={location.atmosphere.ambientIntensity} />
        <directionalLight
          castShadow
          color={location.atmosphere.sunColor}
          intensity={location.atmosphere.sunIntensity}
          position={[location.atmosphere.sunPosition.x, location.atmosphere.sunPosition.y, location.atmosphere.sunPosition.z]}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-80}
          shadow-camera-right={80}
          shadow-camera-top={80}
          shadow-camera-bottom={-80}
        />
        {!isInterior && <Sky sunPosition={[location.atmosphere.sunPosition.x, location.atmosphere.sunPosition.y, location.atmosphere.sunPosition.z]} />}

        <Physics gravity={[0, -9.81, 0]}>
          {!isInterior && <TerrainRenderer location={location} />}

          {location.buildings.map((b) => (
            <BuildingRenderer key={b.id} building={b} hideRoof={isInterior} />
          ))}
        </Physics>

        {/* Roads & Bridges */}
        {roadGeometries.map((r) => (
          <mesh key={r.id} geometry={r.geom} receiveShadow>
            <meshStandardMaterial color={r.kind === 'bridge' ? '#6b4c35' : '#6c655c'} roughness={0.95} />
          </mesh>
        ))}

        {/* Water Bodies */}
        {waterGeometries.map((w) => (
          <mesh key={w.id} geometry={w.geom} receiveShadow>
            <meshStandardMaterial color="#2c6f8a" roughness={0.18} metalness={0.15} transparent opacity={0.86} />
          </mesh>
        ))}

        {/* Vegetation */}
        <Suspense fallback={null}>
          {location.vegetation.map((v) => (
            <VegetationMesh
              key={v.id}
              assetId={v.assetId}
              position={[v.position.x, v.position.y, v.position.z]}
              rotationY={v.rotationY}
              scale={v.scale}
            />
          ))}
        </Suspense>
      </Canvas>
    </div>
  );
};
