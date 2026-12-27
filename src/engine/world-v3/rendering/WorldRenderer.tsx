import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, PerspectiveCamera, Sky } from '@react-three/drei';
import CharacterAvatar from '@/components/game/CharacterAvatar';
import {
  computeRelativeMoveVector,
  smoothAngleLerp,
  type CameraGroundBasis,
} from '@/lib/camera-movement';
import type { Character } from '@/types';
import { getStyleProfile } from '../architecture/ArchitecturalStyles';
import { FLOOR_SLAB_THICKNESS, getBuildingGeometry } from '../architecture/BuildingGeometry';
import { getBuildingDoor, localToWorld, surfaceAt } from '../core/CollisionWorld';
import { poseAt, resolvePlayerMove, type PlayerPose } from '../core/WorldNavigation';
import type { LocationDefinition, NpcPlacement, PointOfInterest } from '../schemas/LocationDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { TerrainField } from '../terrain/TerrainField';
import { BuildingRenderer } from './BuildingRenderer';
import { getPBRMaterial } from './PBRMaterialLibrary';
import { buildRibbonGeometry } from './RibbonGeometry';
import { TerrainRenderer } from './TerrainRenderer';
import { InstancedGrassField, InstancedProceduralVegetation } from './ProceduralVegetation';
import { ProceduralPropMesh } from './ProceduralProps';

const LIGHT_EMITTING_ASSETS = new Set([
  'street_lamp_01',
  'lantern_01',
  'chandelier_01',
  'chandelier_02',
  'chandelier_03',
  'barrel_stove',
]);

const WALK_SPEED = 4.2;
const RUN_SPEED = 7.0;
const REPORT_INTERVAL = 0.5;
const INTERIOR_LIGHT_SLOTS = 6;

type Vec3 = { x: number; y: number; z: number };

interface WorldRendererProps {
  location: LocationDefinition;
  className?: string;
  playerCharacter?: Character;
  playerPosition?: Vec3;
  /** chamado ao parar, a cada 500 ms andando e ao trocar de local (nunca a cada frame) */
  onPlayerMove?: (pos: Vec3) => void;
  npcs?: NpcPlacement[];
  selectedNpcId?: string | null;
  onNpcClick?: (npc: NpcPlacement) => void;
  /** só para POIs que levam a OUTRO local (saída de interior); portas do próprio local são só andar */
  onPoiClick?: (poi: PointOfInterest) => void;
  cameraBasisRef?: React.MutableRefObject<CameraGroundBasis>;
  cameraKeyboardEnabled?: boolean;
  quality?: 'low' | 'medium' | 'high';
}

interface InsideState {
  buildingId: string;
  floor: number;
}

/** Controla jogador, teclado, clique para andar, câmera que acompanha e entrada/saída dos prédios. */
const PlayerController: React.FC<{
  location: LocationDefinition;
  terrain: TerrainField;
  startPos: Vec3;
  propPos?: Vec3;
  avatarRef: React.RefObject<THREE.Group | null>;
  playerRef: React.MutableRefObject<Vec3>;
  moveQueueRef: React.MutableRefObject<Array<{ x: number; z: number }>>;
  onPlayerMove?: (pos: Vec3) => void;
  onInsideChange: (inside: InsideState | null) => void;
  exitPois: PointOfInterest[];
  onExitPoi?: (poi: PointOfInterest) => void;
  cameraBasisRef?: React.MutableRefObject<CameraGroundBasis>;
  keyboardEnabled: boolean;
}> = ({
  location,
  terrain,
  startPos,
  propPos,
  avatarRef,
  playerRef,
  moveQueueRef,
  onPlayerMove,
  onInsideChange,
  exitPois,
  onExitPoi,
  cameraBasisRef,
  keyboardEnabled,
}) => {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const keysRef = useRef<Set<string>>(new Set());
  const poseRef = useRef<PlayerPose>({ x: startPos.x, y: startPos.y, z: startPos.z, floor: 0, buildingId: null });
  const initKey = useRef('');
  const lastReported = useRef<Vec3>({ ...startPos });
  const sinceReport = useRef(0);
  const dirty = useRef(false);
  const wasMoving = useRef(false);
  const facing = useRef(0);
  const stuckFrames = useRef(0);
  const exitCooldown = useRef(2.0);
  const insideRef = useRef<InsideState | null>(null);
  const propRef = useRef(propPos);
  propRef.current = propPos;
  const callbacks = useRef({ onPlayerMove, onInsideChange, onExitPoi });
  callbacks.current = { onPlayerMove, onInsideChange, onExitPoi };

  // teclado (ignora campos de texto e atalhos; limpa as teclas ao perder o foco)
  useEffect(() => {
    if (!keyboardEnabled) return;
    const relevant = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el || !el.tagName) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };
    const onDown = (e: KeyboardEvent) => {
      if (!relevant.has(e.code) || typing(e.target) || e.ctrlKey || e.altKey || e.metaKey) return;
      keysRef.current.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const clear = () => keysRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
      keysRef.current.clear();
    };
  }, [keyboardEnabled]);

  const placeAvatar = () => {
    const p = poseRef.current;
    playerRef.current = { x: p.x, y: p.y, z: p.z };
    if (avatarRef.current) avatarRef.current.position.set(p.x, p.y, p.z);
  };

  const syncInside = (pose: PlayerPose) => {
    const next: InsideState | null = pose.buildingId ? { buildingId: pose.buildingId, floor: pose.floor } : null;
    const prev = insideRef.current;
    if ((prev?.buildingId ?? null) !== (next?.buildingId ?? null) || (prev?.floor ?? -1) !== (next?.floor ?? -1)) {
      insideRef.current = next;
      callbacks.current.onInsideChange(next);
    }
  };

  useFrame((_, deltaRaw) => {
    const delta = Math.min(deltaRaw, 0.1);

    // inicialização / troca de local: posiciona jogador e câmera
    if (initKey.current !== location.id) {
      if (!controls) return;
      const p = poseAt(startPos, location, terrain);
      poseRef.current = p;
      lastReported.current = { x: p.x, y: p.y, z: p.z };
      moveQueueRef.current = [];
      insideRef.current = null;
      camera.position.set(p.x + 14, p.y + 12, p.z + 18);
      controls.target.set(p.x, p.y + 1.0, p.z);
      controls.update();
      placeAvatar();
      syncInside(p);
      initKey.current = location.id;
      exitCooldown.current = 2.0;
    }

    // posição alterada de fora (Mestre, botões): teleporta
    const ext = propRef.current;
    if (ext && Math.hypot(ext.x - lastReported.current.x, ext.z - lastReported.current.z) > 0.05) {
      const p = poseAt(ext, location, terrain);
      const dx = p.x - poseRef.current.x;
      const dy = p.y - poseRef.current.y;
      const dz = p.z - poseRef.current.z;
      poseRef.current = p;
      lastReported.current = { x: p.x, y: p.y, z: p.z };
      camera.position.add(new THREE.Vector3(dx, dy, dz));
      controls?.target.set(p.x, p.y + 1.0, p.z);
      placeAvatar();
      syncInside(p);
    }

    // base da câmera (para o D-pad e o WASD relativos à câmera)
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const fLen = Math.hypot(dir.x, dir.z) || 1;
    const fx = dir.x / fLen;
    const fz = dir.z / fLen;
    const basis: CameraGroundBasis = { forward: { x: fx, z: fz }, right: { x: -fz, z: fx }, azimuth: Math.atan2(fx, fz) };
    if (cameraBasisRef) cameraBasisRef.current = basis;

    // entrada do usuário
    let forwardInput = 0;
    let rightInput = 0;
    const keys = keysRef.current;
    if (keyboardEnabled && keys.size > 0) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) rightInput += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) rightInput -= 1;
    }
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = running ? RUN_SPEED : WALK_SPEED;
    const cur = poseRef.current;

    let dx = 0;
    let dz = 0;
    let rotY: number | null = null;
    if (forwardInput !== 0 || rightInput !== 0) {
      moveQueueRef.current = []; // teclado cancela o "andar até o ponto"
      const v = computeRelativeMoveVector({ forward: forwardInput, right: rightInput }, basis, speed * delta);
      dx = v.dx;
      dz = v.dz;
      rotY = v.rotationY;
    } else if (moveQueueRef.current.length > 0) {
      const t = moveQueueRef.current[0];
      const tx = t.x - cur.x;
      const tz = t.z - cur.z;
      const dist = Math.hypot(tx, tz);
      if (dist < 0.25) {
        moveQueueRef.current.shift();
        stuckFrames.current = 0;
      } else {
        const step = Math.min(dist, speed * delta);
        dx = (tx / dist) * step;
        dz = (tz / dist) * step;
        rotY = Math.atan2(tx, tz);
      }
    }

    const intended = Math.hypot(dx, dz);
    if (intended > 1e-5) {
      const next = resolvePlayerMove(cur, { x: cur.x + dx, z: cur.z + dz }, location, terrain, {
        buildingId: cur.buildingId,
        floor: cur.floor,
      });
      const moved = Math.hypot(next.x - cur.x, next.z - cur.z);
      // andando até um ponto e preso numa parede: desiste depois de alguns frames
      if (moveQueueRef.current.length > 0 && forwardInput === 0 && rightInput === 0) {
        if (moved < intended * 0.15) {
          stuckFrames.current += 1;
          if (stuckFrames.current > 12) {
            moveQueueRef.current = [];
            stuckFrames.current = 0;
          }
        } else {
          stuckFrames.current = 0;
        }
      }
      const ddx = next.x - cur.x;
      const ddy = next.y - cur.y;
      const ddz = next.z - cur.z;
      poseRef.current = next;
      camera.position.x += ddx;
      camera.position.y += ddy;
      camera.position.z += ddz;
      controls?.target.set(next.x, next.y + 1.0, next.z);
      placeAvatar();
      syncInside(next);
      dirty.current = true;
      wasMoving.current = true;
      sinceReport.current += delta;
      if (rotY !== null) facing.current = smoothAngleLerp(facing.current, rotY, Math.min(1, delta * 14));
      if (avatarRef.current) avatarRef.current.rotation.y = facing.current;
    } else if (wasMoving.current) {
      // parou: salva a posição
      wasMoving.current = false;
      const p = poseRef.current;
      callbacks.current.onPlayerMove?.({ x: p.x, y: p.y, z: p.z });
      lastReported.current = { x: p.x, y: p.y, z: p.z };
      dirty.current = false;
      sinceReport.current = 0;
    }

    // relatório periódico enquanto anda (nunca por frame)
    if (wasMoving.current && sinceReport.current >= REPORT_INTERVAL) {
      const p = poseRef.current;
      callbacks.current.onPlayerMove?.({ x: p.x, y: p.y, z: p.z });
      lastReported.current = { x: p.x, y: p.y, z: p.z };
      dirty.current = false;
      sinceReport.current = 0;
    }

    // POIs que levam a outro local (saída de interior): dispara ao chegar perto
    exitCooldown.current = Math.max(0, exitCooldown.current - delta);
    if (exitCooldown.current === 0 && exitPois.length > 0) {
      const p = poseRef.current;
      for (const poi of exitPois) {
        if (Math.hypot(poi.position.x - p.x, poi.position.z - p.z) < 1.3) {
          exitCooldown.current = 4.0;
          callbacks.current.onExitPoi?.(poi);
          break;
        }
      }
    }
  });

  return null;
};

const ExposureController: React.FC<{ exposure: number }> = ({ exposure }) => {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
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
  cameraKeyboardEnabled = true,
  quality = 'medium',
}) => {
  const isInterior = location.scope === 'interior';
  const isNightOrDusk =
    location.atmosphere.sunIntensity < 0.55 ||
    location.atmosphere.timeOfDay === 'night' ||
    location.atmosphere.timeOfDay === 'dusk';

  const biomeProfile = useMemo(() => getBiomeProfile(location.biome), [location.biome]);
  const [inside, setInside] = useState<InsideState | null>(null);
  const [marker, setMarker] = useState<{ x: number; y: number; z: number } | null>(null);
  const avatarRef = useRef<THREE.Group>(null);
  const playerRef = useRef<Vec3>({ x: 0, y: 0, z: 0 });
  const moveQueueRef = useRef<Array<{ x: number; z: number }>>([]);

  const terrain = useMemo(
    () => new TerrainField(location.seed, location.biome, location.terrainModifiers ?? []),
    [location.seed, location.biome, location.terrainModifiers],
  );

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

  // luzes de objetos (lampiões, lustres...): posição correta mesmo com o prédio girado
  const localizedLights = useMemo(() => {
    const lights: Array<{ id: string; position: [number, number, number]; color: string; intensity: number; distance: number }> = [];
    for (const b of location.buildings) {
      for (const f of b.floors) {
        for (const r of f.rooms) {
          for (const item of r.furniture) {
            // ids do registro têm maiúsculas (Lantern_01, Chandelier_01): compara sem diferenciar
            if (LIGHT_EMITTING_ASSETS.has(item.assetId.toLowerCase())) {
              const w = localToWorld(b, item.position.x, item.position.z);
              lights.push({
                id: `light-${b.id}-${item.id}`,
                position: [w.x, b.position.y + b.foundationHeight + f.elevationY + item.position.y + 1.2, w.z],
                color: item.assetId.toLowerCase() === 'barrel_stove' ? '#ff7b33' : '#ffd28a',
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

  // luzes de teto do prédio onde o jogador está (quantidade fixa de "slots": sem recompilar shaders)
  const insideBuilding = useMemo(
    () => (inside ? location.buildings.find((b) => b.id === inside.buildingId) ?? null : null),
    [inside, location.buildings],
  );
  const ceilingLights = useMemo(() => {
    if (!insideBuilding || !inside) return [] as Array<[number, number, number]>;
    const g = getBuildingGeometry(insideBuilding);
    const fl = g.floors.find((f) => f.floorIndex === inside.floor);
    const def = insideBuilding.floors.find((f) => f.floorIndex === inside.floor);
    if (!fl || !def) return [];
    return def.rooms.map((r) => {
      const w = localToWorld(insideBuilding, r.bounds.x, r.bounds.z);
      return [w.x, insideBuilding.position.y + fl.datumY + FLOOR_SLAB_THICKNESS + Math.min(fl.height - 0.5, 2.9), w.z] as [number, number, number];
    });
  }, [insideBuilding, inside]);
  const coldLight = insideBuilding
    ? ['contemporary', 'industrial', 'abandoned'].includes(getStyleProfile(insideBuilding.style).id)
    : false;

  const startPos = useMemo(() => {
    const raw = playerPosition ?? location.spawnPoint;
    return { x: raw.x, y: raw.y, z: raw.z };
    // só a posição inicial por local; mudanças depois são tratadas pelo controlador
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.id]);

  const isLocalBuildingPoi = useCallback(
    (poi: PointOfInterest) =>
      location.buildings.some((b) => b.id === poi.buildingId || poi.id === `poi-${b.id}`),
    [location.buildings],
  );

  const exitPois = useMemo(() => {
    const list = location.pointsOfInterest.filter(
      (p) => p.kind === 'building_entrance' && p.linkedLocationId && !isLocalBuildingPoi(p),
    );
    // interiores gerados antes desta versão não têm POI de saída: cria um na porta
    const first = location.buildings[0];
    if (isInterior && location.parentLocationId && list.length === 0 && first) {
      const d = getBuildingDoor(first);
      list.push({
        id: 'poi-exit-fallback',
        name: 'Saída',
        kind: 'building_entrance',
        position: { x: d.outside.x, y: first.position.y, z: d.outside.z },
        linkedLocationId: location.parentLocationId,
        description: 'Sair e voltar ao local anterior',
      });
    }
    return list;
  }, [location.pointsOfInterest, location.buildings, location.parentLocationId, isInterior, isLocalBuildingPoi]);
  const clickablePois = useMemo(
    () =>
      location.pointsOfInterest.filter(
        (p) => p.kind === 'building_entrance' || p.kind === 'landmark' || p.kind === 'bridge' || p.kind === 'camp',
      ),
    [location.pointsOfInterest],
  );

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return; // arrastar gira a câmera, não anda
    moveQueueRef.current = [{ x: e.point.x, z: e.point.z }];
    setMarker({ x: e.point.x, y: e.point.y, z: e.point.z });
  };

  const handlePoiClick = (poi: PointOfInterest, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (isLocalBuildingPoi(poi)) {
      const b = location.buildings.find((bb) => bb.id === poi.buildingId || poi.id === `poi-${bb.id}`);
      if (b) {
        const d = getBuildingDoor(b);
        // vai até a porta e entra
        moveQueueRef.current = [
          { x: d.outside.x, z: d.outside.z },
          { x: d.inside.x, z: d.inside.z },
        ];
        return;
      }
    }
    onPoiClick?.(poi);
  };

  const activeNpcs = npcs ?? location.npcs ?? [];
  const playerChar = useMemo(
    () =>
      playerCharacter
        ? ({ ...playerCharacter, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } } as Character)
        : null,
    [playerCharacter],
  );

  const insideFactor = inside ? 0.28 : 1;
  const groundY = location.buildings[0]?.position.y ?? 0;
  const exposure = inside ? 0.92 : 1.05;
  const showSky = !isInterior;

  return (
    <div className={className ?? 'w-full h-full'}>
      <Canvas shadows dpr={quality === 'low' ? [1, 1] : [1, 2]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}>
        <PerspectiveCamera
          makeDefault
          fov={60}
          near={0.2}
          far={600}
          position={[startPos.x + 14, startPos.y + 12, startPos.z + 18]}
        />
        <OrbitControls
          makeDefault
          enablePan={false}
          minPolarAngle={0.2}
          maxPolarAngle={Math.PI * 0.47}
          minDistance={4}
          maxDistance={45}
        />
        <PlayerController
          location={location}
          terrain={terrain}
          startPos={startPos}
          propPos={playerPosition}
          avatarRef={avatarRef}
          playerRef={playerRef}
          moveQueueRef={moveQueueRef}
          onPlayerMove={onPlayerMove}
          onInsideChange={setInside}
          exitPois={exitPois}
          onExitPoi={onPoiClick}
          cameraBasisRef={cameraBasisRef}
          keyboardEnabled={cameraKeyboardEnabled}
        />
        <ExposureController exposure={exposure} />

        {isInterior && <color attach="background" args={['#14110f']} />}
        <fogExp2
          attach="fog"
          args={[isInterior ? '#14110f' : location.atmosphere.fogColor, isInterior ? 0.012 : location.atmosphere.fogDensity]}
        />
        <hemisphereLight
          args={[location.atmosphere.sunColor, biomeProfile.groundColor, (isNightOrDusk ? 0.35 : 0.65) * (inside ? 0.3 : 1)]}
        />
        <ambientLight color={location.atmosphere.ambientColor} intensity={location.atmosphere.ambientIntensity * insideFactor} />
        <directionalLight
          castShadow
          color={location.atmosphere.sunColor}
          intensity={location.atmosphere.sunIntensity * insideFactor}
          position={[
            startPos.x + location.atmosphere.sunPosition.x,
            startPos.y + location.atmosphere.sunPosition.y,
            startPos.z + location.atmosphere.sunPosition.z,
          ]}
          shadow-mapSize={quality === 'high' ? [2048, 2048] : quality === 'medium' ? [1024, 1024] : [512, 512]}
          shadow-bias={-0.0005}
          shadow-camera-left={-60}
          shadow-camera-right={60}
          shadow-camera-top={60}
          shadow-camera-bottom={-60}
        />
        {showSky && (
          <Sky sunPosition={[location.atmosphere.sunPosition.x, location.atmosphere.sunPosition.y, location.atmosphere.sunPosition.z]} />
        )}

        {/* IBL procedural leve (sem download de HDRI externo): reflexos realistas em metal, vidro e água */}
        {quality !== 'low' && (
          <Environment resolution={64} frames={1} environmentIntensity={isNightOrDusk ? 0.3 : location.biome === 'snowy' ? 0.85 : 0.6}>
            <Lightformer
              form="ring"
              intensity={isNightOrDusk ? 0.8 : 1.6}
              color={isNightOrDusk ? '#8aa8d8' : location.atmosphere.timeOfDay === 'dusk' ? '#ffb37c' : '#d8ebff'}
              scale={18}
              position={[0, 12, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <Lightformer
              form="circle"
              intensity={isNightOrDusk ? 0.6 : 2.2}
              color={location.atmosphere.sunColor}
              scale={8}
              position={[12, 10, 8]}
            />
            <Lightformer
              form="rect"
              intensity={0.45}
              color={biomeProfile.groundColor}
              scale={[30, 30, 1]}
              position={[0, -6, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            />
          </Environment>
        )}

        {localizedLights.map((l) => (
          <pointLight key={l.id} position={l.position} color={l.color} intensity={l.intensity} distance={l.distance} decay={2} />
        ))}

        {/* luzes de teto: quantidade fixa de slots (intensidade 0 quando fora do prédio) */}
        {Array.from({ length: INTERIOR_LIGHT_SLOTS }).map((_, i) => {
          const pos = ceilingLights[i];
          return (
            <pointLight
              key={`ceil-${i}`}
              position={pos ?? [0, -500, 0]}
              color={coldLight ? '#d6e6ff' : '#ffd9a3'}
              intensity={pos ? 9 : 0}
              distance={12}
              decay={2}
            />
          );
        })}

        {/* terreno (ou chão escuro no interior avulso) */}
        {!isInterior ? (
          <group onClick={handleFloorClick}>
            <TerrainRenderer location={location} />
          </group>
        ) : (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY - 0.02, 0]} onClick={handleFloorClick} receiveShadow>
            <planeGeometry args={[location.bounds.width, location.bounds.depth]} />
            <meshStandardMaterial color="#1b1612" roughness={1} />
          </mesh>
        )}

        {location.buildings.map((b) => (
          <BuildingRenderer
            key={b.id}
            building={b}
            isNightOrDusk={isNightOrDusk}
            isSnowy={location.biome === 'snowy'}
            active={inside && inside.buildingId === b.id ? { floor: inside.floor } : null}
            playerRef={playerRef}
            onFloorClick={handleFloorClick}
          />
        ))}

        {/* Jogador */}
        {playerChar && (
          <group ref={avatarRef} position={[startPos.x, startPos.y, startPos.z]}>
            <CharacterAvatar character={playerChar} />
          </group>
        )}

        {/* destino do clique */}
        {marker && (
          <mesh position={[marker.x, marker.y + 0.05, marker.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.25, 0.38, 24]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.8} />
          </mesh>
        )}

        {/* NPCs */}
        {activeNpcs.map((npc) => {
          const ny = surfaceAt(location.buildings, terrain, npc.position.x, npc.position.z, null).y;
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

        {/* Portas, landmarks e saídas clicáveis com rótulo discreto */}
        {clickablePois.map((poi) => {
          const showLabel =
            poi.kind !== 'building_entrance' ||
            !/^(Casa|Cabana|Sobrado)\s+\d+/i.test(poi.name);
          return (
            <group key={poi.id} position={[poi.position.x, poi.position.y, poi.position.z]}>
              <mesh position={[0, 1.0, 0]} onClick={(e) => handlePoiClick(poi, e)}>
                <octahedronGeometry args={[0.35, 0]} />
                <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.6} />
              </mesh>
              {showLabel && (
                <Html position={[0, 1.75, 0]} center distanceFactor={36} zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={() => onPoiClick?.(poi)}
                    className="whitespace-nowrap rounded bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-medium text-amber-100 ring-1 ring-amber-400/35 backdrop-blur-sm transition hover:bg-amber-900/80"
                  >
                    {poi.name}
                  </button>
                </Html>
              )}
            </group>
          );
        })}

        {/* Estradas e pontes */}
        {roadMeshes.map((r) => (
          <mesh key={r.id} geometry={r.geom} material={r.material} receiveShadow />
        ))}

        {/* Água */}
        {waterMeshes.map((w) => (
          <mesh key={w.id} geometry={w.geom} receiveShadow>
            <meshStandardMaterial color="#1f5f7a" roughness={0.14} metalness={0.28} transparent opacity={0.86} />
          </mesh>
        ))}

        {/* Vegetação viva instanciada (zero clones por planta) + grama ao redor do jogador */}
        {!isInterior && (
          <>
            <InstancedProceduralVegetation vegetation={location.vegetation} biome={location.biome} />
            <InstancedGrassField terrain={terrain} center={{ x: startPos.x, z: startPos.z }} playerRef={playerRef} biome={location.biome} quality={quality} />
          </>
        )}

        {/* Props procedurais da vila */}
        {!isInterior &&
          (location.props ?? []).map((prop) => (
            <ProceduralPropMesh
              key={prop.id}
              kind={prop.kind}
              position={[prop.position.x, prop.position.y, prop.position.z]}
              rotationY={prop.rotationY}
              scale={prop.scale}
            />
          ))}
      </Canvas>
    </div>
  );
};
