import * as THREE from 'three';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { Character, SceneObject } from '@/types';

const ASSETS = '/assets/polyhaven';
const MATERIALS = `${ASSETS}/textures`;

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

function PolyHavenModel({ asset, position, scale = 1, rotationY = 0 }: {
  asset: string;
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  const { scene } = useGLTF(`${ASSETS}/models/${asset}/${asset}_1k.gltf`);
  const clone = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    return model;
  }, [scene]);

  return <primitive object={clone} position={position} rotation={[0, rotationY, 0]} scale={scale} />;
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

function CameraKeyboard({ controlsRef }: { controlsRef: React.RefObject<any> }) {
  const { camera } = useThree();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) return;

      const key = event.key.toLowerCase();
      if (!['w', 'a', 's', 'd'].includes(key)) return;
      event.preventDefault();

      const forward = camera.getWorldDirection(new THREE.Vector3());
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const step = event.shiftKey ? 1.1 : 0.45;
      const movement = new THREE.Vector3();

      if (key === 'w') movement.addScaledVector(forward, step);
      if (key === 's') movement.addScaledVector(forward, -step);
      if (key === 'a') movement.addScaledVector(right, -step);
      if (key === 'd') movement.addScaledVector(right, step);

      camera.position.add(movement);
      const controls = controlsRef.current;
      if (controls) {
        controls.target.add(movement);
        controls.update();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [camera, controlsRef]);

  return null;
}

function CharacterMesh({ char }: { char: Character }) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 2) * 0.025;
  });

  return (
    <group ref={ref} position={[char.position.x, 0, char.position.z]} rotation={[0, char.rotation.y || 0, 0]}>
      <mesh position={[0, 0.03, 0]}>
        <circleGeometry args={[0.4, 24]} />
        <meshBasicMaterial color="#08090a" transparent opacity={0.3} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.25, 0.75, 8, 16]} />
        <meshStandardMaterial color={char.is_npc ? '#53434a' : '#354554'} roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.25, 20, 20]} />
        <meshStandardMaterial color="#bc9a80" roughness={0.82} />
      </mesh>
    </group>
  );
}

function SceneObjectMesh({ object }: { object: SceneObject }) {
  const { x, y, z } = object.position;
  const rotation: [number, number, number] = [0, object.rotationY, 0];

  if (object.kind === 'asset' && object.assetId) {
    return <PolyHavenModel asset={object.assetId} position={[x, y, z]} scale={1.4} rotationY={object.rotationY} />;
  }

  switch (object.kind) {
    case 'wall':
      return (
        <mesh position={[x, y + 1.5, z]} rotation={rotation} castShadow receiveShadow>
          <boxGeometry args={[3, 3, 0.24]} />
          <meshStandardMaterial color="#786e60" roughness={0.95} />
        </mesh>
      );
    case 'door':
      return (
        <mesh position={[x, y + 1.1, z]} rotation={rotation} castShadow>
          <boxGeometry args={[1.1, 2.2, 0.16]} />
          <meshStandardMaterial color="#644b36" roughness={0.9} />
        </mesh>
      );
    case 'window':
      return (
        <mesh position={[x, y + 1.5, z]} rotation={rotation}>
          <boxGeometry args={[1.4, 1, 0.12]} />
          <meshStandardMaterial color="#8a9ba0" emissive="#344753" roughness={0.28} />
        </mesh>
      );
    case 'floor':
      return (
        <mesh position={[x, y + 0.03, z]} rotation={[-Math.PI / 2, 0, object.rotationY]} receiveShadow>
          <planeGeometry args={[4, 4]} />
          <meshStandardMaterial color="#84735e" roughness={0.9} />
        </mesh>
      );
    case 'furniture':
      return (
        <mesh position={[x, y + 0.55, z]} rotation={rotation} castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.1, 0.9]} />
          <meshStandardMaterial color="#65503c" roughness={0.9} />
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
      return null;
    case 'npc':
      return (
        <group position={[x, y, z]} rotation={rotation}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <capsuleGeometry args={[0.28, 0.8, 5, 10]} />
            <meshStandardMaterial color="#59474b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.55, 0]} castShadow>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshStandardMaterial color="#c3a389" roughness={0.84} />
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
  const controlsRef = useRef<any>(null);
  const dustPositions = useMemo(() => {
    const positions = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 23;
      positions[i * 3 + 1] = Math.random() * 7;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20 - 1;
    }
    return positions;
  }, []);

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [0, 7, 11], fov: 50 }}
      gl={{ antialias: quality !== 'low', alpha: true }}
      style={{ position: 'fixed', inset: 0, background: '#20272b' }}
    >
      <color attach="background" args={['#20272b']} />
      <fog attach="fog" args={['#20272b', 25, 60]} />
      <ambientLight intensity={0.95} color="#c3c8c8" />
      <hemisphereLight color="#d7e1eb" groundColor="#514941" intensity={1.25} />
      <directionalLight
        intensity={3.2}
        color="#afc5d5"
        position={[-7, 11, 12]}
        castShadow
        shadow-mapSize={2048}
        shadow-bias={-0.00015}
      />
      <pointLight intensity={0.65} color="#748eaa" position={[8, 7, 7]} />
      <OrbitControls ref={controlsRef} target={[0, 2.35, -2.2]} enablePan enableRotate enableZoom minDistance={4} maxDistance={24} maxPolarAngle={Math.PI / 2 - 0.04} />
      <CameraKeyboard controlsRef={controlsRef} />

      <Suspense fallback={null}>
        <PbrRoom />
        <ManorProps />
        {objects.map((object) => <SceneObjectMesh key={object.id} object={object} />)}
        {characters.map((character) => <CharacterMesh key={character.id} char={character} />)}
      </Suspense>

      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.022} color="#d6c6a9" transparent opacity={0.28} sizeAttenuation />
      </points>
    </Canvas>
  );
}

useGLTF.preload(`${ASSETS}/models/ArmChair_01/ArmChair_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/GothicCabinet_01/GothicCabinet_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/Lantern_01/Lantern_01_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/Chandelier_02/Chandelier_02_1k.gltf`);
useGLTF.preload(`${ASSETS}/models/WoodenTable_01/WoodenTable_01_1k.gltf`);
