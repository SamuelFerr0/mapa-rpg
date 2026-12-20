import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Sky, useGLTF } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import CharacterAvatar from '@/components/game/CharacterAvatar';
import {
  computeRelativeMoveVector,
  type CameraGroundBasis,
} from '@/lib/camera-movement';
import type { Character } from '@/types';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import { resolvePlayerMove } from '../core/WorldNavigation';
import type { LocationDefinition, NpcPlacement, PointOfInterest } from '../schemas/LocationDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { TerrainField } from '../terrain/TerrainField';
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
  playerCharacter?: Character;
  playerPosition?: { x: number; y: number; z: number };
  onPlayerMove?: (pos: { x: number; y: number; z: number }) => void;
  npcs?: NpcPlacement[];
  selectedNpcId?: string | null;
  onNpcClick?: (npc: NpcPlacement) => void;
  onPoiClick?: (poi: PointOfInterest) => void;
  cameraBasisRef?: React.MutableRefObject<CameraGroundBasis>;
  cameraKeyboardEnabled?: boolean;
  quality?: 'low' | 'medium' | 'high';
}

const CameraBasisAndKeyboardController: React.FC<{
  location: LocationDefinition;
  terrain: TerrainField;
  playerPos: { x: number; y: number; z: number };
  onPlayerMove?: (pos: { x: number; y: number; z: number }) => void;
  cameraBasisRef?: React.MutableRefObject<CameraGroundBasis>;
  cameraKeyboardEnabled?: boolean;
}> = ({ location, terrain, playerPos, onPlayerMove, cameraBasisRef, cameraKeyboardEnabled = false }) => {
  const { camera } = useThree();
  const keysRef = useRef<Set<string>>(new Set());
  const posRef = useRef(playerPos);
  posRef.current = playerPos;

  useEffect(() => {
    if (!cameraKeyboardEnabled) return;
    const onDown = (e: KeyboardEvent) => keysRef.current.add(e.key.toLowerCase());
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [cameraKeyboardEnabled]);

  useFrame((_, delta) => {
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const fLen = Math.hypot(dir.x, dir.z) || 1;
    const fx = dir.x / fLen;
    const fz = dir.z / fLen;
    const basis: CameraGroundBasis = { forward: { x: fx, z: fz }, right: { x: -fz, z: fx }, azimuth: Math.atan2(fx, fz) };
    if (cameraBasisRef) {
      cameraBasisRef.current = basis;
    }
    if (!cameraKeyboardEnabled || !onPlayerMove || keysRef.current.size === 0) return;

    let forwardInput = 0;
    let rightInput = 0;
    if (keysRef.current.has('w') || keysRef.current.has('arrowup')) forwardInput += 1;
    if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) forwardInput -= 1;
    if (keysRef.current.has('d') || keysRef.current.has('arrowright')) rightInput += 1;
    if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) rightInput -= 1;
    if (forwardInput === 0 && rightInput === 0) return;

    const step = Math.min(0.25, delta * 7.5);
    const vec = computeRelativeMoveVector({ forward: forwardInput, right: rightInput }, basis, step);
    const next = resolvePlayerMove(
      posRef.current,
      { x: posRef.current.x + vec.dx, z: posRef.current.z + vec.dz },
      location,
      terrain,
    );
    if (next.x !== posRef.current.x || next.z !== posRef.current.z) {
      onPlayerMove(next);
    }
  });

  return null;
};

export const WorldRenderer: React.FC<WorldRendererProps> = ({
  location,
  className,
  playerCharacter,
  playerPosition,
  onPlayerMove,
  npcs,
  selectedNpcId,
  onNpcClick,
  onPoiClick,
  cameraBasisRef,
  cameraKeyboardEnabled = false,
  quality = 'medium',
}) => {
  const isInterior = location.scope === 'interior';
  const isNightOrDusk =
    location.atmosphere.sunIntensity < 0.55 ||
    location.atmosphere.timeOfDay === 'night' ||
    location.atmosphere.timeOfDay === 'dusk';

  const biomeProfile = useMemo(() => getBiomeProfile(location.biome), [location.biome]);

  const roadMeshes = useMemo(() => {
    return location.roads.map((road) => {
      const geom = buildRibbonGeometry(road.points, road.width, Math.max(48, road.points.length), 0.04, 4);
      let matId = biomeProfile.roadMaterial;
      if (road.kind === 'bridge') matId = 'wood_planks';
      else if (road.kind === 'trail') matId = 'mud_cracked_dry_03';
      const material = getPBRMaterial(matId, { repeatX: 1, repeatY: 1, roughness: 0.9 });
      material.polygonOffset = true;
      material.polygonOffsetFactor = -1;
      material.polygonOffsetUnits = -1;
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

  const terrain = useMemo(
    () => new TerrainField(location.seed, location.biome, location.terrainModifiers ?? []),
    [location.seed, location.biome, location.terrainModifiers],
  );

  const effectivePlayerPos = useMemo(() => {
    const raw = playerPosition ?? location.spawnPoint;
    const y = isInterior ? 0.05 : terrain.heightAt(raw.x, raw.z);
    return { x: raw.x, y, z: raw.z };
  }, [playerPosition, location.spawnPoint, isInterior, terrain]);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onPlayerMove) return;
    e.stopPropagation();
    const next = resolvePlayerMove(
      effectivePlayerPos,
      { x: e.point.x, z: e.point.z },
      location,
      terrain,
    );
    onPlayerMove(next);
  };

  const activeNpcs = npcs ?? location.npcs ?? [];
  const clickablePois = useMemo(() => {
    const list = location.pointsOfInterest.filter((p) => p.kind === 'building_entrance');
    if (isInterior && location.parentLocationId) {
      list.push({
        id: 'poi-interior-exit',
        name: 'Sair para o exterior',
        kind: 'building_entrance',
        position: { x: 0, y: 0.1, z: 6 },
        linkedLocationId: location.parentLocationId,
        description: 'Voltar para o exterior',
      });
    }
    return list;
  }, [location.pointsOfInterest, isInterior, location.parentLocationId]);

  return (
    <div className={className ?? 'w-full h-full'}>
      <Canvas shadows dpr={quality === 'low' ? [1, 1] : [1, 2]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}>
        <PerspectiveCamera
          makeDefault
          fov={60}
          near={0.2}
          far={600}
          position={[effectivePlayerPos.x + 14, effectivePlayerPos.y + 12, effectivePlayerPos.z + 18]}
        />
        <OrbitControls
          target={[effectivePlayerPos.x, effectivePlayerPos.y + 1.0, effectivePlayerPos.z]}
          minPolarAngle={0.25}
          maxPolarAngle={Math.PI * 0.44}
          minDistance={5}
          maxDistance={45}
        />
        <CameraBasisAndKeyboardController
          location={location}
          terrain={terrain}
          playerPos={effectivePlayerPos}
          onPlayerMove={onPlayerMove}
          cameraBasisRef={cameraBasisRef}
          cameraKeyboardEnabled={cameraKeyboardEnabled}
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
          position={[
            effectivePlayerPos.x + location.atmosphere.sunPosition.x,
            effectivePlayerPos.y + location.atmosphere.sunPosition.y,
            effectivePlayerPos.z + location.atmosphere.sunPosition.z,
          ]}
          shadow-mapSize={quality === 'high' ? [2048, 2048] : quality === 'medium' ? [1024, 1024] : [512, 512]}
          shadow-bias={-0.0005}
          shadow-camera-left={-60}
          shadow-camera-right={60}
          shadow-camera-top={60}
          shadow-camera-bottom={-60}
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
          {!isInterior ? (
            <group onClick={handleFloorClick}>
              <TerrainRenderer location={location} />
            </group>
          ) : (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} onClick={handleFloorClick} visible={false}>
              <planeGeometry args={[location.bounds.width, location.bounds.depth]} />
              <meshBasicMaterial />
            </mesh>
          )}

          {location.buildings.map((b) => (
            <BuildingRenderer key={b.id} building={b} hideRoof={isInterior} isNightOrDusk={isNightOrDusk} />
          ))}
        </Physics>

        {/* Player Character */}
        {playerCharacter && (
          <CharacterAvatar
            character={{
              ...playerCharacter,
              position: { x: effectivePlayerPos.x, y: effectivePlayerPos.y, z: effectivePlayerPos.z },
            }}
          />
        )}

        {/* NPCs */}
        {activeNpcs.map((npc) => {
          const ny = isInterior ? 0.05 : terrain.heightAt(npc.position.x, npc.position.z);
          return (
            <group key={npc.id} onClick={() => onNpcClick?.(npc)}>
              {selectedNpcId === npc.id && (
                <mesh position={[npc.position.x, ny + 0.04, npc.position.z]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.5, 0.7, 24]} />
                  <meshBasicMaterial color="#fbbf24" />
                </mesh>
              )}
              <CharacterAvatar
                character={{
                  id: npc.id,
                  name: npc.name,
                  is_npc: true,
                  owner_id: 'npc',
                  rotation: { x: 0, y: 0, z: 0 },
                  attributes: {},
                  inventory: [],
                  is_visible: true,
                  created_at: '',
                  updated_at: '',
                  position: { x: npc.position.x, y: ny, z: npc.position.z },
                }}
              />
            </group>
          );
        })}

        {/* Clickable POIs (Doors / Exits) */}
        {clickablePois.map((poi) => {
          const py = isInterior ? 0.6 : terrain.heightAt(poi.position.x, poi.position.z) + 0.6;
          return (
            <mesh
              key={poi.id}
              position={[poi.position.x, py, poi.position.z]}
              onClick={(e) => {
                e.stopPropagation();
                onPoiClick?.(poi);
              }}
            >
              <octahedronGeometry args={[0.45, 0]} />
              <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.6} />
            </mesh>
          );
        })}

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
