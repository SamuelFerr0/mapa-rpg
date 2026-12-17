import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Character } from '@/types';

function Limb({ position, rotation = [0, 0, 0], length, radius, color }: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
  radius: number;
  color: string;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow>
      <capsuleGeometry args={[radius, length, 5, 10]} />
      <meshStandardMaterial color={color} roughness={0.82} />
    </mesh>
  );
}

/** Avatar low-poly vestido e articulado, sem downloads nem dependências extras. */
export default function CharacterAvatar({ character }: { character: Character }) {
  const group = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const coat = character.is_npc ? '#62414a' : '#263f5a';
  const coatDark = character.is_npc ? '#412d38' : '#182b40';
  const accent = character.is_npc ? '#b68a64' : '#9c7b52';
  const skin = character.is_npc ? '#b98e72' : '#c99b7a';
  const hair = character.is_npc ? '#241c1b' : '#352820';

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const time = clock.elapsedTime;
    if (group.current) group.current.position.y = Math.sin(time * 1.7) * 0.012;
    if (leftArm.current) leftArm.current.rotation.x = Math.sin(time * 1.2) * 0.035;
    if (rightArm.current) rightArm.current.rotation.x = -Math.sin(time * 1.2) * 0.035;
  });

  return (
    <group position={[character.position.x, 0, character.position.z]} rotation={[0, character.rotation.y || 0, 0]}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.43, 32]} />
        <meshBasicMaterial color="#050608" transparent opacity={0.35} depthWrite={false} />
      </mesh>

      <group ref={group}>
        {/* Botas e pernas */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.15, 0, 0]}>
            <mesh position={[0, 0.1, 0.055]} castShadow>
              <boxGeometry args={[0.22, 0.18, 0.38]} />
              <meshStandardMaterial color="#171a20" roughness={0.72} />
            </mesh>
            <Limb position={[0, 0.42, 0]} length={0.48} radius={0.105} color="#252a34" />
            <Limb position={[0, 0.82, 0]} length={0.36} radius={0.12} color="#2d3340" />
          </group>
        ))}

        {/* Casaco com cintura, ombros e gola */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.31, 0.38, 0.72, 8]} />
          <meshStandardMaterial color={coat} roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.36, 0]} castShadow>
          <boxGeometry args={[0.67, 0.18, 0.35]} />
          <meshStandardMaterial color={coat} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.94, 0.015]} castShadow>
          <boxGeometry args={[0.66, 0.09, 0.36]} />
          <meshStandardMaterial color="#241c19" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.945, 0.205]} castShadow>
          <boxGeometry args={[0.1, 0.075, 0.025]} />
          <meshStandardMaterial color={accent} metalness={0.45} roughness={0.35} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.13, 1.48, 0.16]} rotation={[0, 0, side * 0.48]} castShadow>
            <boxGeometry args={[0.22, 0.25, 0.055]} />
            <meshStandardMaterial color={coatDark} roughness={0.88} />
          </mesh>
        ))}
        {[1.36, 1.22, 1.08].map((height) => (
          <mesh key={height} position={[0.035, height, 0.325]} castShadow>
            <sphereGeometry args={[0.018, 8, 6]} />
            <meshStandardMaterial color={accent} metalness={0.4} roughness={0.4} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.2, 1.08, 0.315]} rotation={[0, 0, side * 0.12]} castShadow>
            <boxGeometry args={[0.17, 0.035, 0.025]} />
            <meshStandardMaterial color={coatDark} roughness={0.9} />
          </mesh>
        ))}

        {/* Braços, mangas e mãos */}
        <group ref={leftArm} position={[-0.37, 1.39, 0]} rotation={[0.04, 0, -0.12]}>
          <Limb position={[-0.07, -0.2, 0]} rotation={[0, 0, -0.16]} length={0.38} radius={0.095} color={coat} />
          <Limb position={[-0.12, -0.52, 0.035]} rotation={[0.08, 0, -0.04]} length={0.31} radius={0.08} color={coatDark} />
          <mesh position={[-0.13, -0.72, 0.06]} castShadow>
            <sphereGeometry args={[0.09, 12, 9]} />
            <meshStandardMaterial color={skin} roughness={0.82} />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.37, 1.39, 0]} rotation={[0.04, 0, 0.12]}>
          <Limb position={[0.07, -0.2, 0]} rotation={[0, 0, 0.16]} length={0.38} radius={0.095} color={coat} />
          <Limb position={[0.12, -0.52, 0.035]} rotation={[0.08, 0, 0.04]} length={0.31} radius={0.08} color={coatDark} />
          <mesh position={[0.13, -0.72, 0.06]} castShadow>
            <sphereGeometry args={[0.09, 12, 9]} />
            <meshStandardMaterial color={skin} roughness={0.82} />
          </mesh>
        </group>

        {/* Pescoço e cabeça com rosto */}
        <mesh position={[0, 1.58, 0]} castShadow>
          <cylinderGeometry args={[0.105, 0.12, 0.18, 12]} />
          <meshStandardMaterial color={skin} roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.79, 0.015]} scale={[0.86, 1.02, 0.9]} castShadow>
          <sphereGeometry args={[0.245, 24, 18]} />
          <meshStandardMaterial color={skin} roughness={0.78} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.215, 1.79, 0.005]} scale={[0.42, 0.68, 0.35]} castShadow>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshStandardMaterial color={skin} roughness={0.82} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.083, 1.82, 0.213]} scale={[1, 0.72, 0.42]} castShadow>
              <sphereGeometry args={[0.026, 10, 8]} />
              <meshStandardMaterial color="#171b22" roughness={0.35} />
            </mesh>
            <mesh position={[side * 0.083, 1.865, 0.209]} rotation={[0, 0, side * -0.08]} castShadow>
              <boxGeometry args={[0.075, 0.014, 0.018]} />
              <meshStandardMaterial color={hair} roughness={0.9} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.775, 0.244]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.032, 0.075, 8]} />
          <meshStandardMaterial color={skin} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.705, 0.219]} castShadow>
          <boxGeometry args={[0.09, 0.012, 0.015]} />
          <meshStandardMaterial color="#704b43" roughness={0.8} />
        </mesh>

        {/* Cabelo com volume e contorno, não apenas esfera na cabeça */}
        <mesh position={[0, 1.93, -0.02]} scale={[0.91, 0.58, 0.91]} castShadow>
          <sphereGeometry args={[0.25, 20, 14]} />
          <meshStandardMaterial color={hair} roughness={0.94} />
        </mesh>
        <mesh position={[0, 1.82, -0.17]} scale={[0.88, 0.82, 0.55]} castShadow>
          <sphereGeometry args={[0.21, 18, 12]} />
          <meshStandardMaterial color={hair} roughness={0.94} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.17, 1.88, 0.11]} rotation={[0, 0, side * 0.25]} castShadow>
            <boxGeometry args={[0.08, 0.19, 0.09]} />
            <meshStandardMaterial color={hair} roughness={0.95} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
