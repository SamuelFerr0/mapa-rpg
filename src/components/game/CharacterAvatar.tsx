import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Character } from '@/types';
import { getStandeeTexture } from './standeeArt';
import { parseVisualFromAttributes, renderFramedStandeeCanvas, resolveCharacterMapTokenMode } from '@/lib/character-visuals';

/**
 * Standee 2.5D ilustrado frente-e-verso em base circular forjada (estilo A Vigília):
 * gira conforme character.rotation.y e permite orbitar para ver frente e costas em 2D.
 */
export default function CharacterAvatar({ character }: { character: Character }) {
  const standeeRef = useRef<THREE.Group>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [customTextures, setCustomTextures] = useState<{ front: THREE.Texture; back: THREE.Texture } | null>(null);

  const tokenInfo = useMemo(() => resolveCharacterMapTokenMode(character), [character]);
  const visual = useMemo(() => parseVisualFromAttributes(character.attributes), [character.attributes]);
  const ringColor = visual?.framing.ringColor || (character.is_npc ? '#9e3838' : '#d9933b');
  const framingKey = JSON.stringify(tokenInfo.framing);

  const frontProcedural = useMemo(() => getStandeeTexture(character, 'front'), [character]);
  const backProcedural = useMemo(() => getStandeeTexture(character, 'back'), [character]);
  const frontTexture = customTextures?.front ?? frontProcedural;
  const backTexture = customTextures?.back ?? backProcedural;

  const depthMaterial = useMemo(() => new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: frontTexture,
    alphaTest: 0.35,
  }), [frontTexture]);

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
    let frontTex: THREE.CanvasTexture | null = null;
    let backTex: THREE.CanvasTexture | null = null;
    const sourceUrl = tokenInfo.referenceImageUrl;
    if (!sourceUrl) {
      setCustomTextures(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const frontCanvas = renderFramedStandeeCanvas(img, tokenInfo.framing, 'front', ringColor);
      const backCanvas = renderFramedStandeeCanvas(img, tokenInfo.framing, 'back', ringColor);
      frontTex = new THREE.CanvasTexture(frontCanvas);
      backTex = new THREE.CanvasTexture(backCanvas);
      frontTex.colorSpace = THREE.SRGBColorSpace;
      backTex.colorSpace = THREE.SRGBColorSpace;
      frontTex.anisotropy = 4;
      backTex.anisotropy = 4;
      frontTex.needsUpdate = true;
      backTex.needsUpdate = true;
      setCustomTextures({ front: frontTex, back: backTex });
    };
    img.onerror = () => {
      if (active) setCustomTextures(null);
    };
    img.src = sourceUrl;

    return () => {
      active = false;
      frontTex?.dispose();
      backTex?.dispose();
    };
  }, [tokenInfo.referenceImageUrl, framingKey, ringColor]);

  useFrame(({ clock }) => {
    if (!reducedMotion && standeeRef.current) {
      const time = clock.elapsedTime;
      standeeRef.current.position.y = 1.01 + Math.sin(time * 1.9 + character.position.x) * 0.008;
    }
  });

  return (
    <group position={[character.position.x, character.position.y || 0, character.position.z]} rotation={[0, character.rotation.y || 0, 0]}>
      {/* Sombra de contato da base no tabuleiro */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.56, 32]} />
        <meshBasicMaterial color="#050303" transparent opacity={0.5} depthWrite={false} />
      </mesh>

      {/* Base circular forjada de miniatura RPG */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.5, 0.08, 28]} />
        <meshStandardMaterial color="#181210" roughness={0.52} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.37, 0.445, 28]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={0.35} roughness={0.35} metalness={0.7} />
      </mesh>

      {/* Fenda central da base + placa 2D frente e verso */}
      <mesh position={[0, 0.105, 0]} castShadow>
        <boxGeometry args={[0.78, 0.04, 0.11]} />
        <meshStandardMaterial color="#0f0a08" roughness={0.68} metalness={0.3} />
      </mesh>

      <group ref={standeeRef} position={[0, 1.01, 0]}>
        <mesh position={[0, 0, 0.008]} castShadow receiveShadow customDepthMaterial={depthMaterial}>
          <planeGeometry args={[1.34, 2.0]} />
          <meshStandardMaterial
            map={frontTexture}
            alphaTest={0.35}
            side={THREE.FrontSide}
            roughness={0.76}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0, 0, -0.008]} rotation={[0, Math.PI, 0]} castShadow receiveShadow customDepthMaterial={depthMaterial}>
          <planeGeometry args={[1.34, 2.0]} />
          <meshStandardMaterial
            map={backTexture}
            alphaTest={0.35}
            side={THREE.FrontSide}
            roughness={0.76}
            metalness={0.04}
          />
        </mesh>
      </group>
    </group>
  );
}
