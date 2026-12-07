import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import type { Character, SceneObject } from '@/types';

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function makeSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#7da8bf');
  gradient.addColorStop(0.55, '#b8c5c2');
  gradient.addColorStop(1, '#d6d3c4');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeDirtTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b7b62';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4200; i++) {
    const shade = Math.round(rand(82, 166));
    ctx.fillStyle = `rgba(${shade},${Math.round(shade * 0.88)},${Math.round(shade * 0.72)},${rand(0.12, 0.42)})`;
    ctx.beginPath();
    ctx.ellipse(rand(0, size), rand(0, size), rand(1, 4), rand(1, 3), rand(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 14);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGrassTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#536b4c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    const shade = Math.round(rand(62, 132));
    ctx.fillStyle = `rgba(${Math.round(shade * 0.72)},${shade},${Math.round(shade * 0.62)},${rand(0.12, 0.32)})`;
    ctx.beginPath();
    ctx.ellipse(rand(0, size), rand(0, size), rand(1, 5), rand(2, 9), rand(-0.4, 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 48; i++) {
    ctx.strokeStyle = `rgba(190, 184, 155, ${rand(0.08, 0.18)})`;
    ctx.lineWidth = rand(1, 3);
    ctx.beginPath();
    ctx.moveTo(rand(0, size), rand(0, size));
    ctx.lineTo(rand(0, size), rand(0, size));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStoneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#77766f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 620; i++) {
    const shade = Math.round(rand(92, 154));
    ctx.fillStyle = `rgba(${shade},${shade - rand(0, 8)},${shade - rand(2, 12)},${rand(0.12, 0.38)})`;
    ctx.beginPath();
    ctx.ellipse(rand(0, size), rand(0, size), rand(3, 13), rand(2, 7), rand(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let y = 24; y < size; y += 42) {
    ctx.strokeStyle = 'rgba(34, 34, 32, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#70573e');
  grad.addColorStop(0.5, '#a1815d');
  grad.addColorStop(1, '#70573e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 42; i++) {
    const y = rand(0, size);
    ctx.strokeStyle = `rgba(28, 17, 10, ${rand(0.05, 0.16)})`;
    ctx.lineWidth = rand(1, 2.5);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.28, y + rand(-3, 3), size * 0.72, y + rand(-3, 3), size, y + rand(-3, 3));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface BuildingProps {
  x: number;
  z: number;
  sx?: number;
  sz?: number;
  sy?: number;
}

function Building({ x, z, sx = 5, sz = 6, sy = 3.2 }: BuildingProps) {
  const roofTexture = useMemo(makeWoodTexture, []);
  const wallTexture = useMemo(makeStoneTexture, []);
  const foundationTexture = useMemo(makeStoneTexture, []);
  const roofMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#ad987a',
    roughness: 0.86,
    metalness: 0.02,
    map: roofTexture,
  }), [roofTexture]);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#b8b2a5',
    roughness: 0.94,
    metalness: 0,
    map: wallTexture,
  }), [wallTexture]);
  const foundationMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#aaa69c',
    map: foundationTexture,
    roughness: 1,
  }), [foundationTexture]);
  const beamMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#70543b', roughness: 0.88 }), []);

  return (
    <group position={[x, sy / 2, z]}>
      <mesh geometry={new THREE.BoxGeometry(sx, sy, sz)} material={wallMat} castShadow receiveShadow />
      <mesh geometry={new THREE.BoxGeometry(sx * 0.68, 0.2, sz * 1.14)} material={roofMat} position={[-sx * 0.22, sy / 2 + 0.76, 0]} rotation={[0, 0, 0.46]} castShadow receiveShadow />
      <mesh geometry={new THREE.BoxGeometry(sx * 0.68, 0.2, sz * 1.14)} material={roofMat} position={[sx * 0.22, sy / 2 + 0.76, 0]} rotation={[0, 0, -0.46]} castShadow receiveShadow />
      <mesh geometry={new THREE.BoxGeometry(0.24, 0.2, sz * 1.16)} material={beamMat} position={[0, sy / 2 + 1.48, 0]} castShadow />

      {[-1, 1].map((side) => (
        <mesh key={`post-${side}`} geometry={new THREE.BoxGeometry(0.16, sy, 0.08)} material={beamMat} position={[side * (sx / 2 - 0.16), 0, sz / 2 + 0.04]} castShadow />
      ))}
      <mesh geometry={new THREE.BoxGeometry(sx * 0.25, sy * 0.58, 0.1)} material={beamMat} position={[0, -sy * 0.21, sz / 2 + 0.055]} castShadow />
      <mesh geometry={new THREE.BoxGeometry(sx * 0.21, sy * 0.48, 0.035)} material={new THREE.MeshStandardMaterial({ color: '#806344', roughness: 0.8 })} position={[0, -sy * 0.21, sz / 2 + 0.112]} />

      {[-1, 1].map((side) => (
        <group key={`window-${side}`} position={[side * sx * 0.29, sy * 0.13, sz / 2 + 0.055]}>
          <mesh><boxGeometry args={[0.84, 0.78, 0.08]} /><meshStandardMaterial color="#493b2c" roughness={0.8} /></mesh>
          <mesh position={[0, 0, 0.05]}><boxGeometry args={[0.66, 0.59, 0.035]} /><meshStandardMaterial color="#889b9c" roughness={0.25} metalness={0.12} emissive="#dca867" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0, 0, 0.075]}><boxGeometry args={[0.045, 0.59, 0.025]} /><meshStandardMaterial color="#775b3e" roughness={0.8} /></mesh>
          <mesh position={[0, 0, 0.075]}><boxGeometry args={[0.66, 0.04, 0.025]} /><meshStandardMaterial color="#775b3e" roughness={0.8} /></mesh>
        </group>
      ))}

      <mesh geometry={new THREE.BoxGeometry(sx + 0.18, 0.28, sz + 0.18)} material={foundationMat} position={[0, -sy / 2 + 0.12, 0]} receiveShadow />
    </group>
  );
}

interface TreeProps {
  x: number;
  z: number;
  s?: number;
}

function DeadTree({ x, z, s = 1 }: TreeProps) {
  const h = useMemo(() => rand(5, 9) * s, [s]);
  const branches = useMemo(() => Array.from({ length: 8 }, (_, index) => {
    const angle = index * 2.4 + rand(-0.25, 0.25);
    const length = rand(1.1, 2.1) * s;
    const direction = new THREE.Vector3(Math.cos(angle) * 0.8, 0.75, Math.sin(angle) * 0.8).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    const euler = new THREE.Euler().setFromQuaternion(quaternion);
    return {
      key: index,
      length,
      position: [direction.x * length * 0.28, h * (0.32 + (index % 4) * 0.14), direction.z * length * 0.28] as [number, number, number],
      rotation: [euler.x, euler.y, euler.z] as [number, number, number],
    };
  }), [h, s]);

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.14 * s, 0.27 * s, h, 9]} />
        <meshStandardMaterial color="#665143" roughness={1} />
      </mesh>
      {branches.map((branch) => (
        <mesh key={branch.key} position={branch.position} rotation={branch.rotation} castShadow>
          <cylinderGeometry args={[0.025 * s, 0.085 * s, branch.length, 6]} />
          <meshStandardMaterial color="#715b48" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function PineTree({ x, z, s = 1 }: TreeProps) {
  return (
    <group position={[x, 0, z]}>
      <mesh>
        <cylinderGeometry args={[0.22 * s, 0.28 * s, 1.4 * s, 8]} />
        <meshStandardMaterial color="#5a4a3a" roughness={1} metalness={0} />
      </mesh>
      {[0.4, 0.75, 1.1].map((y, i) => (
        <mesh key={i} position={[0, y * s, 0]}>
          <coneGeometry args={[1.6 * s - i * 0.35 * s, 0.8 * s, 8]} />
          <meshStandardMaterial color="#345e42" roughness={0.94} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

interface CharacterMeshProps {
  char: Character;
}

function CharacterMesh({ char }: CharacterMeshProps) {
  const ref = useRef<THREE.Group>(null);

  useFrame(() => {
    if (ref.current) {
      ref.current.position.y = Math.sin(Date.now() * 0.002) * 0.03;
    }
  });

  const skin = '#e8b892';
  const cloth = char.is_npc ? '#5b2c3a' : '#2f4a5c';

  return (
    <group ref={ref} position={[char.position.x, 0, char.position.z]} rotation={[0, char.rotation.y || 0, 0]}>
      <mesh position={[0, 0.02, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="black" transparent opacity={0.35} />
      </mesh>
      <mesh>
        <capsuleGeometry args={[0.3, 0.7, 8, 16]} />
        <meshStandardMaterial color={cloth} roughness={0.9} metalness={0.1} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <sphereGeometry args={[0.32, 16, 16]} />
        <meshStandardMaterial color={skin} roughness={0.8} metalness={0.1} />
      </mesh>
    </group>
  );
}

function SceneObjectMesh({ object }: { object: SceneObject }) {
  const { x, y, z } = object.position;
  const rotation: [number, number, number] = [0, object.rotationY, 0];

  switch (object.kind) {
    case 'wall':
      return (
        <mesh position={[x, y + 1.5, z]} rotation={rotation} castShadow receiveShadow>
          <boxGeometry args={[3, 3, 0.24]} />
          <meshStandardMaterial color="#57514a" roughness={0.92} />
        </mesh>
      );
    case 'door':
      return (
        <mesh position={[x, y + 1.1, z]} rotation={rotation} castShadow>
          <boxGeometry args={[1.1, 2.2, 0.16]} />
          <meshStandardMaterial color="#513a2b" roughness={0.82} />
        </mesh>
      );
    case 'window':
      return (
        <mesh position={[x, y + 1.5, z]} rotation={rotation}>
          <boxGeometry args={[1.4, 1, 0.12]} />
          <meshStandardMaterial color="#75909b" emissive="#293b43" roughness={0.24} metalness={0.35} />
        </mesh>
      );
    case 'floor':
      return (
        <mesh position={[x, y + 0.03, z]} rotation={[-Math.PI / 2, 0, object.rotationY]} receiveShadow>
          <planeGeometry args={[4, 4]} />
          <meshStandardMaterial color="#594b3b" roughness={0.94} />
        </mesh>
      );
    case 'furniture':
      return (
        <mesh position={[x, y + 0.55, z]} rotation={rotation} castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.1, 0.9]} />
          <meshStandardMaterial color="#49382b" roughness={0.86} />
        </mesh>
      );
    case 'light':
      return (
        <group position={[x, y + 2, z]}>
          <pointLight color="#ffbd72" intensity={18} distance={10} />
          <mesh>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshBasicMaterial color="#ffd18a" />
          </mesh>
        </group>
      );
    case 'vegetation':
      return (
        <group position={[x, y, z]} rotation={rotation}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.2, 1.4, 8]} />
            <meshStandardMaterial color="#49362a" roughness={1} />
          </mesh>
          <mesh position={[0, 1.8, 0]} castShadow>
            <coneGeometry args={[1, 2, 9]} />
            <meshStandardMaterial color="#294335" roughness={0.95} />
          </mesh>
        </group>
      );
    case 'npc':
      return (
        <group position={[x, y, z]} rotation={rotation}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <capsuleGeometry args={[0.28, 0.8, 5, 10]} />
            <meshStandardMaterial color="#6c3942" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.55, 0]} castShadow>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshStandardMaterial color="#c69b7b" roughness={0.8} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

export function GameScene({
  characters,
  objects = [],
  quality = 'medium',
}: {
  characters: Character[];
  objects?: SceneObject[];
  quality?: 'low' | 'medium' | 'high';
}) {
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const dpr = quality === 'low' ? 1 : quality === 'medium' ? Math.min(pixelRatio, 1.5) : Math.min(pixelRatio, 2);
  const particlePositions = useMemo(() => {
    const positions = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) {
      positions[i * 3] = rand(-35, 35);
      positions[i * 3 + 1] = rand(0.5, 12);
      positions[i * 3 + 2] = rand(-35, 35);
    }
    return positions;
  }, []);
  const skyTexture = useMemo(makeSkyTexture, []);
  const grassTexture = useMemo(makeGrassTexture, []);
  const dirtTexture = useMemo(makeDirtTexture, []);

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [0, 12, 28], fov: 45 }}
      gl={{ antialias: quality !== 'low', alpha: true }}
      style={{ position: 'fixed', inset: 0, background: '#9aa9a5' }}
    >
      <color attach="background" args={['#b8c5c2']} />
      <fog attach="fog" args={['#b8c5c2', 38, 110]} />
      <mesh renderOrder={-100}>
        <sphereGeometry args={[95, 32, 24]} />
        <meshBasicMaterial map={skyTexture} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>
      <ambientLight intensity={1.35} color="#d6d3ce" />
      <hemisphereLight color="#d7e1ef" groundColor="#52614b" intensity={1.2} />
      <directionalLight
        intensity={2.8}
        color="#e8e2d0"
        position={[12, 18, 8]}
        castShadow
        shadow-mapSize={2048}
        shadow-bias={-0.0001}
      />
      <pointLight intensity={0.6} color="#4a6fa5" position={[-12, 6, -8]} />
      <OrbitControls target={[0, 1.2, 0]} enablePan enableRotate enableZoom minDistance={8} maxDistance={75} maxPolarAngle={Math.PI / 2 - 0.05} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial
          color="#84976f"
          roughness={1}
          metalness={0}
          map={grassTexture}
        />
      </mesh>

      {/* worn earth track leads the eye through the village */}
      <mesh position={[0, 0.025, 1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.2, 76]} />
        <meshStandardMaterial color="#ab9b7c" roughness={1} map={dirtTexture} />
      </mesh>
      {[-2.2, 2.2].map((x) => (
        <group key={x}>
          {[-10, -3, 5, 12].map((z, index) => (
            <mesh key={`${x}-${z}`} position={[x + Math.sin(index * 2) * 0.25, 0.12, z]} rotation={[0, index * 0.6, 0]} castShadow receiveShadow>
              <sphereGeometry args={[0.16 + (index % 2) * 0.06, 9, 7]} />
              <meshStandardMaterial color="#77776f" roughness={0.96} />
            </mesh>
          ))}
        </group>
      ))}

      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.35}
          transparent
          opacity={0.35}
          color="#9fb3c8"
          sizeAttenuation
        />
      </points>

      <Building x={-6} z={-4} sx={5} sz={6} sy={3.2} />
      <Building x={6} z={-8} sx={4} sz={5} sy={2.8} />
      <Building x={-10} z={8} sx={5.5} sz={5} sy={3} />
      <Building x={12} z={4} sx={4.5} sz={5.5} sy={2.6} />
      <Building x={0} z={-16} sx={4} sz={5} sy={3} />

      <DeadTree x={-14} z={-12} s={1} />
      <DeadTree x={-16} z={-4} s={0.9} />
      <DeadTree x={14} z={-10} s={1.1} />
      <DeadTree x={16} z={2} s={0.95} />
      <DeadTree x={-12} z={10} s={1} />
      <DeadTree x={10} z={14} s={1} />

      <PineTree x={-22} z={-22} s={1} />
      <PineTree x={22} z={-20} s={1} />
      <PineTree x={-24} z={18} s={0.9} />
      <PineTree x={24} z={16} s={1} />

      {objects.map((object) => (
        <SceneObjectMesh key={object.id} object={object} />
      ))}

      {characters.map((c) => (
        <CharacterMesh key={c.id} char={c} />
      ))}
    </Canvas>
  );
}