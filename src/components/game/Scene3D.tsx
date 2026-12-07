import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import type { Character, SceneObject } from '@/types';

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function makeGrassTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f331f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = `rgba(${rand(25, 65)},${rand(70, 120)},${rand(25, 65)},${rand(0.15, 0.45)})`;
    ctx.beginPath();
    ctx.arc(rand(0, size), rand(0, size), rand(4, 14), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  return tex;
}

function makeStoneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3a3a3f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(${rand(30, 70)},${rand(30, 70)},${rand(35, 75)},${rand(0.3, 0.8)})`;
    ctx.beginPath();
    ctx.arc(rand(0, size), rand(0, size), rand(2, 8), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function makeWoodTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#4a3728');
  grad.addColorStop(0.5, '#6b4f3a');
  grad.addColorStop(1, '#4a3728');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = `rgba(20,12,6,${rand(0.15, 0.45)})`;
    ctx.lineWidth = rand(1, 3);
    ctx.beginPath();
    ctx.moveTo(rand(0, size), rand(0, size));
    ctx.bezierCurveTo(
      rand(0, size), rand(0, size),
      rand(0, size), rand(0, size),
      rand(0, size), rand(0, size)
    );
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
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
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#2b2218',
    roughness: 0.9,
    metalness: 0.05,
    map: makeWoodTexture(),
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#4a4444',
    roughness: 0.85,
    metalness: 0.1,
    map: makeStoneTexture(),
  });

  return (
    <group position={[x, sy / 2, z]}>
      <mesh geometry={new THREE.BoxGeometry(sx, sy, sz)} material={wallMat} castShadow receiveShadow />
      <mesh
        geometry={new THREE.ConeGeometry(Math.max(sx, sz) * 0.62, sy * 0.6, 4)}
        material={roofMat}
        position={[0, sy + sy * 0.3, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={new THREE.BoxGeometry(sx * 0.28, sy * 0.5, 0.06)}
        material={new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.7 })}
        position={[0, 0.05, sz / 2 + 0.031]}
        castShadow
      />
      <mesh
        geometry={new THREE.BoxGeometry(sx * 0.35, sy * 0.3, 0.06)}
        material={new THREE.MeshStandardMaterial({
          color: '#2a3a4a',
          roughness: 0.15,
          metalness: 0.9,
          emissive: '#ffd88a',
          emissiveIntensity: 1.5,
        })}
        position={[0, sy * 0.45, sz / 2 + 0.031]}
        castShadow
      />
    </group>
  );
}

interface TreeProps {
  x: number;
  z: number;
  s?: number;
}

function DeadTree({ x, z, s = 1 }: TreeProps) {
  const h = rand(5, 9) * s;
  return (
    <group position={[x, h / 2, z]}>
      <mesh>
        <cylinderGeometry args={[0.18 * s, 0.22 * s, h, 8]} />
        <meshStandardMaterial color="#3a2f2a" roughness={1} metalness={0} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.2 * s, h * 0.6, 0]} rotation={[0, 0, side * 0.4]}>
          <cylinderGeometry args={[0.09 * s, 0.11 * s, h * 0.5, 6]} />
          <meshStandardMaterial color="#352b26" roughness={1} metalness={0} />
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
          <meshStandardMaterial color="#14452b" roughness={0.9} metalness={0} />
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

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [0, 7, 14], fov: 45 }}
      gl={{ antialias: quality !== 'low', alpha: true }}
      style={{ position: 'fixed', inset: 0, background: '#0b0c10' }}
    >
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
      <OrbitControls enablePan enableRotate enableZoom minDistance={4} maxDistance={55} maxPolarAngle={Math.PI / 2 - 0.05} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial
          color="#243324"
          roughness={1}
          metalness={0}
          map={makeGrassTexture()}
        />
      </mesh>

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
      <Building x={0} z={10} sx={4} sz={5} sy={3} />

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
