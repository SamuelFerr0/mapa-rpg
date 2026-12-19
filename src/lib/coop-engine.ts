import type { SceneObject } from '@/types';
import type { SceneEnvironment } from './scene-builder';

export interface CoopLocationMap {
  locationId: string;
  name: string;
  objects: SceneObject[];
  environment: SceneEnvironment;
  updatedAt: string;
}

export interface CoopPlayerState {
  userId: string;
  characterName: string;
  locationId: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  health: number;
  maxHealth: number;
}

export interface CoopMessage {
  id: string;
  senderId: string;
  senderName: string;
  role: 'user' | 'assistant' | 'system';
  channel: 'ic' | 'ooc';
  locationId: string;
  recipientIds?: string[] | null;
  content: string;
  createdAt: string;
}

export interface CoopCampaignState {
  roomId: string;
  title: string;
  setting: string;
  players: Record<string, CoopPlayerState>;
  locationMaps: Record<string, CoopLocationMap>;
  messages: CoopMessage[];
}

export function createCoopCampaignState(roomId: string, title = 'Campanha Co-op', setting = 'auto'): CoopCampaignState {
  return {
    roomId,
    title,
    setting,
    players: {},
    locationMaps: {},
    messages: [],
  };
}

export function moveCoopPlayerToLocation(
  state: CoopCampaignState,
  userId: string,
  nextLocationId: string,
  position: { x: number; y: number; z: number } = { x: 0, y: 0, z: 3 },
): CoopCampaignState {
  const player = state.players[userId];
  if (!player) return state;
  return {
    ...state,
    players: {
      ...state.players,
      [userId]: {
        ...player,
        locationId: nextLocationId,
        position,
      },
    },
  };
}

export function getPlayersAtLocation(state: CoopCampaignState, locationId: string): CoopPlayerState[] {
  return Object.values(state.players).filter((p) => p.locationId === locationId);
}

/**
 * Retorna apenas mensagens do local atual do jogador (ou mensagens privadas destinadas a ele),
 * garantindo que grupos separados não vejam descobertas/segredos de outro local.
 */
export function getVisibleMessagesForPlayer(state: CoopCampaignState, userId: string): CoopMessage[] {
  const player = state.players[userId];
  if (!player) return [];
  return state.messages.filter((msg) => {
    if (msg.channel === 'ooc') return true;
    if (msg.recipientIds && msg.recipientIds.length > 0) {
      return msg.recipientIds.includes(userId);
    }
    return msg.locationId === player.locationId;
  });
}

export function buildCoopMasterPrompt(
  state: CoopCampaignState,
  locationId: string,
  declaredActions: Array<{ characterName: string; action: string }>,
): string {
  const presentPlayers = getPlayersAtLocation(state, locationId);
  const mapInfo = state.locationMaps[locationId];
  const recentHistory = state.messages
    .filter((m) => m.locationId === locationId && m.channel === 'ic')
    .slice(-8)
    .map((m) => `${m.senderName}: ${m.content}`)
    .join('\n');

  const actionsText = declaredActions
    .map((a) => `- ${a.characterName}: ${a.action}`)
    .join('\n');

  return [
    `CAMPANHA CO-OP: ${state.title} (Ambientação: ${state.setting})`,
    `LOCAL ATUAL DESTE GRUPO: ${mapInfo?.name || locationId}`,
    `PERSONAGENS PRESENTES AQUI: ${presentPlayers.map((p) => `${p.characterName} (PV ${p.health}/${p.maxHealth})`).join(', ') || 'Nenhum'}`,
    recentHistory ? `HISTÓRICO RECENTE NESTE LOCAL:\n${recentHistory}` : '',
    `AÇÕES DECLARADAS:\n${actionsText}`,
    `REGRAS: Narre apenas para os personagens presentes em "${mapInfo?.name || locationId}". Não revele o que outros grupos estão fazendo em outros locais.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
