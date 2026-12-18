import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Character } from '@/types';
import { getStandeeTexture } from './standeeArt';

/**
 * Standee 2.5D ilustrado em base circular de miniatura RPG (estilo A Vigília),
 * com suporte opcional a portrait_url e sombra recortada por alphaTest.
 */
export default function CharacterAvatar({ character }: { character: Character }) {
  const standeeRef = useRef<THREE.Group>(null);
  const billboardRef = useRef<THREE.Group>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [customTexture, setCustomTexture] = useState<THREE.Texture | null>(null);

  const proceduralTexture = useMemo(() => getStandeeTexture(character), [character]);
  const activeTexture = customTexture ?? proceduralTexture;

  const depthMaterial = useMemo(() => new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: activeTexture,
    alphaTest: 0.35,
  }), [activeTexture]);

  useEffect(() => () => {
    depthMaterial.dispose();
  }, [depthMaterial]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let active = true;
    let loaded: THREE.Texture | null = null;
    if (!character.portrait_url) {
      setCustomTexture(null);
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      character.portrait_url,
      (texture) => {
        if (!active) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        loaded = texture;
        setCustomTexture(texture);
      },
      undefined,
      () => {
        if (active) setCustomTexture(null);
      },
    );

    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [character.portrait_url]);

  useFrame(({ camera, clock }) => {
    if (billboardRef.current) {
      const dx = camera.position.x - character.position.x;
      const dz = camera.position.z - character.position.z;
      billboardRef.current.rotation.y = Math.atan2(dx, dz);
    }
    if (!reducedMotion && standeeRef.current) {
      const time = clock.elapsedTime;
      standeeRef.current.position.y = 1.01 + Math.sin(time * 1.9 + character.position.x) * 0.008;
    }
  });

  const ringColor = character.is_npc ? '#963b45' : '#b89154';
  const emissiveColor = character.is_npc ? '#541a20' : '#574122';

  return (
    <group position={[character.position.x, character.position.y || 0, character.position.z]}>
      {/* Sombra de contato da base no tabuleiro */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.56, 32]} />
        <meshBasicMaterial color="#050608" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Base circular física de miniatura RPG */}
      <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.5, 0.09, 28]} />
        <meshStandardMaterial color="#181b21" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.102, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[0.37, 0.445, 28]} />
        <meshStandardMaterial
          color={ringColor}
          emissive={emissiveColor}
          emissiveIntensity={0.45}
          roughness={0.38}
          metalness={0.65}
        />
      </mesh>

      {/* Fenda central da base + recorte 2D voltado suavemente para a câmera */}
      <group ref={billboardRef}>
        <mesh position={[0, 0.115, 0]} castShadow>
          <boxGeometry args={[0.78, 0.045, 0.11]} />
          <meshStandardMaterial color="#0f1116" roughness={0.7} metalness={0.25} />
        </mesh>

        <group ref={standeeRef} position={[0, 1.01, 0]}>
          <mesh castShadow receiveShadow customDepthMaterial={depthMaterial}>
            <planeGeometry args={[1.32, 1.98]} />
            <meshStandardMaterial
              map={activeTexture}
              alphaTest={0.35}
              side={THREE.DoubleSide}
              roughness={0.78}
              metalness={0.04}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
