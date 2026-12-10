import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import type { SceneObject } from '@/types';

export type SoloMessageRole = 'user' | 'master' | 'system';
export type SoloDiceType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

export interface SoloMessage {
  id: string;
  role: SoloMessageRole;
  content: string;
  createdAt: string;
}

export interface SoloCharacter {
  name: string;
  archetype: string;
  health: number;
  maxHealth: number;
  inventory: string[];
  attributes: {
    forca: number;
    agilidade: number;
    intelecto: number;
    presenca: number;
    vigor: number;
  };
}

export interface SoloMap {
  id: string;
  name: string;
  description: string;
  objects: SceneObject[];
  updatedAt: string;
}

export interface SoloRollRequest {
  diceType: SoloDiceType;
  quantity: number;
  modifier: number;
  reason: string;
}

export interface SoloCampaign {
  id: string;
  title: string;
  summary: string;
  messages: SoloMessage[];
  character: SoloCharacter;
  map: SoloMap | null;
  playerPosition: { x: number; y: number; z: number };
  pendingRoll: SoloRollRequest | null;
  createdAt: string;
  updatedAt: string;
}

export interface MasterTurn {
  narrative: string;
  summary: string;
  map: {
    action: 'create' | 'keep' | 'none';
    name: string;
    description: string;
  };
  character: {
    health?: number;
    inventoryAdd: string[];
    inventoryRemove: string[];
  };
  roll: SoloRollRequest | null;
  playerPosition: { x: number; y: number; z: number } | null;
}

const STORAGE_KEY = 'forja.solo.campaign.v1';
const DICE_TYPES = new Set<SoloDiceType>(['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']);

export const SOLO_MASTER_PROMPT = `Você é o Mestre de uma campanha solo de investigação e terror sobrenatural em português do Brasil. Conduza uma aventura justa, imersiva e contínua, respeitando o histórico e o estado recebidos. Responda SOMENTE com um JSON válido, sem Markdown, neste formato:
{"narrative":"texto da narrativa","summary":"resumo curto e atualizado dos fatos permanentes da campanha","map":{"action":"create|keep|none","name":"nome do local","description":"descrição visual detalhada do local para gerar um mapa 3D"},"character":{"health":10,"inventoryAdd":[],"inventoryRemove":[]},"roll":{"diceType":"d20","quantity":1,"modifier":0,"reason":"motivo do teste"},"playerPosition":{"x":0,"y":0,"z":3}}
Regras:
- narrative deve ter de 2 a 5 parágrafos curtos e terminar com uma situação na qual o jogador possa agir.
- summary deve preservar fatos importantes, NPCs, pistas, ferimentos e objetivo atual; não conte a história inteira.
- Use map.action=create na primeira cena e sempre que o personagem mudar de local ou for indispensável representar visualmente uma nova área. Use keep para continuar no mesmo local e none quando o mapa não for relevante.
- Em map.description, descreva arquitetura, tamanho, portas, paredes, mobília, iluminação, vegetação e NPCs visíveis. Não inclua instruções para outra IA nem objetos impossíveis de representar com peças simples.
- Não crie um mapa novo a cada mensagem. Só mude de mapa quando a ficção mudar de lugar.
- health é a vida total atual depois da ação, nunca o dano. Não altere vida ou inventário sem justificativa na narrativa.
- Só peça roll para ações com consequência incerta. Não determine o resultado de um teste antes de receber a rolagem do jogador. Use roll=null se não houver teste.
- Use playerPosition=null na maioria dos turnos. Só informe uma posição se houver movimento ficcional claro dentro do mapa.
- Não inclua comentários fora do JSON.`;

function message(role: SoloMessageRole, content: string): SoloMessage {
  return { id: createLocalId(), role, content, createdAt: new Date().toISOString() };
}

export function createSoloMessage(role: SoloMessageRole, content: string) {
  return message(role, content);
}

export function createSoloCampaign(): SoloCampaign {
  const now = new Date().toISOString();
  return {
    id: createLocalId(),
    title: 'Campanha solo',
    summary: 'A campanha acabou de começar. O jogador ainda definirá a cena inicial.',
    messages: [message(
      'master',
      'Bem-vindo à sua campanha solo. Diga quem é seu personagem e onde a história começa. Eu vou narrar, lembrar dos acontecimentos e criar o mapa quando o primeiro cenário aparecer.'
    )],
    character: {
      name: 'Investigador',
      archetype: 'Investigador',
      health: 10,
      maxHealth: 10,
      inventory: ['Lanterna', 'Caderno de anotações'],
      attributes: { forca: 1, agilidade: 2, intelecto: 3, presenca: 2, vigor: 2 },
    },
    map: null,
    playerPosition: { x: 0, y: 0, z: 3 },
    pendingRoll: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadSoloCampaign(): SoloCampaign {
  const fallback = createSoloCampaign();
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return fallback;
    const parsed = JSON.parse(stored) as Partial<SoloCampaign>;
    if (!parsed || !Array.isArray(parsed.messages) || !parsed.character) return fallback;
    const storedMap = parsed.map && Array.isArray(parsed.map.objects) ? parsed.map : null;
    const editedMap = storedMap ? localWorkspace.maps.list().find((map) => map.id === storedMap.id) : undefined;
    const reconciledMap = storedMap && editedMap ? {
      ...storedMap,
      name: editedMap.name,
      objects: editedMap.objects,
      updatedAt: editedMap.updatedAt,
    } : storedMap;
    return {
      ...fallback,
      ...parsed,
      character: {
        ...fallback.character,
        ...parsed.character,
        attributes: { ...fallback.character.attributes, ...parsed.character.attributes },
        inventory: Array.isArray(parsed.character.inventory) ? parsed.character.inventory : fallback.character.inventory,
      },
      messages: parsed.messages.filter((item): item is SoloMessage => Boolean(item && typeof item.content === 'string')),
      map: reconciledMap,
      playerPosition: parsed.playerPosition || fallback.playerPosition,
      pendingRoll: parsed.pendingRoll || null,
    };
  } catch {
    return fallback;
  }
}

export function saveSoloCampaign(campaign: SoloCampaign) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign));
    return true;
  } catch {
    return false;
  }
}

export function buildMasterPrompt(campaign: SoloCampaign, action: string) {
  const history = campaign.messages.slice(-18).map((item) => {
    const role = item.role === 'master' ? 'MESTRE' : item.role === 'user' ? 'JOGADOR' : 'SISTEMA';
    return `${role}: ${item.content.slice(0, 1400)}`;
  }).join('\n\n');

  return `ESTADO ATUAL DA CAMPANHA:
${JSON.stringify({
    summary: campaign.summary,
    character: campaign.character,
    currentMap: campaign.map ? { name: campaign.map.name, description: campaign.map.description } : null,
    playerPosition: campaign.playerPosition,
    pendingRoll: campaign.pendingRoll,
  })}

HISTÓRICO RECENTE:
${history || 'Sem histórico anterior.'}

NOVA AÇÃO OU RESULTADO DO JOGADOR:
${action}

Responda ao novo evento respeitando todo o estado e o histórico.`;
}

function extractJson(response: string): Record<string, unknown> | null {
  try {
    const firstBrace = response.indexOf('{');
    const lastBrace = response.lastIndexOf('}');
    if (firstBrace < 0 || lastBrace < firstBrace) return null;
    const parsed = JSON.parse(response.slice(firstBrace, lastBrace + 1)) as unknown;
    return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function stringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim().slice(0, 80)).slice(0, 12)
    : [];
}

function finiteNumber(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseMasterTurn(response: string): MasterTurn {
  const parsed = extractJson(response);
  if (!parsed) {
    return {
      narrative: response.trim() || 'O mestre ficou em silêncio por um instante.',
      summary: '',
      map: { action: 'none', name: '', description: '' },
      character: { inventoryAdd: [], inventoryRemove: [] },
      roll: null,
      playerPosition: null,
    };
  }

  const rawMap = parsed.map && typeof parsed.map === 'object' ? parsed.map as Record<string, unknown> : {};
  const mapAction = rawMap.action === 'create' || rawMap.action === 'keep' || rawMap.action === 'none'
    ? rawMap.action
    : 'none';
  const rawCharacter = parsed.character && typeof parsed.character === 'object'
    ? parsed.character as Record<string, unknown>
    : {};
  const rawRoll = parsed.roll && typeof parsed.roll === 'object' ? parsed.roll as Record<string, unknown> : null;
  const rawDiceType = typeof rawRoll?.diceType === 'string' ? rawRoll.diceType as SoloDiceType : 'd20';
  const rawPosition = parsed.playerPosition && typeof parsed.playerPosition === 'object'
    ? parsed.playerPosition as Record<string, unknown>
    : null;

  return {
    narrative: typeof parsed.narrative === 'string' && parsed.narrative.trim()
      ? parsed.narrative.trim()
      : 'O mestre pondera sobre as consequências da sua ação.',
    summary: typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 2500) : '',
    map: {
      action: mapAction,
      name: typeof rawMap.name === 'string' ? rawMap.name.trim().slice(0, 100) : '',
      description: typeof rawMap.description === 'string' ? rawMap.description.trim().slice(0, 4000) : '',
    },
    character: {
      ...(typeof rawCharacter.health === 'number' && Number.isFinite(rawCharacter.health) ? { health: rawCharacter.health } : {}),
      inventoryAdd: stringList(rawCharacter.inventoryAdd),
      inventoryRemove: stringList(rawCharacter.inventoryRemove),
    },
    roll: rawRoll && DICE_TYPES.has(rawDiceType) ? {
      diceType: rawDiceType,
      quantity: Math.min(10, Math.max(1, Math.round(finiteNumber(rawRoll.quantity, 1)))),
      modifier: Math.min(20, Math.max(-20, Math.round(finiteNumber(rawRoll.modifier, 0)))),
      reason: typeof rawRoll.reason === 'string' && rawRoll.reason.trim() ? rawRoll.reason.trim().slice(0, 240) : 'Teste de habilidade',
    } : null,
    playerPosition: rawPosition ? {
      x: Math.min(10, Math.max(-10, finiteNumber(rawPosition.x, 0))),
      y: Math.min(4, Math.max(0, finiteNumber(rawPosition.y, 0))),
      z: Math.min(10, Math.max(-10, finiteNumber(rawPosition.z, 3))),
    } : null,
  };
}
