import React, { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';

const StoneFirePitGltf: React.FC = () => {
  const meta = ASSET_REGISTRY.stone_fire_pit;
  const { scene } = useGLTF(meta.file);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return <primitive object={cloned} scale={1.15} castShadow receiveShadow />;
};

export interface ProcPropSpec {
  id: string;
  width: number;
  height: number;
  depth: number;
  collides: boolean;
}

/** Registro central de peças procedurais (`proc:<nome>`) para interiores e exteriores. */
export const PROC_PROPS: Record<string, ProcPropSpec> = {
  'proc:lab_bench': { id: 'proc:lab_bench', width: 2.2, height: 0.9, depth: 0.85, collides: true },
  'proc:flask_shelf': { id: 'proc:flask_shelf', width: 1.6, height: 2.0, depth: 0.45, collides: true },
  'proc:glass_tank': { id: 'proc:glass_tank', width: 1.1, height: 2.2, depth: 1.1, collides: true },
  'proc:gurney': { id: 'proc:gurney', width: 0.9, height: 0.85, depth: 2.0, collides: true },
  'proc:monitor_desk': { id: 'proc:monitor_desk', width: 1.8, height: 1.25, depth: 0.8, collides: true },
  'proc:metal_cabinet': { id: 'proc:metal_cabinet', width: 1.0, height: 1.9, depth: 0.55, collides: true },
  'proc:wall_pipe': { id: 'proc:wall_pipe', width: 0.3, height: 2.4, depth: 0.3, collides: false },
  'proc:ceiling_light': { id: 'proc:ceiling_light', width: 1.2, height: 0.12, depth: 0.4, collides: false },
  'proc:office_desk': { id: 'proc:office_desk', width: 1.6, height: 0.78, depth: 0.8, collides: true },
  'proc:bookshelf': { id: 'proc:bookshelf', width: 1.5, height: 2.1, depth: 0.42, collides: true },
  'proc:cell_bars': { id: 'proc:cell_bars', width: 2.4, height: 2.5, depth: 0.18, collides: true },
  well: { id: 'well', width: 1.8, height: 2.1, depth: 1.8, collides: true },
  campfire: { id: 'campfire', width: 1.5, height: 1.1, depth: 1.5, collides: true },
  lamp_post: { id: 'lamp_post', width: 0.35, height: 3.6, depth: 0.35, collides: true },
  bench: { id: 'bench', width: 1.8, height: 0.55, depth: 0.55, collides: true },
  cart: { id: 'cart', width: 2.2, height: 1.2, depth: 1.3, collides: true },
  woodpile: { id: 'woodpile', width: 1.4, height: 0.9, depth: 0.8, collides: true },
  fence: { id: 'fence', width: 2.4, height: 1.0, depth: 0.18, collides: true },
  'proc:anvil': { id: 'proc:anvil', width: 0.85, height: 0.95, depth: 0.55, collides: true },
  'proc:forge_hearth': { id: 'proc:forge_hearth', width: 1.9, height: 2.6, depth: 1.25, collides: true },
  'proc:weapon_rack': { id: 'proc:weapon_rack', width: 1.35, height: 1.6, depth: 0.45, collides: true },
  'proc:fountain': { id: 'proc:fountain', width: 3.4, height: 2.2, depth: 3.4, collides: true },
  'proc:market_stall': { id: 'proc:market_stall', width: 3.2, height: 2.5, depth: 2.1, collides: true },
  'proc:notice_board': { id: 'proc:notice_board', width: 1.8, height: 2.1, depth: 0.35, collides: true },
};

export function isProcProp(assetId: string): boolean {
  return assetId.startsWith('proc:') || assetId in PROC_PROPS;
}

export const ProceduralPropMesh: React.FC<{
  kind: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}> = ({ kind, position, rotationY = 0, scale = 1 }) => {
  const matMetal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b7280', metalness: 0.7, roughness: 0.35 }), []);
  const matDarkMetal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2f353d', metalness: 0.75, roughness: 0.4 }), []);
  const matWood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.88 }), []);
  const matStone = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7a756c', roughness: 0.92 }), []);
  const matWhite = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d9dee2', roughness: 0.55 }), []);
  const matGlass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#0891b2', emissiveIntensity: 0.65, transparent: true, opacity: 0.6, roughness: 0.1 }), []);
  const matScreen = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#22d3ee', emissiveIntensity: 0.85, roughness: 0.2 }), []);
  const matLight = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#e0f2fe', emissiveIntensity: 1.4, roughness: 0.1 }), []);
  const matAmber = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#f59e0b', emissiveIntensity: 1.2, roughness: 0.2 }), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {kind === 'well' && (
        <>
          <mesh position={[0, 0.45, 0]} material={matStone} castShadow receiveShadow>
            <cylinderGeometry args={[0.9, 0.95, 0.9, 12]} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.7, 0.7, 0.08, 12]} />
            <meshStandardMaterial color="#1f5f7a" roughness={0.15} metalness={0.3} />
          </mesh>
          <mesh position={[-0.78, 1.35, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 1.8, 0.14]} />
          </mesh>
          <mesh position={[0.78, 1.35, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 1.8, 0.14]} />
          </mesh>
          <mesh position={[0, 2.2, 0]} rotation={[0, Math.PI / 4, 0]} material={matWood} castShadow>
            <coneGeometry args={[1.35, 0.85, 4]} />
          </mesh>
        </>
      )}

      {kind === 'campfire' && (
        <>
          <Suspense fallback={null}>
            <StoneFirePitGltf />
          </Suspense>
          <mesh position={[0, 0.22, 0]} rotation={[0.3, 0.4, 1.3]} material={matWood}>
            <cylinderGeometry args={[0.07, 0.08, 0.85, 7]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} rotation={[-0.3, -0.6, 1.3]} material={matWood}>
            <cylinderGeometry args={[0.07, 0.08, 0.85, 7]} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <coneGeometry args={[0.26, 0.58, 7]} />
            <meshStandardMaterial color="#ffb347" emissive="#ff5e00" emissiveIntensity={1.8} transparent opacity={0.88} />
          </mesh>
          <pointLight position={[0, 0.85, 0]} color="#ff8c3a" intensity={4.2} distance={14} decay={2} />
        </>
      )}

      {kind === 'lamp_post' && (
        <>
          <mesh position={[0, 1.65, 0]} material={matDarkMetal} castShadow>
            <cylinderGeometry args={[0.07, 0.11, 3.3, 8]} />
          </mesh>
          <mesh position={[0, 3.35, 0]} material={matAmber}>
            <boxGeometry args={[0.28, 0.36, 0.28]} />
          </mesh>
        </>
      )}

      {kind === 'bench' && (
        <>
          <mesh position={[0, 0.42, 0]} material={matWood} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.1, 0.48]} />
          </mesh>
          <mesh position={[-0.72, 0.2, 0]} material={matDarkMetal} castShadow>
            <boxGeometry args={[0.1, 0.4, 0.42]} />
          </mesh>
          <mesh position={[0.72, 0.2, 0]} material={matDarkMetal} castShadow>
            <boxGeometry args={[0.1, 0.4, 0.42]} />
          </mesh>
        </>
      )}

      {kind === 'cart' && (
        <>
          <mesh position={[0, 0.65, 0]} material={matWood} castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.42, 1.15]} />
          </mesh>
          {[-0.65, 0.65].map((z) => (
            <mesh key={z} position={[0, 0.42, z]} rotation={[Math.PI / 2, 0, 0]} material={matDarkMetal} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.1, 12]} />
            </mesh>
          ))}
        </>
      )}

      {kind === 'woodpile' && (
        <>
          {[0, 0.22, 0.44].map((y, r) => (
            <mesh key={r} position={[0, 0.12 + y, 0]} rotation={[0, 0, Math.PI / 2]} material={matWood} castShadow receiveShadow>
              <cylinderGeometry args={[0.14 - r * 0.01, 0.14 - r * 0.01, 1.3 - r * 0.18, 8]} />
            </mesh>
          ))}
        </>
      )}

      {kind === 'fence' && (
        <>
          <mesh position={[-1.0, 0.5, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 1.0, 0.14]} />
          </mesh>
          <mesh position={[1.0, 0.5, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 1.0, 0.14]} />
          </mesh>
          <mesh position={[0, 0.35, 0]} material={matWood} castShadow>
            <boxGeometry args={[2.2, 0.1, 0.08]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} material={matWood} castShadow>
            <boxGeometry args={[2.2, 0.1, 0.08]} />
          </mesh>
        </>
      )}

      {kind === 'proc:lab_bench' && (
        <>
          <mesh position={[0, 0.45, 0]} material={matDarkMetal} castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.82, 0.78]} />
          </mesh>
          <mesh position={[0, 0.89, 0]} material={matWhite} receiveShadow>
            <boxGeometry args={[2.2, 0.06, 0.85]} />
          </mesh>
          <mesh position={[-0.6, 1.05, 0]} material={matGlass}>
            <cylinderGeometry args={[0.08, 0.11, 0.28, 8]} />
          </mesh>
          <mesh position={[0.4, 1.02, 0]} material={matScreen}>
            <boxGeometry args={[0.35, 0.22, 0.12]} />
          </mesh>
        </>
      )}

      {kind === 'proc:flask_shelf' && (
        <>
          <mesh position={[0, 1.0, 0]} material={matMetal} castShadow receiveShadow>
            <boxGeometry args={[1.6, 2.0, 0.42]} />
          </mesh>
          {[0.55, 1.05, 1.55].map((y) => (
            <mesh key={y} position={[0, y, 0.22]} material={matGlass}>
              <boxGeometry args={[1.3, 0.18, 0.12]} />
            </mesh>
          ))}
        </>
      )}

      {kind === 'proc:glass_tank' && (
        <>
          <mesh position={[0, 0.22, 0]} material={matDarkMetal} castShadow>
            <cylinderGeometry args={[0.56, 0.58, 0.44, 12]} />
          </mesh>
          <mesh position={[0, 1.15, 0]} material={matGlass}>
            <cylinderGeometry args={[0.48, 0.48, 1.5, 14]} />
          </mesh>
          <mesh position={[0, 2.05, 0]} material={matDarkMetal} castShadow>
            <cylinderGeometry args={[0.56, 0.56, 0.3, 12]} />
          </mesh>
        </>
      )}

      {kind === 'proc:gurney' && (
        <>
          <mesh position={[0, 0.42, 0]} material={matMetal} castShadow>
            <boxGeometry args={[0.72, 0.65, 1.75]} />
          </mesh>
          <mesh position={[0, 0.8, 0]} material={matWhite} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.12, 1.98]} />
          </mesh>
        </>
      )}

      {kind === 'proc:monitor_desk' && (
        <>
          <mesh position={[0, 0.38, 0]} material={matDarkMetal} castShadow receiveShadow>
            <boxGeometry args={[1.75, 0.76, 0.76]} />
          </mesh>
          <mesh position={[-0.35, 1.02, -0.15]} material={matScreen}>
            <boxGeometry args={[0.55, 0.38, 0.06]} />
          </mesh>
          <mesh position={[0.35, 1.02, -0.15]} material={matScreen}>
            <boxGeometry args={[0.55, 0.38, 0.06]} />
          </mesh>
        </>
      )}

      {kind === 'proc:metal_cabinet' && (
        <mesh position={[0, 0.95, 0]} material={matMetal} castShadow receiveShadow>
          <boxGeometry args={[1.0, 1.9, 0.55]} />
        </mesh>
      )}

      {kind === 'proc:wall_pipe' && (
        <mesh position={[0, 1.2, 0]} material={matMetal}>
          <cylinderGeometry args={[0.1, 0.1, 2.4, 8]} />
        </mesh>
      )}

      {kind === 'proc:ceiling_light' && (
        <mesh position={[0, 0, 0]} material={matLight}>
          <boxGeometry args={[1.2, 0.1, 0.4]} />
        </mesh>
      )}

      {kind === 'proc:office_desk' && (
        <mesh position={[0, 0.39, 0]} material={matWood} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.78, 0.8]} />
        </mesh>
      )}

      {kind === 'proc:bookshelf' && (
        <mesh position={[0, 1.05, 0]} material={matWood} castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.1, 0.42]} />
        </mesh>
      )}

      {kind === 'proc:cell_bars' && (
        <>
          {[-1.0, -0.6, -0.2, 0.2, 0.6, 1.0].map((x) => (
            <mesh key={x} position={[x, 1.25, 0]} material={matDarkMetal} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 2.5, 6]} />
            </mesh>
          ))}
        </>
      )}

      {kind === 'proc:anvil' && (
        <>
          {/* cepo de madeira */}
          <mesh position={[0, 0.28, 0]} material={matWood} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.3, 0.56, 10]} />
          </mesh>
          {/* base + corpo + chifre da bigorna */}
          <mesh position={[0, 0.61, 0]} material={matDarkMetal} castShadow>
            <boxGeometry args={[0.42, 0.1, 0.28]} />
          </mesh>
          <mesh position={[0, 0.74, 0]} material={matDarkMetal} castShadow>
            <boxGeometry args={[0.56, 0.18, 0.24]} />
          </mesh>
          <mesh position={[0.38, 0.76, 0]} rotation={[0, 0, -Math.PI / 2]} material={matDarkMetal} castShadow>
            <coneGeometry args={[0.1, 0.28, 8]} />
          </mesh>
        </>
      )}

      {kind === 'proc:forge_hearth' && (
        <>
          {/* base de pedra */}
          <mesh position={[0, 0.48, 0]} material={matStone} castShadow receiveShadow>
            <boxGeometry args={[1.85, 0.96, 1.2]} />
          </mesh>
          {/* brasas incandescentes */}
          <mesh position={[0, 0.99, 0.12]}>
            <boxGeometry args={[1.15, 0.12, 0.72]} />
            <meshStandardMaterial color="#ff9d2e" emissive="#ff4500" emissiveIntensity={2.0} roughness={0.6} />
          </mesh>
          {/* chama leve */}
          <mesh position={[0, 1.18, 0.12]}>
            <coneGeometry args={[0.28, 0.42, 7]} />
            <meshStandardMaterial color="#ffd27a" emissive="#ff6b00" emissiveIntensity={2.2} transparent opacity={0.85} />
          </mesh>
          {/* coifa / chaminé traseira */}
          <mesh position={[0, 1.75, -0.35]} material={matStone} castShadow>
            <boxGeometry args={[1.25, 1.6, 0.62]} />
          </mesh>
          <mesh position={[0, 1.7, 0.1]} rotation={[0.4, 0, 0]} material={matDarkMetal} castShadow>
            <boxGeometry args={[1.3, 0.12, 0.95]} />
          </mesh>
          <pointLight position={[0, 1.28, 0.45]} color="#ff7a29" intensity={5.2} distance={13} decay={2} />
        </>
      )}

      {kind === 'proc:weapon_rack' && (
        <>
          <mesh position={[-0.55, 0.75, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.1, 1.5, 0.12]} />
          </mesh>
          <mesh position={[0.55, 0.75, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.1, 1.5, 0.12]} />
          </mesh>
          <mesh position={[0, 0.35, 0]} material={matWood} castShadow>
            <boxGeometry args={[1.25, 0.08, 0.32]} />
          </mesh>
          <mesh position={[0, 1.18, 0]} material={matWood} castShadow>
            <boxGeometry args={[1.25, 0.08, 0.18]} />
          </mesh>
          {[-0.36, -0.12, 0.12, 0.36].map((x) => (
            <React.Fragment key={x}>
              <mesh position={[x, 0.88, 0.04]} material={matMetal} castShadow>
                <boxGeometry args={[0.05, 0.95, 0.03]} />
              </mesh>
              <mesh position={[x, 0.48, 0.04]} material={matDarkMetal}>
                <boxGeometry args={[0.16, 0.04, 0.05]} />
              </mesh>
            </React.Fragment>
          ))}
        </>
      )}

      {kind === 'proc:fountain' && (
        <>
          {/* bacia externa de pedra */}
          <mesh position={[0, 0.38, 0]} material={matStone} castShadow receiveShadow>
            <cylinderGeometry args={[1.65, 1.75, 0.76, 16]} />
          </mesh>
          {/* água */}
          <mesh position={[0, 0.64, 0]}>
            <cylinderGeometry args={[1.38, 1.38, 0.1, 16]} />
            <meshStandardMaterial color="#2b82a8" roughness={0.1} metalness={0.35} />
          </mesh>
          {/* coluna central + segunda bacia */}
          <mesh position={[0, 1.05, 0]} material={matStone} castShadow>
            <cylinderGeometry args={[0.26, 0.34, 1.1, 12]} />
          </mesh>
          <mesh position={[0, 1.48, 0]} material={matStone} castShadow>
            <cylinderGeometry args={[0.72, 0.36, 0.24, 14]} />
          </mesh>
          <mesh position={[0, 1.92, 0]} material={matStone} castShadow>
            <sphereGeometry args={[0.2, 10, 10]} />
          </mesh>
        </>
      )}

      {kind === 'proc:market_stall' && (
        <>
          {/* balcão */}
          <mesh position={[0, 0.5, 0.35]} material={matWood} castShadow receiveShadow>
            <boxGeometry args={[2.9, 1.0, 0.9]} />
          </mesh>
          {/* 4 postes */}
          {[-1.4, 1.4].map((x) =>
            [-0.75, 0.75].map((z) => (
              <mesh key={`st-${x}-${z}`} position={[x, 1.25, z]} material={matWood} castShadow>
                <boxGeometry args={[0.12, 2.5, 0.12]} />
              </mesh>
            )),
          )}
          {/* toldo listrado inclinado */}
          <mesh position={[0, 2.45, 0]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[3.25, 0.1, 2.15]} />
            <meshStandardMaterial color="#2b6cb0" roughness={0.85} />
          </mesh>
          {[-1.0, 0, 1.0].map((sx) => (
            <mesh key={`ms-${sx}`} position={[sx, 2.49, 0]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.45, 0.08, 2.16]} />
              <meshStandardMaterial color="#f5ebd6" roughness={0.85} />
            </mesh>
          ))}
          {/* mercadorias sobre o balcão */}
          <mesh position={[-0.75, 1.16, 0.35]} castShadow>
            <boxGeometry args={[0.55, 0.32, 0.45]} />
            <meshStandardMaterial color="#a67c52" roughness={0.9} />
          </mesh>
          <mesh position={[0.45, 1.14, 0.35]} castShadow>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshStandardMaterial color="#c94a38" roughness={0.7} />
          </mesh>
          <mesh position={[0.8, 1.14, 0.35]} castShadow>
            <sphereGeometry args={[0.15, 8, 8]} />
            <meshStandardMaterial color="#d4a017" roughness={0.7} />
          </mesh>
        </>
      )}

      {kind === 'proc:notice_board' && (
        <>
          <mesh position={[-0.75, 1.0, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 2.0, 0.14]} />
          </mesh>
          <mesh position={[0.75, 1.0, 0]} material={matWood} castShadow>
            <boxGeometry args={[0.14, 2.0, 0.14]} />
          </mesh>
          <mesh position={[0, 1.38, 0]} material={matWood} castShadow>
            <boxGeometry args={[1.6, 1.0, 0.12]} />
          </mesh>
          {/* pergaminhos pregados */}
          <mesh position={[-0.38, 1.46, 0.08]}>
            <boxGeometry args={[0.38, 0.46, 0.02]} />
            <meshStandardMaterial color="#e8dcbe" roughness={0.9} />
          </mesh>
          <mesh position={[0.28, 1.34, 0.08]}>
            <boxGeometry args={[0.34, 0.42, 0.02]} />
            <meshStandardMaterial color="#dfd1ad" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.98, 0]} rotation={[0.25, 0, 0]} material={matWood} castShadow>
            <boxGeometry args={[1.85, 0.1, 0.45]} />
          </mesh>
        </>
      )}
    </group>
  );
};
