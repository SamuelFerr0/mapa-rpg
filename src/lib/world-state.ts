import type { SceneObject } from '@/types';
import type { Npc2DProfile } from './npc-2d';
import { validateAndRepairScene } from './spatial-validator';

export type PoiCategory =
  | 'door'
  | 'chest'
  | 'cabinet'
  | 'table'
  | 'altar'
  | 'lever'
  | 'mechanism'
  | 'stairs'
  | 'window'
  | 'fountain'
  | 'workbench'
  | 'secret_passage'
  | 'npc'
  | 'collectible'
  | 'investigation';

export type PoiState =
  | 'closed'
  | 'open'
  | 'locked'
  | 'unlocked'
  | 'active'
  | 'inactive'
  | 'collected'
  | 'undiscovered';

export type PoiAction =
  | 'observe'
  | 'examine'
  | 'open'
  | 'close'
  | 'unlock'
  | 'pick_lock'
  | 'collect'
  | 'activate'
  | 'talk';

export interface PointOfInterest {
  id: string;
  objectId?: string;
  name: string;
  category: PoiCategory;
  position: { x: number; y: number; z: number };
  rotationY: number;
  interactionRadius: number;
  colliderRadius: number;
  description: string;
  state: PoiState;
  allowedActions: PoiAction[];
  accessCondition?: {
    skill?: string;
    dc?: number;
    requiredItem?: string;
  };
  visible: boolean;
  discoveryCondition?: {
    skill: string;
    dc: number;
  };
  trap?: {
    description: string;
    dc: number;
    damage: string;
    discovered: boolean;
    disarmed: boolean;
  };
  loot?: string[];
}

export interface WorldEvent {
  id: string;
  timestamp: string;
  summary: string;
  poiId?: string;
}

export interface WorldState {
  sceneName: string;
  objects: SceneObject[];
  npcs: Npc2DProfile[];
  pointsOfInterest: PointOfInterest[];
  discoveredIds: string[];
  collectedIds: string[];
  events: WorldEvent[];
}

const INTERACTIVE_VARIANTS: Record<string, PoiCategory> = {
  chest: 'chest',
  cabinet: 'cabinet',
  altar: 'altar',
  stairs: 'stairs',
  fountain: 'fountain',
  workbench: 'workbench',
  counter: 'table',
};

export function createWorldState(
  sceneName: string,
  rawObjects: SceneObject[],
  npcs: Npc2DProfile[] = [],
  initialPois: PointOfInterest[] = [],
): WorldState {
  const { objects } = validateAndRepairScene(rawObjects);
  const pois = [...initialPois];
  const existingObjIds = new Set(pois.map((p) => p.objectId).filter(Boolean));

  for (const obj of objects) {
    if (existingObjIds.has(obj.id)) continue;

    if (obj.kind === 'door' || obj.kind === 'door_module') {
      pois.push({
        id: `poi-${obj.id}`,
        objectId: obj.id,
        name: obj.label || 'Porta',
        category: 'door',
        position: { ...obj.position },
        rotationY: obj.rotationY ?? 0,
        interactionRadius: 2.0,
        colliderRadius: 0.7,
        description: 'Uma porta de passagem.',
        state: obj.open ? 'open' : obj.locked ? 'locked' : 'closed',
        allowedActions: ['observe', 'examine', 'open', 'close', 'pick_lock'],
        visible: true,
      });
    } else if (obj.variant && INTERACTIVE_VARIANTS[obj.variant]) {
      const cat = INTERACTIVE_VARIANTS[obj.variant];
      pois.push({
        id: `poi-${obj.id}`,
        objectId: obj.id,
        name: obj.label || obj.variant,
        category: cat,
        position: { ...obj.position },
        rotationY: obj.rotationY ?? 0,
        interactionRadius: 1.8,
        colliderRadius: 0.6,
        description: `${obj.label || obj.variant} no ambiente.`,
        state: cat === 'chest' ? 'closed' : 'inactive',
        allowedActions: cat === 'chest' ? ['observe', 'examine', 'open', 'pick_lock', 'collect'] : ['observe', 'examine'],
        visible: true,
      });
    }
  }

  for (const npc of npcs) {
    if (pois.some((p) => p.id === `poi-${npc.id}`)) continue;
    pois.push({
      id: `poi-${npc.id}`,
      objectId: npc.id,
      name: npc.name,
      category: 'npc',
      position: { ...npc.position },
      rotationY: npc.rotationY,
      interactionRadius: npc.interactionRadius,
      colliderRadius: npc.colliderRadius,
      description: npc.appearance,
      state: 'active',
      allowedActions: ['observe', 'talk'],
      visible: true,
    });
  }

  return {
    sceneName,
    objects,
    npcs,
    pointsOfInterest: pois,
    discoveredIds: pois.filter((p) => p.visible).map((p) => p.id),
    collectedIds: [],
    events: [],
  };
}

export interface PoiInteractionResult {
  world: WorldState;
  ok: boolean;
  message: string;
  trapTriggered?: boolean;
  collectedItems?: string[];
}

export function interactWithPoi(
  world: WorldState,
  poiId: string,
  action: PoiAction,
  options: { rollTotal?: number; hasKey?: boolean } = {},
): PoiInteractionResult {
  const idx = world.pointsOfInterest.findIndex((p) => p.id === poiId);
  if (idx === -1) {
    return { world, ok: false, message: 'Ponto de interesse não encontrado.' };
  }

  const poi = world.pointsOfInterest[idx];
  if (!poi.allowedActions.includes(action)) {
    return { world, ok: false, message: `Ação "${action}" não é permitida em ${poi.name}.` };
  }

  let nextPoi: PointOfInterest = { ...poi };
  let message = '';
  let trapTriggered = false;
  let collectedItems: string[] = [];

  if (action === 'observe') {
    message = poi.description;
  } else if (action === 'examine') {
    if (poi.trap && !poi.trap.discovered) {
      const dc = poi.trap.dc;
      if ((options.rollTotal ?? 0) >= dc) {
        nextPoi.trap = { ...poi.trap, discovered: true };
        message = `Você examina ${poi.name} e descobre uma armadilha: ${poi.trap.description}`;
      } else {
        message = `Você examina ${poi.name}, mas não nota nada incomum.`;
      }
    } else {
      message = `${poi.description} (Estado: ${poi.state})`;
    }
  } else if (action === 'open') {
    if (poi.state === 'locked') {
      if (options.hasKey) {
        nextPoi.state = 'open';
        message = `Você destranca e abre ${poi.name} com a chave.`;
      } else {
        return { world, ok: false, message: `${poi.name} está trancado.` };
      }
    } else {
      if (poi.trap && !poi.trap.disarmed) {
        trapTriggered = true;
        nextPoi.trap = { ...poi.trap, discovered: true };
      }
      nextPoi.state = 'open';
      message = trapTriggered
        ? `Ao abrir ${poi.name}, uma armadilha dispara (${poi.trap?.damage})!`
        : `Você abre ${poi.name}.`;
    }
  } else if (action === 'close') {
    nextPoi.state = 'closed';
    message = `Você fecha ${poi.name}.`;
  } else if (action === 'pick_lock') {
    const dc = poi.accessCondition?.dc ?? 14;
    if ((options.rollTotal ?? 0) >= dc) {
      nextPoi.state = 'unlocked';
      message = `Sucesso (DT ${dc}): ${poi.name} foi destrancado.`;
    } else {
      return { world, ok: false, message: `Falha ao tentar arrombar ${poi.name} (DT ${dc}).` };
    }
  } else if (action === 'collect') {
    if (poi.state === 'locked' || poi.state === 'closed') {
      return { world, ok: false, message: `Abra ${poi.name} antes de coletar.` };
    }
    collectedItems = poi.loot ? [...poi.loot] : [];
    nextPoi.state = 'collected';
    nextPoi.loot = [];
    message = collectedItems.length
      ? `Coletado de ${poi.name}: ${collectedItems.join(', ')}.`
      : `Não há mais itens em ${poi.name}.`;
  } else if (action === 'activate') {
    nextPoi.state = poi.state === 'active' ? 'inactive' : 'active';
    message = `${poi.name} agora está ${nextPoi.state === 'active' ? 'ativado' : 'desativado'}.`;
  } else if (action === 'talk') {
    message = `Você inicia diálogo com ${poi.name}.`;
  }

  const nextPois = [...world.pointsOfInterest];
  nextPois[idx] = nextPoi;

  // Sincroniza estado do SceneObject correspondente (ex.: porta aberta/fechada)
  const nextObjects = world.objects.map((obj) => {
    if (obj.id !== poi.objectId) return obj;
    return {
      ...obj,
      open: nextPoi.state === 'open',
      locked: nextPoi.state === 'locked',
    };
  });

  const nextWorld: WorldState = {
    ...world,
    objects: nextObjects,
    pointsOfInterest: nextPois,
    collectedIds: collectedItems.length ? [...world.collectedIds, poi.id] : world.collectedIds,
    events: [
      ...world.events,
      {
        id: `evt-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        summary: message,
        poiId: poi.id,
      },
    ],
  };

  return {
    world: nextWorld,
    ok: true,
    message,
    trapTriggered,
    collectedItems,
  };
}

export function buildWorldStateContextForGM(world: WorldState): string {
  const visiblePois = world.pointsOfInterest.filter((p) => p.visible);
  const poiLines = visiblePois
    .slice(0, 18)
    .map((p) => `- ${p.name} [${p.category}, estado=${p.state}] em (${p.position.x.toFixed(1)}, ${p.position.z.toFixed(1)})`)
    .join('\n');

  const npcLines = world.npcs
    .slice(0, 12)
    .map((n) => `- ${n.name} (${n.narrativeRole}, relação=${n.playerRelation}) em (${n.position.x.toFixed(1)}, ${n.position.z.toFixed(1)})`)
    .join('\n');

  return [
    `CENÁRIO ATUAL (FONTE ÚNICA DE VERDADE): ${world.sceneName}`,
    `Objetos 3D ativos: ${world.objects.length}`,
    npcLines ? `NPCs 2D presentes:\n${npcLines}` : 'NPCs 2D presentes: nenhum',
    poiLines ? `Pontos de interesse:\n${poiLines}` : 'Pontos de interesse: nenhum',
  ].join('\n\n');
}
