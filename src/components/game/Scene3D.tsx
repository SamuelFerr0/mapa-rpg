import * as THREE from 'three';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, TransformControls } from '@react-three/drei';
import { ProceduralFloor, ProceduralFurniture, ProceduralLight, ProceduralVegetation, ProceduralWall } from './ProceduralMeshes';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Character, SceneObject } from '@/types';
import type { SceneEnvironment } from '@/lib/scene-builder';
import {
  type CameraGroundBasis,
  computeCameraGroundBasis,
  computeRelativeMoveVector,
  DEFAULT_CAMERA_GROUND_BASIS,
} from '@/lib/camera-movement';
import CharacterAvatar from './CharacterAvatar';
import { POLYHAVEN_FIT_HEIGHTS } from '@/lib/asset-library';

const ASSETS = '/assets/polyhaven';
const MATERIALS = `${ASSETS}/textures`;

type SceneTemplate = 'none' | 'mansao' | 'porao' | 'igreja' | 'escritorio';

function PbrRoom() {
  const [floorColor, floorNormal, floorRough, wallColor, wallNormal, wallRough] = useLoader(
    THREE.TextureLoader,
    [
      `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_diff_1k.jpg`,
      `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_nor_gl_1k.jpg`,
      `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_rough_1k.jpg`,
      `${MATERIALS}/beige_wall_001/beige_wall_001_diff_1k.jpg`,
      `${MATERIALS}/beige_wall_001/beige_wall_001_nor_gl_1k.jpg`,
      `${MATERIALS}/beige_wall_001/beige_wall_001_rough_1k.jpg`,
    ]
  );

  [floorColor, floorNormal, floorRough].forEach((texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 5);
  });
  floorColor.colorSpace = THREE.SRGBColorSpace;
  [wallColor, wallNormal, wallRough].forEach((texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 1.6);
  });
  wallColor.colorSpace = THREE.SRGBColorSpace;

  return (
    <group>
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 25]} />
        <meshStandardMaterial color="#b7a58d" map={floorColor} normalMap={floorNormal} roughnessMap={floorRough} roughness={0.88} />
      </mesh>
      <mesh position={[0, 4, -12.4]} receiveShadow castShadow>
        <boxGeometry args={[26, 8, 0.4]} />
        <meshStandardMaterial color="#ded2bd" map={wallColor} normalMap={wallNormal} roughnessMap={wallRough} roughness={0.96} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-13, 4, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.4, 8, 25]} />
        <meshStandardMaterial color="#ded2bd" map={wallColor} normalMap={wallNormal} roughnessMap={wallRough} roughness={0.96} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[13, 4, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.4, 8, 25]} />
        <meshStandardMaterial color="#ded2bd" map={wallColor} normalMap={wallNormal} roughnessMap={wallRough} roughness={0.96} side={THREE.DoubleSide} />
      </mesh>

      <mesh position={[0, 1.25, -12.12]} castShadow receiveShadow>
        <boxGeometry args={[25.3, 2.5, 0.12]} />
        <meshStandardMaterial color="#756049" map={floorColor} normalMap={floorNormal} roughnessMap={floorRough} roughness={0.9} />
      </mesh>
      {[-12.7, 12.7].map((x) => (
        <mesh key={`wainscot-${x}`} position={[x, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.12, 2.5, 24.3]} />
          <meshStandardMaterial color="#756049" map={floorColor} normalMap={floorNormal} roughnessMap={floorRough} roughness={0.9} />
        </mesh>
      ))}
      {[-9, -4.5, 0, 4.5, 9].map((x) => (
        <mesh key={`back-beam-${x}`} position={[x, 4, -12.08]} castShadow>
          <boxGeometry args={[0.14, 8, 0.18]} />
          <meshStandardMaterial color="#40342c" roughness={0.9} />
        </mesh>
      ))}
      {[-8, 0, 8].map((z) => (
        <group key={`side-beams-${z}`}>
          {[-12.72, 12.72].map((x) => (
            <mesh key={x} position={[x, 4, z]} castShadow>
              <boxGeometry args={[0.18, 8, 0.16]} />
              <meshStandardMaterial color="#40342c" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}

      <group position={[-6.3, 4.7, -12.08]}>
        <mesh><boxGeometry args={[3.6, 3.2, 0.18]} /><meshStandardMaterial color="#463a30" roughness={0.92} /></mesh>
        <mesh position={[0, 0, 0.12]}><boxGeometry args={[3.22, 2.84, 0.06]} /><meshStandardMaterial color="#71818a" roughness={0.22} metalness={0.15} emissive="#526a79" emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 0, 0.2]}><boxGeometry args={[0.12, 2.84, 0.08]} /><meshStandardMaterial color="#3b3028" roughness={0.9} /></mesh>
        <mesh position={[0, 0, 0.2]}><boxGeometry args={[3.22, 0.12, 0.08]} /><meshStandardMaterial color="#3b3028" roughness={0.9} /></mesh>
        <pointLight position={[0, 0, 1.2]} color="#9fc5df" intensity={16} distance={13} />
      </group>
    </group>
  );
}

function PolyHavenModel({
  asset,
  url,
  position,
  scale = 1,
  rotationY = 0,
  fitHeight,
  maxFootprint = 3.2,
}: {
  asset: string;
  url?: string;
  position: [number, number, number];
  scale?: number | [number, number, number];
  rotationY?: number;
  fitHeight?: number;
  maxFootprint?: number;
}) {
  const { scene } = useGLTF(url || `${ASSETS}/models/${asset}/${asset}_1k.gltf`);
  const normalized = useMemo(() => {
    const wrapper = new THREE.Group();
    const model = scene.clone(true);
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    if (fitHeight) {
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const heightFactor = size.y > 0.001 ? fitHeight / size.y : 1;
      const horizontalMax = Math.max(size.x, size.z);
      const footprintFactor = horizontalMax > 0.001 ? maxFootprint / horizontalMax : heightFactor;
      const safeScale = Math.min(heightFactor, footprintFactor);
      if (Number.isFinite(safeScale) && safeScale > 0) {
        model.scale.multiplyScalar(safeScale);
      }
      const fittedBox = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      fittedBox.getCenter(center);
      model.position.set(-center.x, -fittedBox.min.y, -center.z);
    }
    wrapper.add(model);
    return wrapper;
  }, [scene, fitHeight, maxFootprint]);

  return <primitive object={normalized} position={position} rotation={[0, rotationY, 0]} scale={scale} />;
}

function InstancedGrassField({ width = 46, depth = 46, count = 420 }: { width?: number; depth?: number; count?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = ['#385c2f', '#466e38', '#527a3e', '#617d42', '#2f4d28'];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i += 1) {
      const x = (rand() - 0.5) * width;
      const z = (rand() - 0.5) * depth;
      // Mantém a estrada central livre de grama
      if (Math.abs(x) < 3.2) {
        dummy.scale.set(0, 0, 0);
      } else {
        const h = 0.22 + rand() * 0.34;
        dummy.position.set(x, h / 2, z);
        dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
        dummy.scale.set(0.8 + rand() * 0.6, h / 0.35, 0.8 + rand() * 0.6);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(palette[i % palette.length]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [width, depth, count]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} receiveShadow>
      <coneGeometry args={[0.06, 0.35, 4]} />
      <meshStandardMaterial roughness={0.92} metalness={0.0} />
    </instancedMesh>
  );
}

let cachedAoTexture: THREE.CanvasTexture | null = null;
function getContactAoTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedAoTexture) return cachedAoTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  cachedAoTexture = tex;
  return tex;
}

let cachedRadialAlpha: THREE.CanvasTexture | null = null;
function getRadialGroundAlpha(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedRadialAlpha) return cachedRadialAlpha;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 62, 128, 128, 126);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.68, '#f2f2f2');
  grad.addColorStop(0.88, '#7a7a7a');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  cachedRadialAlpha = tex;
  return tex;
}

let cachedMistTexture: THREE.CanvasTexture | null = null;
function getSoftMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedMistTexture) return cachedMistTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(168, 188, 210, 0.22)');
  grad.addColorStop(0.5, 'rgba(130, 152, 178, 0.09)');
  grad.addColorStop(1, 'rgba(90, 110, 135, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  cachedMistTexture = tex;
  return tex;
}

function ContactShadow({ rx = 1.4, rz = 1.4, opacity = 0.65 }: { rx?: number; rz?: number; opacity?: number }) {
  const aoMap = useMemo(() => getContactAoTexture(), []);
  if (!aoMap) return null;
  return (
    <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[rx, rz]} />
      <meshBasicMaterial map={aoMap} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

function GroundMist({ active }: { active: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const mistMap = useMemo(() => getSoftMistTexture(), []);
  const wisps = useMemo(
    () => [
      { x: -7, z: -6, s: 18, y: 0.28, speed: 0.12 },
      { x: 8, z: -4, s: 16, y: 0.36, speed: -0.09 },
      { x: -5, z: 7, s: 19, y: 0.32, speed: 0.08 },
      { x: 7, z: 6, s: 17, y: 0.4, speed: -0.11 },
      { x: 0, z: 0, s: 22, y: 0.24, speed: 0.06 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g || !active) return;
    const t = clock.elapsedTime;
    g.children.forEach((child, i) => {
      const w = wisps[i];
      if (!w) return;
      child.position.x = w.x + Math.sin(t * w.speed + i) * 2.2;
      child.position.z = w.z + Math.cos(t * w.speed * 0.8 + i) * 1.8;
    });
  });

  if (!active || !mistMap) return null;
  return (
    <group ref={groupRef}>
      {wisps.map((w, idx) => (
        <mesh key={idx} position={[w.x, w.y, w.z]} rotation={[-Math.PI / 2, 0, idx * 0.7]}>
          <planeGeometry args={[w.s, w.s]} />
          <meshBasicMaterial map={mistMap} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function WallSconce({ x }: { x: number }) {
  return (
    <group position={[x, 4.55, -12.05]}>
      <mesh position={[0, -0.18, 0]}>
        <boxGeometry args={[0.22, 0.3, 0.12]} />
        <meshStandardMaterial color="#554534" metalness={0.5} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.02, 0.12]} rotation={[0.35, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.045, 0.3, 8]} />
        <meshStandardMaterial color="#78603f" metalness={0.55} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.18, 0.2]}>
        <sphereGeometry args={[0.105, 12, 12]} />
        <meshStandardMaterial color="#ffd99a" emissive="#ffb95e" emissiveIntensity={2.2} roughness={0.2} />
      </mesh>
      <pointLight position={[0, 0.18, 0.28]} color="#ffbd72" intensity={14} distance={8} decay={2} />
    </group>
  );
}

function ManorProps() {
  return (
    <group>
      <PolyHavenModel asset="GothicCabinet_01" position={[7.4, 0.08, -7.4]} scale={1.25} rotationY={Math.PI / 2} />
      <PolyHavenModel asset="ArmChair_01" position={[-2.4, 0.05, -1.3]} scale={1.55} rotationY={0.28} />
      <PolyHavenModel asset="ArmChair_01" position={[3, 0.05, -2.5]} scale={1.45} rotationY={-0.45} />
      <PolyHavenModel asset="WoodenTable_01" position={[0.4, 0.04, -0.5]} scale={1.45} rotationY={0.08} />
      <PolyHavenModel asset="Lantern_01" position={[0.7, 0.9, -0.5]} scale={2} />
      <PolyHavenModel asset="Chandelier_02" position={[0, 4.9, -3.4]} scale={1.5} />
      <WallSconce x={-2.2} />
      <WallSconce x={8.6} />
      <pointLight position={[0, 4.55, -3.4]} color="#ffc27a" intensity={52} distance={18} decay={2} />
      <pointLight position={[-8.1, 3.3, -8]} color="#f0a75c" intensity={18} distance={8} decay={2} />
    </group>
  );
}

function CameraBasisSync({ basisRef }: { basisRef?: React.MutableRefObject<CameraGroundBasis> }) {
  const { camera } = useThree();
  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(), []);
  const lastAzimuth = useRef(DEFAULT_CAMERA_GROUND_BASIS.azimuth);

  useFrame(() => {
    if (!basisRef) return;
    camera.getWorldDirection(forwardVec);
    upVec.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const next = computeCameraGroundBasis(forwardVec, upVec, lastAzimuth.current);
    lastAzimuth.current = next.azimuth;
    basisRef.current = next;
  });

  return null;
}

function CameraKeyboard({ controlsRef }: { controlsRef: React.RefObject<any> }) {
  const { camera } = useThree();
  const pressedKeys = useRef(new Set<string>());
  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(), []);
  const lastAzimuth = useRef(DEFAULT_CAMERA_GROUND_BASIS.azimuth);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) return;

      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'shift'].includes(key)) {
        if (key !== 'shift') event.preventDefault();
        pressedKeys.current.add(key);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      pressedKeys.current.delete(event.key.toLowerCase());
    };

    const clearKeys = () => {
      pressedKeys.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, []);

  useFrame((_, delta) => {
    const keys = pressedKeys.current;
    const forward = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
    const right = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    if (forward === 0 && right === 0) return;

    camera.getWorldDirection(forwardVec);
    upVec.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const basis = computeCameraGroundBasis(forwardVec, upVec, lastAzimuth.current);
    lastAzimuth.current = basis.azimuth;

    const speed = (keys.has('shift') ? 15 : 7.5) * Math.min(delta, 0.1);
    const move = computeRelativeMoveVector({ forward, right }, basis, speed);
    if (move.magnitude <= 0) return;

    camera.position.x += move.dx;
    camera.position.z += move.dz;
    const controls = controlsRef.current;
    if (controls) {
      controls.target.x += move.dx;
      controls.target.z += move.dz;
      controls.update();
    }
  });

  return null;
}

function WeatherParticles({ weather }: { weather?: string }) {
  const ref = useRef<THREE.Points>(null);
  const isRain = weather === 'rain' || weather === 'storm';
  const isSnow = weather === 'snow';
  const positions = useMemo(() => {
    if (!isRain && !isSnow) return null;
    const values = new Float32Array(700 * 3);
    for (let index = 0; index < 700; index++) {
      values[index * 3] = (Math.random() - 0.5) * 48;
      values[index * 3 + 1] = Math.random() * 14;
      values[index * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    return values;
  }, [isRain, isSnow]);

  useFrame((_, delta) => {
    const attribute = ref.current?.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!attribute) return;
    const speed = isSnow ? 1.2 : 10;
    for (let index = 0; index < attribute.count; index++) {
      let y = attribute.getY(index) - delta * speed;
      if (y < 0) y = 12;
      attribute.setY(index, y);
      if (isSnow) attribute.setX(index, attribute.getX(index) + Math.sin(y + index) * delta * 0.08);
    }
    attribute.needsUpdate = true;
  });

  if (!positions) return null;
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color={isSnow ? '#f1f5f9' : '#94b8d8'} size={isSnow ? 0.07 : 0.035} transparent opacity={0.65} sizeAttenuation />
    </points>
  );
}

function CharacterMesh({ char }: { char: Character }) {
  return <CharacterAvatar character={char} />;
}

function PbrFloor({ object }: { object: SceneObject }) {
  const [diff, normal, rough] = useLoader(THREE.TextureLoader, [
    `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_diff_1k.jpg`,
    `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_nor_gl_1k.jpg`,
    `${MATERIALS}/old_wooden_floor_03/old_wooden_floor_03_rough_1k.jpg`,
  ]);
  const width = Math.max(0.1, object.dimensions?.x ?? 4);
  const depth = Math.max(0.1, object.dimensions?.z ?? 4);
  const maps = useMemo(() => {
    const rx = Math.max(1, Math.round(width / 4));
    const rz = Math.max(1, Math.round(depth / 4));
    const d = diff.clone();
    const n = normal.clone();
    const r = rough.clone();
    [d, n, r].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, rz);
      tex.needsUpdate = true;
    });
    d.colorSpace = THREE.SRGBColorSpace;
    return { d, n, r };
  }, [diff, normal, rough, width, depth]);

  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={object.color || '#998067'} map={maps.d} normalMap={maps.n} roughnessMap={maps.r} roughness={0.86} />
      </mesh>
      <mesh position={[0, -0.19, 0]} receiveShadow>
        <boxGeometry args={[width + 0.24, 0.4, depth + 0.24]} />
        <meshStandardMaterial color="#141116" roughness={0.95} />
      </mesh>
    </group>
  );
}

function PhotorealGroundFloor({ object }: { object: SceneObject }) {
  const mat = object.material || 'stone';
  const width = Math.max(0.1, object.dimensions?.x ?? 4);
  const depth = Math.max(0.1, object.dimensions?.z ?? 4);
  const isOutdoorSheet = width >= 24 && depth >= 24;
  const isUrbanAsphalt = (mat === 'tile' || mat === 'stone') && (isOutdoorSheet || object.color === '#2b3038' || object.color === '#383f49');

  const texUrl = isUrbanAsphalt
    ? '/assets/grounds/modern_asphalt.jpg'
    : mat === 'tile' || mat === 'metal'
      ? '/assets/grounds/modern_lab_floor.jpg'
      : mat === 'grass' || mat === 'dirt' || mat === 'leaves' || mat === 'sand'
        ? '/assets/grounds/vigilia_earth.jpg'
        : '/assets/grounds/vigilia_stone.jpg';

  const rawTex = useLoader(THREE.TextureLoader, texUrl);
  const alphaMask = useMemo(() => (isOutdoorSheet ? getRadialGroundAlpha() : null), [isOutdoorSheet]);

  const mapped = useMemo(() => {
    const clone = rawTex.clone();
    clone.colorSpace = THREE.SRGBColorSpace;
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    if (isUrbanAsphalt && isOutdoorSheet) {
      clone.repeat.set(1, 1);
    } else if (mat === 'grass' || mat === 'dirt') {
      clone.repeat.set(Math.max(1, Math.round(width / 13)), Math.max(1, Math.round(depth / 13)));
    } else {
      clone.repeat.set(Math.max(1, Math.round(width / 6.5)), Math.max(1, Math.round(depth / 6.5)));
    }
    clone.anisotropy = 8;
    clone.needsUpdate = true;
    return clone;
  }, [rawTex, width, depth, mat, isUrbanAsphalt, isOutdoorSheet]);

  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color="#d8d4ce"
          map={mapped}
          bumpMap={mapped}
          bumpScale={0.035}
          roughness={mat === 'tile' || mat === 'metal' ? 0.62 : 0.9}
          metalness={mat === 'metal' ? 0.28 : 0.04}
          {...(alphaMask ? { alphaMap: alphaMask, transparent: true } : {})}
        />
      </mesh>
      {!isOutdoorSheet && (
        <mesh position={[0, -0.19, 0]} receiveShadow>
          <boxGeometry args={[width + 0.24, 0.4, depth + 0.24]} />
          <meshStandardMaterial color="#131015" roughness={0.95} />
        </mesh>
      )}
    </group>
  );
}

function PbrStoneWall({ object }: { object: SceneObject }) {
  const [diff, normal, rough] = useLoader(THREE.TextureLoader, [
    `${MATERIALS}/stone_wall_1k/stone_wall_diff_1k.jpg`,
    `${MATERIALS}/stone_wall_1k/stone_wall_nor_gl_1k.jpg`,
    `${MATERIALS}/stone_wall_1k/stone_wall_rough_1k.jpg`,
  ]);
  const width = Math.max(0.1, object.dimensions?.x ?? 3);
  const height = Math.max(0.1, object.dimensions?.y ?? 3);
  const depth = Math.max(0.05, object.dimensions?.z ?? 0.28);
  const isCutaway = height < 1.8;
  const maps = useMemo(() => {
    const rx = Math.max(1, Math.round(width / 2.4));
    const ry = Math.max(0.35, height / 2.4);
    const d = diff.clone();
    const n = normal.clone();
    const r = rough.clone();
    [d, n, r].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.needsUpdate = true;
    });
    d.colorSpace = THREE.SRGBColorSpace;
    return { d, n, r };
  }, [diff, normal, rough, width, height]);

  const stoneBlocks = useMemo(() => {
    if (!isCutaway || width < 0.8) return [];
    const count = Math.min(18, Math.max(2, Math.floor(width / 0.55)));
    return Array.from({ length: count }, (_, i) => ({
      x: -width / 2 + ((i + 0.5) * width) / count,
      w: (width / count) * 0.88,
      h: 0.045 + ((i * 7) % 3) * 0.015,
    }));
  }, [isCutaway, width]);

  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth + 0.04]} />
        <meshStandardMaterial
          color={object.color || '#8c8882'}
          map={maps.d}
          normalMap={maps.n}
          roughnessMap={maps.r}
          roughness={0.93}
        />
      </mesh>
      {/* Contrafortes / pilares de pedra nas extremidades para quebrar quinas retas */}
      {width >= 1.8 && [-width / 2 + 0.14, width / 2 - 0.14].map((px) => (
        <mesh key={px} position={[px, height / 2 + 0.02, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, height + 0.04, depth + 0.12]} />
          <meshStandardMaterial color="#4a4744" map={maps.d} normalMap={maps.n} roughness={0.95} />
        </mesh>
      ))}
      {/* Sombra de oclusão na base da parede */}
      <ContactShadow rx={width + 0.35} rz={depth + 0.75} opacity={0.55} />
      {isCutaway &&
        stoneBlocks.map((b, idx) => (
          <mesh key={idx} position={[b.x, height + b.h / 2, 0]} castShadow>
            <boxGeometry args={[b.w, b.h, depth + 0.06]} />
            <meshStandardMaterial color="#2a2729" roughness={0.94} />
          </mesh>
        ))}
    </group>
  );
}
function PbrWall({ object }: { object: SceneObject }) {
  const [diff, normal, rough] = useLoader(THREE.TextureLoader, [
    `${MATERIALS}/beige_wall_001/beige_wall_001_diff_1k.jpg`,
    `${MATERIALS}/beige_wall_001/beige_wall_001_nor_gl_1k.jpg`,
    `${MATERIALS}/beige_wall_001/beige_wall_001_rough_1k.jpg`,
  ]);
  const width = Math.max(0.1, object.dimensions?.x ?? 3);
  const height = Math.max(0.1, object.dimensions?.y ?? 3);
  const depth = Math.max(0.05, object.dimensions?.z ?? 0.24);
  const isCutaway = height < 1.8;
  const maps = useMemo(() => {
    const rx = Math.max(1, Math.round(width / 3));
    const d = diff.clone();
    const n = normal.clone();
    const r = rough.clone();
    [d, n, r].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, Math.max(0.35, height / 3));
      tex.needsUpdate = true;
    });
    d.colorSpace = THREE.SRGBColorSpace;
    return { d, n, r };
  }, [diff, normal, rough, width, height]);

  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={object.color || '#8c8378'} map={maps.d} normalMap={maps.n} roughnessMap={maps.r} roughness={0.94} />
      </mesh>
      <mesh position={[0, Math.min(0.1, height * 0.2), 0]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.02, Math.min(0.18, height * 0.35), depth + 0.05]} />
        <meshStandardMaterial color="#251c17" roughness={0.9} />
      </mesh>
      {isCutaway ? (
        <mesh position={[0, height + 0.015, 0]} castShadow>
          <boxGeometry args={[width + 0.03, 0.035, depth + 0.04]} />
          <meshStandardMaterial color="#110e12" roughness={0.92} />
        </mesh>
      ) : (
        <mesh position={[0, height - 0.07, 0]} castShadow>
          <boxGeometry args={[width + 0.02, 0.14, depth + 0.07]} />
          <meshStandardMaterial color="#251c17" roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function BattlemapBoard({
  url,
  size = 28,
  onFloorClick,
}: {
  url: string;
  size?: number;
  onFloorClick?: (position: { x: number; z: number }) => void;
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [aspect, setAspect] = useState(1);

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (loaded) => {
        if (!active) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = 8;
        const img = loaded.image as { width?: number; height?: number } | undefined;
        if (img?.width && img?.height) {
          setAspect(Math.max(0.4, Math.min(2.5, img.width / img.height)));
        }
        setTexture(loaded);
      },
      undefined,
      () => {
        if (active) setTexture(null);
      },
    );
    return () => {
      active = false;
    };
  }, [url]);

  const boardW = aspect >= 1 ? size : size * aspect;
  const boardD = aspect >= 1 ? size / aspect : size;

  return (
    <group>
      <mesh
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(event) => {
          if (event.delta > 6 || !onFloorClick) return;
          event.stopPropagation();
          onFloorClick({ x: event.point.x, z: event.point.z });
        }}
      >
        <planeGeometry args={[boardW, boardD]} />
        {texture ? (
          <meshStandardMaterial
            key={`mapped-${texture.uuid}`}
            color="#ffffff"
            map={texture}
            emissive="#ffffff"
            emissiveMap={texture}
            emissiveIntensity={0.68}
            roughness={0.88}
            metalness={0.0}
          />
        ) : (
          <meshStandardMaterial key="loading" color="#26222b" roughness={0.92} />
        )}
      </mesh>
      {/* Moldura arquitetônica de diorama estilo Ordem Paranormal / A Vigília (abaixo do plano y=0.05 para zero z-fighting) */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[boardW + 0.6, 0.42, boardD + 0.6]} />
        <meshStandardMaterial color="#151116" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[boardW + 0.26, 0.024, boardD + 0.26]} />
        <meshStandardMaterial color="#784b2c" roughness={0.55} metalness={0.4} />
      </mesh>
    </group>
  );
}

function SceneObjectMesh({
  object,
  isSelected = false,
  isSelectedNpc = false,
  onClick,
  onDoorClick,
  onNpcClick,
  onFloorClick,
  registerMesh,
  lightEnabled = true,
}: {
  object: SceneObject;
  isSelected?: boolean;
  isSelectedNpc?: boolean;
  onClick?: (id: string | null) => void;
  onDoorClick?: (door: SceneObject) => void;
  onNpcClick?: (npc: SceneObject) => void;
  onFloorClick?: (position: { x: number; z: number }) => void;
  registerMesh?: (id: string, mesh: THREE.Object3D) => void;
  lightEnabled?: boolean;
}) {
  const { x, y, z } = object.position;
  const rotation: [number, number, number] = [0, object.rotationY, 0];
  const scale: [number, number, number] = [object.scale?.x ?? 1, object.scale?.y ?? 1, object.scale?.z ?? 1];
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (groupRef.current) registerMesh?.(object.id, groupRef.current);
    return () => {
    };
  }, [object.id, registerMesh]);

  const handleClick = (event: any) => {
    if (event.delta > 6) return;
    if ((object.kind === 'door' || object.kind === 'door_module') && onDoorClick) {
      event.stopPropagation();
      onDoorClick(object);
      return;
    }
    if (object.kind === 'npc' && onNpcClick) {
      event.stopPropagation();
      onNpcClick(object);
      return;
    }
    if ((object.kind === 'floor' || object.kind === 'floor_module') && onFloorClick) {
      event.stopPropagation();
      onFloorClick({ x: event.point.x, z: event.point.z });
      return;
    }
    onClick?.(object.id);
  };

  if (object.kind === 'asset' && object.assetId) {
    const modelId = object.assetId.startsWith('local:') ? 'local-upload' : object.assetId;
    const fitHeight = modelId === 'local-upload' ? undefined : (POLYHAVEN_FIT_HEIGHTS[modelId] ?? 1.0);
    return (
      <group ref={groupRef} position={[x, y, z]} rotation={rotation} scale={scale} onClick={handleClick}>
        <Suspense
          fallback={
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.6, 0.9, 0.6]} />
              <meshStandardMaterial color="#475569" roughness={0.85} />
            </mesh>
          }
        >
          <PolyHavenModel
            asset={modelId}
            url={object.assetUrl}
            position={[0, 0, 0]}
            scale={fitHeight ? 1 : 1.4}
            fitHeight={fitHeight}
            rotationY={0}
          />
        </Suspense>
      </group>
    );
  }

  let piece: React.ReactNode = null;
  switch (object.kind) {
    case 'wall':
      piece = (object.material === 'stone' || object.material === 'brick')
        ? <Suspense fallback={<ProceduralWall object={object} />}><PbrStoneWall object={object} /></Suspense>
        : (object.material === 'plaster' || !object.material)
          ? (
            <Suspense fallback={<ProceduralWall object={object} />}>
              <group>
                <PbrWall object={object} />
                <ContactShadow rx={(object.dimensions?.x ?? 3) + 0.3} rz={0.85} opacity={0.48} />
              </group>
            </Suspense>
          )
          : <ProceduralWall object={object} />;
      break;
    case 'door': {
      const doorH = Math.max(0.95, object.dimensions?.y ?? 2.2);
      const isModernDoor = object.material === 'metal' || object.material === 'glass';
      piece = (
        <group>
          <mesh position={[0, doorH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.08, doorH, 0.12]} />
            <meshStandardMaterial color={isModernDoor ? '#465059' : '#4a3425'} metalness={isModernDoor ? 0.45 : 0.05} roughness={0.78} />
          </mesh>
          <mesh position={[0, doorH + 0.05, 0]} castShadow><boxGeometry args={[1.28, 0.1, 0.2]} /><meshStandardMaterial color={isModernDoor ? '#262c32' : '#261a13'} roughness={0.9} /></mesh>
          {[-0.58, 0.58].map((px) => (
            <mesh key={px} position={[px, doorH / 2, 0]} castShadow><boxGeometry args={[0.11, doorH + 0.04, 0.19]} /><meshStandardMaterial color={isModernDoor ? '#262c32' : '#261a13'} roughness={0.9} /></mesh>
          ))}
          <mesh position={[0.35, Math.min(1.02, doorH * 0.55), 0.08]} castShadow>
            <torusGeometry args={[0.06, 0.015, 8, 16]} />
            <meshStandardMaterial color={onDoorClick ? '#f5c276' : '#a68452'} emissive={onDoorClick ? '#d45a1e' : '#000000'} emissiveIntensity={onDoorClick ? 0.65 : 0} metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      );
      break;
    }
    case 'window':
      piece = (
        <group>
          <mesh position={[0, 1.5, 0]}><boxGeometry args={[1.38, 1.02, 0.08]} /><meshStandardMaterial color="#68859c" emissive="#2f4961" emissiveIntensity={0.55} roughness={0.22} transparent opacity={0.78} /></mesh>
          <mesh position={[0, 2.04, 0]} castShadow><boxGeometry args={[1.54, 0.1, 0.16]} /><meshStandardMaterial color="#2e2219" roughness={0.92} /></mesh>
          <mesh position={[0, 0.96, 0]} castShadow><boxGeometry args={[1.54, 0.1, 0.16]} /><meshStandardMaterial color="#2e2219" roughness={0.92} /></mesh>
          {[-0.72, 0, 0.72].map((wx) => (
            <mesh key={wx} position={[wx, 1.5, 0]} castShadow><boxGeometry args={[wx === 0 ? 0.06 : 0.1, 1.06, 0.15]} /><meshStandardMaterial color="#2e2219" roughness={0.92} /></mesh>
          ))}
          <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[1.38, 0.06, 0.14]} /><meshStandardMaterial color="#2e2219" roughness={0.92} /></mesh>
        </group>
      );
      break;
    case 'floor':
      piece = (object.material === 'wood' || !object.material)
        ? <Suspense fallback={<ProceduralFloor object={object} />}><PbrFloor object={object} /></Suspense>
        : object.material === 'water'
          ? <ProceduralFloor object={object} />
          : <Suspense fallback={<ProceduralFloor object={object} />}><PhotorealGroundFloor object={object} /></Suspense>;
      break;
    case 'ceiling':
      piece = <mesh position={[0, 3.97, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[4, 4]} /><meshStandardMaterial color="#dcd7ca" roughness={0.9} /></mesh>;
      break;
    case 'wall_module':
      piece = (
        <group castShadow receiveShadow>
          <mesh position={[0, 1.5, 0]}><boxGeometry args={[3, 3, 0.15]} /><meshStandardMaterial color="#6b5b4e" roughness={0.95} /></mesh>
          <mesh position={[0, 0.08, 0.075]}><boxGeometry args={[3.04, 0.12, 0.17]} /><meshStandardMaterial color="#4a3a30" roughness={0.9} /></mesh>
          <mesh position={[0, 2.94, 0.075]}><boxGeometry args={[3.04, 0.12, 0.17]} /><meshStandardMaterial color="#4a3a30" roughness={0.9} /></mesh>
        </group>
      );
      break;
    case 'door_module':
      piece = (
        <group castShadow>
          <mesh position={[0, 1.1, 0.08]}><boxGeometry args={[1.2, 2.3, 0.14]} /><meshStandardMaterial color="#5c4a3a" roughness={0.9} /></mesh>
          <mesh position={[0, 0, 0.15]}><boxGeometry args={[1.4, 2.5, 0.04]} /><meshStandardMaterial color="#4a3a30" roughness={0.9} /></mesh>
        </group>
      );
      break;
    case 'window_module':
      piece = (
        <group>
          <mesh position={[0, 1.6, 0.08]}><boxGeometry args={[1.6, 1.2, 0.14]} /><meshStandardMaterial color="#5c4a3a" roughness={0.9} /></mesh>
          <mesh position={[0, 1.6, 0.15]}><boxGeometry args={[1.8, 1.4, 0.04]} /><meshStandardMaterial color="#4a3a30" roughness={0.9} /></mesh>
          <mesh position={[0, 1.6, 0.16]}><boxGeometry args={[1.6, 1.2, 0.02]} /><meshStandardMaterial color="#8a9ba0" emissive="#344753" roughness={0.28} transparent opacity={0.6} /></mesh>
        </group>
      );
      break;
    case 'floor_module':
      piece = <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[6, 6]} /><meshStandardMaterial color="#84735e" roughness={0.95} /></mesh>;
      break;
    case 'ceiling_module':
      piece = <mesh position={[0, 3.98, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[6, 6]} /><meshStandardMaterial color="#dcd7ca" roughness={0.9} /></mesh>;
      break;
    case 'furniture': {
      const classicWoodOrFabric = object.material !== 'metal' && object.material !== 'tile' && object.material !== 'glass';
      const noShadow = object.variant === 'rug' || object.variant === 'road_marking';
      let inner: React.ReactNode;

      if (object.variant === 'table' && classicWoodOrFabric) {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="WoodenTable_01" position={[0, 0, 0]} fitHeight={0.82} /></Suspense>;
      } else if (object.variant === 'chair' && object.material === 'fabric') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="ArmChair_01" position={[0, 0, 0]} fitHeight={0.98} /></Suspense>;
      } else if (object.variant === 'chair' && classicWoodOrFabric) {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="WoodenChair_01" position={[0, 0, 0]} fitHeight={0.95} /></Suspense>;
      } else if (object.variant === 'sofa') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="Sofa_01" position={[0, 0, 0]} fitHeight={0.88} /></Suspense>;
      } else if (object.variant === 'bed') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="GothicBed_01" position={[0, 0, 0]} fitHeight={1.25} /></Suspense>;
      } else if (object.variant === 'cabinet' && classicWoodOrFabric) {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="GothicCabinet_01" position={[0, 0, 0]} fitHeight={2.05} /></Suspense>;
      } else if (object.variant === 'bookshelf') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="wooden_bookshelf_worn" position={[0, 0, 0]} fitHeight={2.12} /></Suspense>;
      } else if (object.variant === 'shelf') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="Shelf_01" position={[0, 0, 0]} fitHeight={1.76} /></Suspense>;
      } else if (object.variant === 'desk') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="metal_office_desk" position={[0, 0, 0]} fitHeight={0.8} /></Suspense>;
      } else if (object.variant === 'stool') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="bar_chair_round_01" position={[0, 0, 0]} fitHeight={0.66} /></Suspense>;
      } else if (object.variant === 'barrel') {
        const barrelAsset = object.material === 'metal' ? 'Barrel_01' : 'wine_barrel_01';
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset={barrelAsset} position={[0, 0, 0]} fitHeight={0.94} /></Suspense>;
      } else if (object.variant === 'crate') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="wooden_crate_01" position={[0, 0, 0]} fitHeight={0.72} /></Suspense>;
      } else if (object.variant === 'dumpster') {
        inner = <Suspense fallback={<ProceduralFurniture object={object} />}><PolyHavenModel asset="metal_trash_can" position={[0, 0, 0]} fitHeight={0.98} /></Suspense>;
      } else {
        inner = <ProceduralFurniture object={object} />;
      }

      piece = (
        <group>
          {inner}
          {!noShadow && <ContactShadow rx={1.65} rz={1.45} opacity={0.6} />}
        </group>
      );
      break;
    }
    case 'light':
      if (object.variant === 'lantern') {
        piece = (
          <Suspense fallback={<ProceduralLight object={object} enabled={lightEnabled} />}>
            <group>
              <PolyHavenModel asset="Lantern_01" position={[0, 0, 0]} fitHeight={0.55} />
              <ContactShadow rx={0.85} rz={0.85} opacity={0.5} />
              {lightEnabled && <pointLight position={[0, 0.72, 0]} color={object.color || '#ffad58'} intensity={24} distance={12} decay={2} />}
            </group>
          </Suspense>
        );
      } else if (object.variant === 'streetlight') {
        piece = (
          <Suspense fallback={<ProceduralLight object={object} enabled={lightEnabled} />}>
            <group>
              <PolyHavenModel asset="street_lamp_01" position={[0, 0, 0]} fitHeight={3.85} />
              <ContactShadow rx={1.1} rz={1.1} opacity={0.55} />
              {lightEnabled && <pointLight position={[0, 3.45, 0.45]} color={object.color || '#ffd18e'} intensity={32} distance={16} decay={2} />}
            </group>
          </Suspense>
        );
      } else {
        piece = <ProceduralLight object={object} enabled={lightEnabled} />;
      }
      break;
    case 'vegetation':
      if (object.variant === 'rock') {
        piece = (
          <Suspense fallback={<ProceduralVegetation object={object} />}>
            <group>
              <PolyHavenModel asset="rock_moss_set_01" position={[0, 0, 0]} fitHeight={0.78} />
              <ContactShadow rx={1.9} rz={1.9} opacity={0.65} />
            </group>
          </Suspense>
        );
      } else if (object.variant === 'dead_tree') {
        piece = (
          <Suspense fallback={<ProceduralVegetation object={object} />}>
            <group>
              <PolyHavenModel asset="dead_tree_trunk" position={[0, 0, 0]} fitHeight={3.7} />
              <ContactShadow rx={2.2} rz={2.2} opacity={0.68} />
            </group>
          </Suspense>
        );
      } else if (object.variant === 'bush') {
        piece = (
          <Suspense fallback={<ProceduralVegetation object={object} />}>
            <group>
              <PolyHavenModel asset="fern_02" position={[0, 0, 0]} fitHeight={0.82} />
              <ContactShadow rx={1.3} rz={1.3} opacity={0.5} />
            </group>
          </Suspense>
        );
      } else {
        piece = (
          <group>
            <ProceduralVegetation object={object} />
            <ContactShadow rx={2.1} rz={2.1} opacity={0.62} />
          </group>
        );
      }
      break;
    case 'npc':
      piece = (
        <CharacterAvatar
          character={{
            id: object.id,
            owner_id: 'npc',
            name: object.assetName || 'Personagem',
            description: object.variant || object.assetName || 'npc',
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            attributes: {},
            inventory: [],
            is_npc: true,
            is_visible: true,
            created_at: '',
            updated_at: '',
          }}
        />
      );
      break;
  }

  return (
    <group ref={groupRef} position={[x, y, z]} rotation={rotation} scale={scale} onClick={handleClick}>
      {piece}
      {isSelectedNpc && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.62, 28]} />
          <meshBasicMaterial color="#f5c276" transparent opacity={0.9} />
        </mesh>
      )}
      {isSelected && (
        <mesh>
          <boxGeometry args={[3.2, 3.2, 0.24]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.15} />
        </mesh>
      )}
    </group>
  );
}

function SelectedObjectTracker({
  selectedObjectId,
  selectedMeshRef,
  onObjectMove,
}: {
  selectedObjectId: string | null;
  selectedMeshRef: React.MutableRefObject<THREE.Object3D | null>;
  onObjectMove?: (id: string, position: { x: number; y: number; z: number }) => void;
}) {
  const lastPosition = useRef<{ x: number; y: number; z: number } | null>(null);

  useEffect(() => {
    lastPosition.current = null;
  }, [selectedObjectId]);

  useFrame(() => {
    if (!selectedObjectId || !selectedMeshRef.current || !onObjectMove) {
      lastPosition.current = null;
      return;
    }

    const position = selectedMeshRef.current.position;
    const next = { x: position.x, y: position.y, z: position.z };
    const previous = lastPosition.current;
    if (!previous) {
      lastPosition.current = next;
      return;
    }
    if (previous.x !== next.x || previous.y !== next.y || previous.z !== next.z) {
      lastPosition.current = next;
      onObjectMove(selectedObjectId, next);
    }
  });

  return null;
}

export function GameScene({
  characters,
  objects = [],
  quality = 'medium',
  template = 'none',
  selectedObjectId = null,
  selectedNpcId = null,
  onObjectSelect,
  onObjectMove,
  onFloorClick,
  onDoorClick,
  onNpcClick,
  embedded = false,
  environment,
  cameraBasisRef,
  cameraKeyboardEnabled = true,
}: {
  characters: Character[];
  objects?: SceneObject[];
  quality?: 'low' | 'medium' | 'high';
  template?: SceneTemplate;
  selectedObjectId?: string | null;
  selectedNpcId?: string | null;
  onObjectSelect?: (id: string | null) => void;
  onObjectMove?: (id: string, position: { x: number; y: number; z: number }) => void;
  onFloorClick?: (position: { x: number; z: number }) => void;
  onDoorClick?: (door: SceneObject) => void;
  onNpcClick?: (npc: SceneObject) => void;
  embedded?: boolean;
  environment?: SceneEnvironment;
  cameraBasisRef?: React.MutableRefObject<CameraGroundBasis>;
  cameraKeyboardEnabled?: boolean;
}) {
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const dpr = quality === 'low' ? 1 : quality === 'medium' ? Math.min(pixelRatio, 1.25) : Math.min(pixelRatio, 1.75);
  const enabledLightIds = useMemo(() => new Set(
    objects.filter((object) => object.kind === 'light')
      .slice(0, quality === 'low' ? 3 : quality === 'medium' ? 8 : 12)
      .map((object) => object.id)
  ), [objects, quality]);
  const controlsRef = useRef<any>(null);
  const selectedMeshRef = useRef<THREE.Object3D | null>(null);
  const [selectedMesh, setSelectedMesh] = useState<THREE.Object3D | null>(null);
  const meshRefs = useRef<Record<string, THREE.Object3D>>({});
  const meshToId = useRef<Record<string, string>>({});

  const registerMesh = (id: string, mesh: THREE.Object3D) => {
    meshRefs.current[id] = mesh;
    meshToId.current[mesh.uuid] = id;
    if (selectedObjectId === id) {
      selectedMeshRef.current = mesh;
      setSelectedMesh(mesh);
    }
  };



  useEffect(() => {
    const exists = selectedObjectId && objects.some((object) => object.id === selectedObjectId);
    const mesh = exists ? meshRefs.current[selectedObjectId] ?? null : null;
    selectedMeshRef.current = mesh;
    setSelectedMesh(mesh);
  }, [selectedObjectId, objects]);

  const dustPositions = useMemo(() => {
    const positions = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    return positions;
  }, []);

  const hasBattlemap = Boolean(environment?.battlemapUrl);
  const hasInteriorWalls = useMemo(
    () => objects.some((object) => object.kind === 'wall' || object.kind === 'wall_module'),
    [objects],
  );
  const visibleObjects = useMemo(() => {
    if (!hasBattlemap) return objects;
    // Em modo Mapa 2D Ilustrado, exibe apenas NPCs e luzes suaves sobre a arte 2D (sem portas 3D soltas sem parede)
    return objects.filter((object) => object.kind === 'npc' || (object.kind === 'light' && object.variant === 'ceiling_light'));
  }, [objects, hasBattlemap]);

  const isDay = environment?.timeOfDay === 'day';
  const isMoody = !isDay;
  const bgColor = hasInteriorWalls || hasBattlemap
    ? '#07090d'
    : isMoody
      ? '#0d121a'
      : (environment?.backgroundColor || '#4d6375');
  const fogColor = hasInteriorWalls || hasBattlemap
    ? '#090c12'
    : isMoody
      ? '#101722'
      : (environment?.fogColor || '#5e7487');
  const fogNear = environment?.weather === 'fog' ? 16 : 34;
  const fogFar = environment?.weather === 'fog' ? 68 : 112;

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [15.5, 17.5, 18.5], fov: 31 }}
      gl={{
        antialias: quality !== 'low',
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      performance={{ min: 0.5 }}
      style={{ position: embedded ? 'absolute' : 'fixed', inset: 0, background: bgColor }}
    >
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />
      <ambientLight intensity={hasBattlemap ? 0.85 : isMoody ? 0.36 : 0.54} color={environment?.ambientColor || '#9ab0c9'} />
      <hemisphereLight color={isMoody ? '#8da4bf' : '#d7e1eb'} groundColor="#1c120d" intensity={isMoody ? 0.52 : 0.8} />
      <directionalLight
        intensity={isMoody ? 1.65 : 2.35}
        color={isMoody ? '#a6bdd9' : '#d5e4f2'}
        position={[-14, 22, 16]}
        castShadow
        shadow-mapSize={quality === 'high' ? 2048 : 1024}
        shadow-camera-near={1}
        shadow-camera-far={86}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-bias={-0.00025}
      />
      <pointLight intensity={isMoody ? 0.42 : 0.6} color="#e29b58" position={[10, 8, 9]} />
      <OrbitControls ref={controlsRef} target={[0, 0.6, 0]} enablePan enableRotate enableZoom minDistance={4} maxDistance={66} maxPolarAngle={Math.PI / 2 - 0.05} />
      <CameraBasisSync basisRef={cameraBasisRef} />
      {cameraKeyboardEnabled && <CameraKeyboard controlsRef={controlsRef} />}
      <SelectedObjectTracker
        selectedObjectId={selectedObjectId}
        selectedMeshRef={selectedMeshRef}
        onObjectMove={onObjectMove}
      />

      <Suspense fallback={null}>
        {template === 'mansao' ? (
          <>
            <PbrRoom />
            <ManorProps />
          </>
        ) : hasBattlemap && environment?.battlemapUrl ? (
          <BattlemapBoard
            url={environment.battlemapUrl}
            size={environment.battlemapSize ?? 28}
            onFloorClick={onFloorClick}
          />
        ) : (!embedded || objects.length === 0) ? (
          <gridHelper args={[64, 64, 40, 40]} />
        ) : hasInteriorWalls ? (
          /* Plano invisível de clique para dioramas internos flutuantes estilo Enigma do Medo */
          <mesh
            position={[0, -0.01, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(event) => {
              if (event.delta > 6 || !onFloorClick) return;
              event.stopPropagation();
              onFloorClick({ x: event.point.x, z: event.point.z });
            }}
          >
            <planeGeometry args={[90, 90]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        ) : (
          /* Plano escuro infinito sob terrenos orgânicos com vinheta circular (zero borda quadrada!) */
          <mesh
            position={[0, -0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
            onClick={(event) => {
              if (event.delta > 6 || !onFloorClick) return;
              event.stopPropagation();
              onFloorClick({ x: event.point.x, z: event.point.z });
            }}
          >
            <planeGeometry args={[120, 120]} />
            <meshStandardMaterial color="#07090d" roughness={0.98} />
          </mesh>
        )}
        <GroundMist active={embedded && !hasBattlemap && objects.length > 0} />
        {visibleObjects.some((o) => o.kind === 'floor' && o.material === 'grass') && <InstancedGrassField />}
        {visibleObjects.map((object) => (
          <SceneObjectMesh
            key={object.id}
            object={object}
            isSelected={selectedObjectId === object.id}
            isSelectedNpc={selectedNpcId === object.id}
            onClick={onObjectSelect}
            onDoorClick={onDoorClick}
            onNpcClick={onNpcClick}
            onFloorClick={onFloorClick}
            registerMesh={registerMesh}
            lightEnabled={enabledLightIds.has(object.id)}
          />
        ))}
        {characters.map((character) => <CharacterMesh key={character.id} char={character} />)}
      </Suspense>

      {selectedObjectId && selectedMesh && (
        <TransformControls
          object={selectedMesh}
          mode="translate"
          space="world"
          size={1.5}
        />
      )}

      <WeatherParticles weather={environment?.weather} />
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.026} color="#ebb375" transparent opacity={0.34} sizeAttenuation />
      </points>
    </Canvas>
  );
}

useGLTF.preload(`${ASSETS}/models/ArmChair_01/ArmChair_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/GothicCabinet_01/GothicCabinet_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/Lantern_01/Lantern_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/Chandelier_02/Chandelier_02_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/WoodenTable_01/WoodenTable_01_1k.gltf`);
