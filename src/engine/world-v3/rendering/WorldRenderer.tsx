import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Sky, useGLTF } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { BuildingRenderer } from './BuildingRenderer';
import { getPBRMaterial } from './PBRMaterialLibrary';
import { buildRibbonGeometry } from './RibbonGeometry';
import { TerrainRenderer } from './TerrainRenderer';

const LIGHT_EMITTING_ASSETS = new Set([
  'street_lamp_01',
  'lantern_01',
  'chandelier_01',
  'chandelier_02',
  'chandelier_03',
  'barrel_stove',
]);

const VegetationMesh: React.FC<{ assetId: string; position: [number, number, number]; rotationY: number; scale: number }> = ({
  assetId,
  position,
  rotationY,
  scale,
}) => {
  const meta = ASSET_REGISTRY[assetId];
  if (!meta) return null;
  const { scene } = useGLTF(meta.file);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return (
    <primitive
      object={cloned}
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
  const isNightOrDusk =
    location.atmosphere.sunIntensity < 0.55 ||
    location.atmosphere.timeOfDay === 'night' ||
    location.atmosphere.timeOfDay === 'dusk';

  const biomeProfile = useMemo(() => getBiomeProfile(location.biome), [location.biome]);

  const roadMeshes = useMemo(() => {
    return location.roads.map((road) => {
      const geom = buildRibbonGeometry(road.points, road.width, 48, 0.08, 4);
      let matId = biomeProfile.roadMaterial;
      if (road.kind === 'bridge') matId = 'wood_planks';
      else if (road.kind === 'trail') matId = 'mud_cracked_dry_03';
      const material = getPBRMaterial(matId, { repeatX: 1, repeatY: 1, roughness: 0.9 });
      return { id: road.id, geom, material };
    });
  }, [location.roads, biomeProfile.roadMaterial]);

  const waterMeshes = useMemo(() => {
    return location.waterBodies.map((w) => {
      const geom = buildRibbonGeometry(w.points, w.width, 48, 0.04, 6);
      return { id: w.id, geom };
    });
  }, [location.waterBodies]);

  const localizedLights = useMemo(() => {
    const lights: Array<{ id: string; position: [number, number, number]; color: string; intensity: number; distance: number }> = [];
    for (const b of location.buildings) {
      for (const f of b.floors) {
        for (const r of f.rooms) {
          for (const item of r.furniture) {
            if (LIGHT_EMITTING_ASSETS.has(item.assetId)) {
              lights.push({
                id: `light-${b.id}-${item.id}`,
                position: [
                  b.position.x + item.position.x,
                  b.position.y + b.foundationHeight + f.elevationY + item.position.y + 1.2,
                  b.position.z + item.position.z,
                ],
                color: item.assetId === 'barrel_stove' ? '#ff7b33' : '#ffd28a',
                intensity: isNightOrDusk ? 4.5 : 1.8,
                distance: 14,
              });
            }
          }
        }
      }
    }
    return lights.slice(0, 12);
  }, [location.buildings, isNightOrDusk]);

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
        <hemisphereLight
          args={[location.atmosphere.sunColor, biomeProfile.groundColor, isNightOrDusk ? 0.35 : 0.65]}
        />
        <ambientLight color={location.atmosphere.ambientColor} intensity={location.atmosphere.ambientIntensity} />
        <directionalLight
          castShadow
          color={location.atmosphere.sunColor}
          intensity={location.atmosphere.sunIntensity}
          position={[location.atmosphere.sunPosition.x, location.atmosphere.sunPosition.y, location.atmosphere.sunPosition.z]}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0005}
          shadow-camera-left={-80}
          shadow-camera-right={80}
          shadow-camera-top={80}
          shadow-camera-bottom={-80}
        />
        {!isInterior && (
          <Sky sunPosition={[location.atmosphere.sunPosition.x, location.atmosphere.sunPosition.y, location.atmosphere.sunPosition.z]} />
        )}

        {localizedLights.map((l) => (
          <pointLight
            key={l.id}
            position={l.position}
            color={l.color}
            intensity={l.intensity}
            distance={l.distance}
            decay={2}
          />
        ))}

        <Physics gravity={[0, -9.81, 0]}>
          {!isInterior && <TerrainRenderer location={location} />}

          {location.buildings.map((b) => (
            <BuildingRenderer key={b.id} building={b} hideRoof={isInterior} isNightOrDusk={isNightOrDusk} />
          ))}
        </Physics>

        {/* Roads & Bridges */}
        {roadMeshes.map((r) => (
          <mesh key={r.id} geometry={r.geom} material={r.material} receiveShadow />
        ))}

        {/* Water Bodies */}
        {waterMeshes.map((w) => (
          <mesh key={w.id} geometry={w.geom} receiveShadow>
            <meshStandardMaterial color="#1f5f7a" roughness={0.14} metalness={0.28} transparent opacity={0.86} />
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
