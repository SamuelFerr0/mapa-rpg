import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Character } from '@/types';

type VisualClass =
  | 'guerreiro'
  | 'paladino'
  | 'ladino'
  | 'arqueiro'
  | 'mago'
  | 'barbaro'
  | 'investigador'
  | 'ocultista'
  | 'combatente'
  | 'medico'
  | 'engenheiro'
  | 'sobrevivente'
  | 'npc';

interface ClassStyle {
  coat: string;
  trim: string;
  cape: string | null;
  armor: boolean;
  hood: boolean;
  ponytail: boolean;
  backWeapon: 'sword_shield' | 'greataxe' | 'bow' | 'staff' | 'pack' | 'none';
  glow?: string;
}

function detectVisualClass(character: Character): VisualClass {
  const text = `${character.description || ''} ${character.name || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (character.is_npc && !/guerreir|paladin|mago|arqueir|ocult|ladin/.test(text)) return 'npc';
  if (/paladin/.test(text)) return 'paladino';
  if (/guerreir/.test(text)) return 'guerreiro';
  if (/barbar/.test(text)) return 'barbaro';
  if (/arqueir|cacador/.test(text)) return 'arqueiro';
  if (/ladin/.test(text)) return 'ladino';
  if (/mago|arcan/.test(text)) return 'mago';
  if (/ocult|cult|brux/.test(text)) return 'ocultista';
  if (/combat|soldad|guard/.test(text)) return 'combatente';
  if (/medic|curand/.test(text)) return 'medico';
  if (/engenh|tecnic/.test(text)) return 'engenheiro';
  if (/sobrev|vigia/.test(text)) return 'sobrevivente';
  if (/investig|detetiv/.test(text)) return 'investigador';
  return character.is_npc ? 'npc' : 'guerreiro';
}

function styleFor(cls: VisualClass, isNpc: boolean): ClassStyle {
  switch (cls) {
    case 'paladino':
      return { coat: '#b8b3a8', trim: '#d4a14a', cape: '#7d201c', armor: true, hood: false, ponytail: true, backWeapon: 'sword_shield', glow: '#ffd98a' };
    case 'guerreiro':
      return { coat: '#494e57', trim: '#b88c4a', cape: '#521f1c', armor: true, hood: false, ponytail: false, backWeapon: 'sword_shield' };
    case 'barbaro':
      return { coat: '#543525', trim: '#a67a4c', cape: '#473a32', armor: true, hood: false, ponytail: true, backWeapon: 'greataxe' };
    case 'arqueiro':
      return { coat: '#2b4536', trim: '#9c7847', cape: '#1e3026', armor: false, hood: true, ponytail: true, backWeapon: 'bow' };
    case 'ladino':
      return { coat: '#22242b', trim: '#7c5338', cape: '#16181f', armor: false, hood: true, ponytail: false, backWeapon: 'pack' };
    case 'mago':
      return { coat: '#252345', trim: '#c49849', cape: '#191733', armor: false, hood: true, ponytail: false, backWeapon: 'staff', glow: '#7bb5ff' };
    case 'ocultista':
      return { coat: '#331a2e', trim: '#b07cd6', cape: '#1f0f1d', armor: false, hood: true, ponytail: false, backWeapon: 'staff', glow: '#b46bff' };
    case 'combatente':
      return { coat: '#3b2422', trim: '#a87d4b', cape: null, armor: true, hood: false, ponytail: false, backWeapon: 'sword_shield' };
    case 'medico':
      return { coat: '#c4bfb3', trim: '#4b8c74', cape: null, armor: false, hood: false, ponytail: true, backWeapon: 'pack' };
    case 'engenheiro':
      return { coat: '#47392b', trim: '#cc8f3f', cape: null, armor: false, hood: false, ponytail: false, backWeapon: 'pack', glow: '#6dd6ff' };
    case 'sobrevivente':
      return { coat: '#3d4534', trim: '#8f724a', cape: '#2a3023', armor: false, hood: true, ponytail: false, backWeapon: 'bow' };
    case 'npc':
      return { coat: isNpc ? '#473230' : '#2c3d4f', trim: '#9c7b52', cape: '#2c1f1d', armor: false, hood: false, ponytail: false, backWeapon: 'none' };
    default:
      return { coat: '#223042', trim: '#b88c4a', cape: null, armor: false, hood: false, ponytail: false, backWeapon: 'pack', glow: '#ffb85c' };
  }
}

function Limb({ position, rotation = [0, 0, 0], length, radius, color, metalness = 0.08 }: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length: number;
  radius: number;
  color: string;
  metalness?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <capsuleGeometry args={[radius, length, 5, 10]} />
      <meshStandardMaterial color={color} roughness={metalness > 0.3 ? 0.45 : 0.8} metalness={metalness} />
    </mesh>
  );
}

/** Miniatura 3D completa com frente, perfil e costas por classe, em base circular RPG. */
export default function CharacterAvatar({ character }: { character: Character }) {
  const group = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [portraitTexture, setPortraitTexture] = useState<THREE.Texture | null>(null);

  const visualClass = useMemo(() => detectVisualClass(character), [character]);
  const style = useMemo(() => styleFor(visualClass, character.is_npc), [visualClass, character.is_npc]);

  const skin = character.is_npc ? '#b88c6f' : '#cc9e7e';
  const hair = visualClass === 'paladino' || visualClass === 'arqueiro' ? '#d9c394' : '#32241d';
  const armorMetal = style.armor ? 0.55 : 0.06;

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
      setPortraitTexture(null);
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
        loaded = texture;
        setPortraitTexture(texture);
      },
      undefined,
      () => {
        if (active) setPortraitTexture(null);
      },
    );
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [character.portrait_url]);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const time = clock.elapsedTime;
    if (group.current) group.current.position.y = 0.08 + Math.sin(time * 1.8 + character.position.x) * 0.01;
    if (leftArm.current) leftArm.current.rotation.x = Math.sin(time * 1.25) * 0.04;
    if (rightArm.current) rightArm.current.rotation.x = -Math.sin(time * 1.25) * 0.04;
  });

  const ringColor = character.is_npc ? '#9e3838' : '#d9933b';

  return (
    <group position={[character.position.x, character.position.y || 0, character.position.z]} rotation={[0, character.rotation.y || 0, 0]}>
      {/* Base circular forjada de miniatura RPG */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.56, 32]} />
        <meshBasicMaterial color="#050303" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.5, 0.08, 28]} />
        <meshStandardMaterial color="#181210" roughness={0.52} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.37, 0.445, 28]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={0.35} roughness={0.35} metalness={0.7} />
      </mesh>

      {portraitTexture ? (
        <mesh position={[0, 1.05, 0]} castShadow>
          <planeGeometry args={[1.3, 1.9]} />
          <meshStandardMaterial map={portraitTexture} alphaTest={0.35} side={THREE.DoubleSide} roughness={0.75} />
        </mesh>
      ) : (
        <group ref={group} position={[0, 0.08, 0]}>
          {/* Botas e pernas */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.15, 0, 0]}>
              <mesh position={[0, 0.1, 0.05]} castShadow>
                <boxGeometry args={[0.21, 0.18, 0.36]} />
                <meshStandardMaterial color="#171312" roughness={0.68} />
              </mesh>
              <Limb position={[0, 0.4, 0]} length={0.45} radius={0.1} color={style.armor ? '#3a3e45' : '#25262e'} metalness={armorMetal} />
              <Limb position={[0, 0.78, 0]} length={0.34} radius={0.115} color="#2b2628" />
            </group>
          ))}

          {/* Torso / Peitoral / Sobretudo */}
          <mesh position={[0, 1.13, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.29, 0.36, 0.72, 10]} />
            <meshStandardMaterial color={style.coat} roughness={style.armor ? 0.48 : 0.85} metalness={armorMetal} />
          </mesh>
          <mesh position={[0, 1.35, 0]} castShadow>
            <boxGeometry args={[0.66, 0.18, 0.34]} />
            <meshStandardMaterial color={style.coat} roughness={style.armor ? 0.45 : 0.85} metalness={armorMetal} />
          </mesh>

          {/* Ombreiras (Pauldrons) visíveis de frente e costas */}
          {[-1, 1].map((side) => (
            <mesh key={`pauldron-${side}`} position={[side * 0.37, 1.41, 0]} rotation={[0, 0, side * -0.24]} castShadow>
              <sphereGeometry args={[style.armor ? 0.18 : 0.13, 12, 10]} />
              <meshStandardMaterial color={style.armor ? style.trim : style.coat} roughness={style.armor ? 0.38 : 0.85} metalness={style.armor ? 0.72 : 0.08} />
            </mesh>
          ))}

          {/* Cinturão e bolsa traseira */}
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[0.64, 0.09, 0.36]} />
            <meshStandardMaterial color="#2b1b14" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.92, 0.195]} castShadow>
            <boxGeometry args={[0.11, 0.08, 0.03]} />
            <meshStandardMaterial color={style.trim} metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.9, -0.21]} castShadow>
            <boxGeometry args={[0.24, 0.18, 0.12]} />
            <meshStandardMaterial color="#3b261b" roughness={0.78} />
          </mesh>

          {/* Capa nas costas */}
          {style.cape && (
            <mesh position={[0, 0.93, -0.21]} rotation={[0.12, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.62, 1.08, 0.05]} />
              <meshStandardMaterial color={style.cape} roughness={0.92} />
            </mesh>
          )}

          {/* Equipamento nas costas por classe (100% visível por trás!) */}
          {style.backWeapon === 'sword_shield' && (
            <group position={[0, 1.16, -0.24]}>
              <mesh rotation={[0, 0, 0.55]} castShadow>
                <boxGeometry args={[0.09, 1.15, 0.035]} />
                <meshStandardMaterial color="#9aa3ad" metalness={0.78} roughness={0.28} />
              </mesh>
              <mesh position={[0.24, 0.32, 0]} rotation={[0, 0, 0.55]} castShadow>
                <boxGeometry args={[0.28, 0.05, 0.05]} />
                <meshStandardMaterial color={style.trim} metalness={0.7} roughness={0.35} />
              </mesh>
              <mesh position={[-0.08, -0.02, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.3, 0.05, 16]} />
                <meshStandardMaterial color={style.trim} metalness={0.62} roughness={0.4} />
              </mesh>
            </group>
          )}
          {style.backWeapon === 'greataxe' && (
            <group position={[0, 1.2, -0.25]} rotation={[0, 0, -0.5]}>
              <mesh castShadow><cylinderGeometry args={[0.035, 0.035, 1.35, 8]} /><meshStandardMaterial color="#4a3020" roughness={0.85} /></mesh>
              <mesh position={[0.14, 0.48, 0]} castShadow><boxGeometry args={[0.3, 0.34, 0.05]} /><meshStandardMaterial color="#8f97a1" metalness={0.75} roughness={0.32} /></mesh>
            </group>
          )}
          {style.backWeapon === 'bow' && (
            <group position={[0, 1.16, -0.24]}>
              <mesh rotation={[0, 0, 0.45]} castShadow>
                <torusGeometry args={[0.48, 0.028, 8, 18, Math.PI]} />
                <meshStandardMaterial color="#614128" roughness={0.8} />
              </mesh>
              <mesh position={[-0.14, -0.04, -0.03]} rotation={[0, 0, -0.2]} castShadow>
                <cylinderGeometry args={[0.075, 0.06, 0.56, 10]} />
                <meshStandardMaterial color="#4a3120" roughness={0.82} />
              </mesh>
            </group>
          )}
          {style.backWeapon === 'staff' && (
            <group position={[0.08, 1.24, -0.23]} rotation={[0, 0, 0.38]}>
              <mesh castShadow><cylinderGeometry args={[0.03, 0.038, 1.55, 8]} /><meshStandardMaterial color="#4a3222" roughness={0.85} /></mesh>
              <mesh position={[0, 0.82, 0]}><octahedronGeometry args={[0.11, 0]} /><meshStandardMaterial color={style.glow || '#82b6ff'} emissive={style.glow || '#82b6ff'} emissiveIntensity={1.5} roughness={0.2} /></mesh>
            </group>
          )}
          {style.backWeapon === 'pack' && (
            <group position={[0, 1.16, -0.23]}>
              <mesh castShadow><boxGeometry args={[0.44, 0.5, 0.2]} /><meshStandardMaterial color="#4a3424" roughness={0.86} /></mesh>
              <mesh position={[0, 0.26, 0]} castShadow><boxGeometry args={[0.46, 0.08, 0.22]} /><meshStandardMaterial color="#634530" roughness={0.82} /></mesh>
            </group>
          )}

          {/* Braços e mãos */}
          <group ref={leftArm} position={[-0.37, 1.37, 0]} rotation={[0.04, 0, -0.1]}>
            <Limb position={[-0.07, -0.2, 0]} rotation={[0, 0, -0.14]} length={0.36} radius={0.09} color={style.coat} metalness={armorMetal} />
            <Limb position={[-0.12, -0.5, 0.03]} rotation={[0.08, 0, -0.04]} length={0.3} radius={0.075} color={style.armor ? style.trim : style.coat} metalness={armorMetal} />
            <mesh position={[-0.13, -0.69, 0.05]} castShadow><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color={skin} roughness={0.8} /></mesh>
          </group>
          <group ref={rightArm} position={[0.37, 1.37, 0]} rotation={[0.04, 0, 0.1]}>
            <Limb position={[0.07, -0.2, 0]} rotation={[0, 0, 0.14]} length={0.36} radius={0.09} color={style.coat} metalness={armorMetal} />
            <Limb position={[0.12, -0.5, 0.03]} rotation={[0.08, 0, 0.04]} length={0.3} radius={0.075} color={style.armor ? style.trim : style.coat} metalness={armorMetal} />
            <mesh position={[0.13, -0.69, 0.05]} castShadow><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color={skin} roughness={0.8} /></mesh>
          </group>

          {/* Pescoço e cabeça */}
          <mesh position={[0, 1.56, 0]} castShadow><cylinderGeometry args={[0.1, 0.115, 0.16, 12]} /><meshStandardMaterial color={skin} roughness={0.8} /></mesh>
          <mesh position={[0, 1.76, 0.01]} scale={[0.85, 1, 0.88]} castShadow><sphereGeometry args={[0.23, 20, 16]} /><meshStandardMaterial color={skin} roughness={0.78} /></mesh>

          {[-1, 1].map((side) => (
            <mesh key={`eye-${side}`} position={[side * 0.078, 1.78, 0.2]}>
              <sphereGeometry args={[0.024, 8, 6]} />
              <meshStandardMaterial color="#151820" roughness={0.3} />
            </mesh>
          ))}

          {/* Capuz ou cabelo detalhado (inclui nuca e rabo-de-cavalo atrás!) */}
          {style.hood ? (
            <group>
              <mesh position={[0, 1.82, -0.04]} scale={[1.05, 1.08, 1.08]} castShadow>
                <sphereGeometry args={[0.26, 18, 14]} />
                <meshStandardMaterial color={style.coat} roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.68, -0.15]} castShadow>
                <boxGeometry args={[0.42, 0.22, 0.24]} />
                <meshStandardMaterial color={style.coat} roughness={0.9} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 1.9, -0.02]} scale={[0.92, 0.58, 0.94]} castShadow>
                <sphereGeometry args={[0.24, 18, 12]} />
                <meshStandardMaterial color={hair} roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.76, -0.16]} scale={[0.88, 0.85, 0.52]} castShadow>
                <sphereGeometry args={[0.21, 16, 12]} />
                <meshStandardMaterial color={hair} roughness={0.9} />
              </mesh>
              {style.ponytail && (
                <mesh position={[0, 1.66, -0.27]} rotation={[0.35, 0, 0]} castShadow>
                  <coneGeometry args={[0.085, 0.42, 10]} />
                  <meshStandardMaterial color={hair} roughness={0.88} />
                </mesh>
              )}
            </group>
          )}
        </group>
      )}
    </group>
  );
}
