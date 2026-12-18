import type { SceneObject } from '@/types';
import { WORLD_LIMIT } from './scene-builder';
import { aabbIntersects2D, computeObjectAABB, type AABB3D } from './spatial-validator';

export type NpcAnimationState = 'idle' | 'walk' | 'talk';
export type NpcFacing = 'front' | 'back' | 'left' | 'right';

export interface Npc2DProfile {
  id: string;
  name: string;
  appearance: string;
  personality: string;
  narrativeRole: string;
  location: string;
  playerRelation: 'friendly' | 'neutral' | 'suspicious' | 'hostile';
  knownInfo: string[];
  dialogues: string[];
  visualSeed: string;
  spriteDataUrl: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  heightMeters: number;
  colliderRadius: number;
  interactionRadius: number;
  animationState: NpcAnimationState;
  facing: NpcFacing;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SKIN_TONES = ['#f2c9a5', '#d9a17a', '#b37a54', '#7a4f34', '#c5d1c8'];
const TUNIC_COLORS = ['#3b5998', '#8b3a3a', '#3d6b4f', '#6b4c7a', '#7c6240', '#384654'];
const HAIR_COLORS = ['#2b1d14', '#5c3a21', '#b58938', '#9c3624', '#d9dce0', '#16181d'];

/**
 * Gera um sprite 2D SVG com fundo transparente e ancoragem nos pés (bottom-center).
 * A aparência é determinística a partir de `visualSeed` para preservar identidade visual.
 */
export function generateNpc2DSpriteDataUrl(
  name: string,
  appearance: string,
  visualSeed?: string,
  facing: NpcFacing = 'front',
): string {
  const seed = hashSeed(visualSeed || `${name}:${appearance}`);
  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const tunic = TUNIC_COLORS[(seed >>> 3) % TUNIC_COLORS.length];
  const hair = HAIR_COLORS[(seed >>> 6) % HAIR_COLORS.length];
  const hasHat = /chapeu|chapéu|capuz|elmo/i.test(appearance) || (seed % 5 === 0);
  const hasCloak = /capa|manto|sobretudo/i.test(appearance) || (seed % 3 === 0);
  const eyesOpacity = facing === 'back' ? 0 : 1;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192" viewBox="0 0 128 192">
  <ellipse cx="64" cy="184" rx="28" ry="6" fill="rgba(0,0,0,0.32)"/>
  ${hasCloak ? `<path d="M36 74 L26 168 L102 168 L92 74 Z" fill="${tunic}" opacity="0.72"/>` : ''}
  <rect x="48" y="132" width="12" height="48" rx="4" fill="#2c3038"/>
  <rect x="68" y="132" width="12" height="48" rx="4" fill="#2c3038"/>
  <rect x="42" y="72" width="44" height="64" rx="10" fill="${tunic}"/>
  <rect x="30" y="76" width="11" height="46" rx="5" fill="${tunic}"/>
  <rect x="87" y="76" width="11" height="46" rx="5" fill="${tunic}"/>
  <circle cx="64" cy="48" r="20" fill="${skin}"/>
  <path d="M44 46 C44 26, 84 26, 84 46 L84 36 C78 24, 50 24, 44 36 Z" fill="${hair}"/>
  ${hasHat ? `<path d="M36 34 L92 34 L78 16 L50 16 Z" fill="#262930"/>` : ''}
  <g opacity="${eyesOpacity}">
    <circle cx="57" cy="48" r="2.4" fill="#181a1f"/>
    <circle cx="71" cy="48" r="2.4" fill="#181a1f"/>
  </g>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createNpc2DProfile(params: {
  id?: string;
  name: string;
  appearance?: string;
  personality?: string;
  narrativeRole?: string;
  location?: string;
  playerRelation?: Npc2DProfile['playerRelation'];
  knownInfo?: string[];
  dialogues?: string[];
  position?: { x: number; y?: number; z: number };
  visualSeed?: string;
}): Npc2DProfile {
  const appearance = params.appearance || 'Vestimenta comum de viajante';
  const visualSeed = params.visualSeed || `${params.name.toLowerCase().trim()}::${appearance.toLowerCase().trim()}`;
  return {
    id: params.id || `npc-${hashSeed(visualSeed).toString(36)}`,
    name: params.name,
    appearance,
    personality: params.personality || 'Observador e cauteloso',
    narrativeRole: params.narrativeRole || 'Habitante local',
    location: params.location || 'Área atual',
    playerRelation: params.playerRelation || 'neutral',
    knownInfo: params.knownInfo || [],
    dialogues: params.dialogues || [],
    visualSeed,
    spriteDataUrl: generateNpc2DSpriteDataUrl(params.name, appearance, visualSeed, 'front'),
    position: {
      x: params.position?.x ?? 0,
      y: 0,
      z: params.position?.z ?? 0,
    },
    rotationY: 0,
    heightMeters: 1.75,
    colliderRadius: 0.4,
    interactionRadius: 2.2,
    animationState: 'idle',
    facing: 'front',
  };
}

export function moveNpc2DWithCollision(
  npc: Npc2DProfile,
  target: { x: number; z: number },
  sceneObjects: SceneObject[],
): { npc: Npc2DProfile; moved: boolean; blockedReason?: string } {
  const clampedX = Math.max(-WORLD_LIMIT + 0.6, Math.min(WORLD_LIMIT - 0.6, target.x));
  const clampedZ = Math.max(-WORLD_LIMIT + 0.6, Math.min(WORLD_LIMIT - 0.6, target.z));

  const candidateBox: AABB3D = {
    minX: clampedX - npc.colliderRadius,
    maxX: clampedX + npc.colliderRadius,
    minY: 0,
    maxY: npc.heightMeters,
    minZ: clampedZ - npc.colliderRadius,
    maxZ: clampedZ + npc.colliderRadius,
  };

  const blocking = sceneObjects.find((obj) => {
    if (obj.kind === 'floor' || obj.kind === 'ceiling' || obj.kind === 'light' || obj.variant === 'rug') return false;
    if (obj.kind === 'door' && obj.open === true) return false;
    return aabbIntersects2D(candidateBox, computeObjectAABB(obj), 0.04);
  });

  if (blocking) {
    return {
      npc,
      moved: false,
      blockedReason: `Caminho bloqueado por "${blocking.label || blocking.kind}".`,
    };
  }

  const dx = clampedX - npc.position.x;
  const dz = clampedZ - npc.position.z;
  const rotationY = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : npc.rotationY;
  const facing: NpcFacing = Math.abs(dx) > Math.abs(dz)
    ? (dx > 0 ? 'right' : 'left')
    : (dz < 0 ? 'back' : 'front');

  return {
    moved: true,
    npc: {
      ...npc,
      position: { x: clampedX, y: 0, z: clampedZ },
      rotationY,
      facing,
      animationState: 'walk',
    },
  };
}

export function npcProfileToSceneObject(npc: Npc2DProfile): SceneObject {
  return {
    id: npc.id,
    kind: 'npc',
    label: npc.name,
    position: { x: npc.position.x, y: 0, z: npc.position.z },
    rotationY: npc.rotationY,
    scale: { x: 1, y: 1, z: 1 },
    spriteUrl: npc.spriteDataUrl,
  };
}
