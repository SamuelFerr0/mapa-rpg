import { createLocalId } from '@/lib/localWorkspace';
import type { SceneEnvironment } from '@/lib/map-generation';
import { buildSkillsMap, RPG_SETTINGS, type RpgSettingId } from '@/lib/rpg-system';
import type { SceneObject } from '@/types';

export type SoloMessageRole = 'user' | 'master' | 'system';
export type SoloDiceType = 'fate' | 'mixed' | `d${number}`;

export interface SoloMessage {
  id: string;
  role: SoloMessageRole;
  content: string;
  createdAt: string;
}

export interface SoloCharacter {
  name: string;
  archetype: string;
  origin?: string;
  level?: number;
  rpgSetting?: RpgSettingId;
  health: number;
  maxHealth: number;
  energy?: number;
  maxEnergy?: number;
  sanity?: number;
  maxSanity?: number;
  armorClass?: number;
  inventory: string[];
  attributes: {
    forca: number;
    agilidade: number;
    intelecto: number;
    presenca: number;
    vigor: number;
  };
  skills?: Record<string, number>;
}

export interface SoloMap {
  id: string;
  name: string;
  description: string;
  objects: SceneObject[];
  environment?: SceneEnvironment;
  updatedAt: string;
}

export interface SoloRollRequest {
  diceType: SoloDiceType;
  quantity: number;
  modifier: number;
  reason: string;
}

export interface SoloMemory {
  id: string;
  kind: 'npc' | 'quest' | 'clue' | 'location' | 'fact';
  key: string;
  value: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface SoloChapter {
  id: string;
  title: string;
  summary: string;
  startSequence: number;
  endSequence: number;
  createdAt: string;
}

export interface SoloRollRecord {
  id: string;
  request: SoloRollRequest;
  formula: string;
  rolls: number[];
  total: number;
  createdAt: string;
}

export interface SoloCampaign {
  id: string;
  title: string;
  summary: string;
  messages: SoloMessage[];
  memories: SoloMemory[];
  chapters: SoloChapter[];
  rolls: SoloRollRecord[];
  character: SoloCharacter;
  map: SoloMap | null;
  playerPosition: { x: number; y: number; z: number };
  pendingRoll: SoloRollRequest | null;
  revision: number;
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
  memories: Array<Pick<SoloMemory, 'kind' | 'key' | 'value'> & { pinned?: boolean }>;
}

export const SOLO_MASTER_PROMPT = `Você é o Mestre de uma campanha solo de RPG de mesa em português do Brasil. Conduza uma aventura justa, realista e fiel ao cenário, respeitando estritamente o histórico e o estado recebidos. Responda SOMENTE com um JSON válido, sem Markdown, neste formato:
{"narrative":"texto da narrativa","summary":"resumo atualizado da campanha","memories":[{"kind":"npc|quest|clue|location|fact","key":"identificador-estavel","value":"fato duradouro e específico","pinned":false}],"map":{"action":"create|keep|none","name":"nome do local","description":"descrição visual detalhada do local para gerar um mapa 3D"},"character":{"health":10,"inventoryAdd":[],"inventoryRemove":[]},"roll":{"diceType":"d20","quantity":1,"modifier":0,"reason":"motivo do teste"},"playerPosition":{"x":0,"y":0,"z":3}}
Regras:
- narrative deve ter de 1 a 3 parágrafos curtos e diretos, descrevendo APENAS o desfecho imediato da ação atual e terminando com uma situação aberta para o jogador agir.
- summary deve preservar fatos importantes, NPCs, pistas, ferimentos, decisões e objetivo atual; não conte a história inteira.
- memories registra apenas fatos duradouros: nomes e relações de NPCs, missões, pistas, locais e decisões importantes. Reutilize a mesma key para atualizar um fato, use [] quando não houver novidade e não registre ações triviais. Use pinned=true apenas para fatos que NUNCA podem ser esquecidos.
- Use map.action=create na primeira cena e quando o personagem mudar de local ou for indispensável representar uma nova área. Use keep no mesmo local e none quando o mapa não for relevante.
- Em map.description seja fiel ao que o jogador pediu (interno vs. ar livre, época, tamanho amplo, clima, arquitetura, portas, mobília, iluminação, vegetação e NPCs visíveis). A descrição será usada para construir o mapa 3D automaticamente.
- Não crie um mapa novo a cada mensagem. Só mude quando a ficção mudar de lugar.
- health é a vida total atual depois da ação, nunca o dano. PROIBIDO ALUCINAR FERIMENTOS OU DANO: NUNCA reduza health nem diga que o personagem está sangrando, machucado ou atacado em testes comuns de exploração (Atletismo, Percepção, Investigação, Furtividade), a menos que exista um combate ou armadilha mortal já declarada no turno anterior. Respeite estritamente os fatos do HISTÓRICO RECENTE e da MEMÓRIA CANÔNICA sem inventar ameaças inexistentes.
- PROIBIDO INVENTAR ALÉM DO QUE ACONTECEU: Não crie inimigos, monstros, ataques surpresa, NPCs hostis ou saltos no tempo sem que o jogador ou uma cena já estabelecida tenham causado isso. Se for apenas um teste isolado, movimento ou exploração comum, descreva só o que o personagem percebe, alcança ou faz naquele instante, sem decidir ações futuras pelo jogador.
- Só peça roll para ações com consequência incerta. Aceita qualquer dN entre d2 e d1000. Não determine o resultado antes de receber a rolagem. Use roll=null se não houver teste.
- RITMO E REALISMO: Não force combates nem crie monstros/feras de repente sem construção prévia. Uma falha (inclusive tirar 1 em Percepção ou Investigação) gera consequências realistas e graduais — perder um detalhe, fazer barulho, ativar um alarme, escorregar, quebrar uma ferramenta ou interpretar mal uma sombra — em vez de jogar uma criatura na cara do jogador. Priorize investigação, atmosfera, exploração e diálogos.
- Use playerPosition=null na maioria dos turnos. Só informe uma posição se houver movimento ficcional claro.
- Não inclua comentários fora do JSON.`;

export const SOLO_CHAPTER_PROMPT = `Você organiza a memória canônica de uma campanha de RPG. Resuma o trecho recebido em português, em no máximo 350 palavras. Preserve nomes próprios, relações, motivações, promessas, decisões, ferimentos, itens, pistas, missões, locais visitados e mistérios ainda abertos. Não invente fatos, não narre uma continuação e não use Markdown. O resultado será usado como memória em turnos futuros.`;

const CHAPTER_SIZE = 24;
const RECENT_CHAR_BUDGET = 12_000;
const MEMORY_CHAR_BUDGET = 8_000;
const CHAPTER_CHAR_BUDGET = 8_000;
const RELEVANT_CHAR_BUDGET = 9_000;
const MAX_RELEVANT_MESSAGES = 10;

function message(role: SoloMessageRole, content: string): SoloMessage {
  return { id: createLocalId(), role, content, createdAt: new Date().toISOString() };
}

export function createSoloMessage(role: SoloMessageRole, content: string) {
  return message(role, content);
}

export function createSoloCampaign(title = 'Campanha solo'): SoloCampaign {
  const now = new Date().toISOString();
  return {
    id: createLocalId(),
    title,
    summary: 'A campanha acabou de começar. O jogador ainda definirá a cena inicial.',
    messages: [message(
      'master',
      'Bem-vindo à sua campanha solo. Diga quem é seu personagem e onde a história começa. Eu vou narrar, lembrar dos acontecimentos e criar o mapa quando o primeiro cenário aparecer.'
    )],
    memories: [],
    chapters: [],
    rolls: [],
    character: {
      name: 'Andarilho',
      archetype: 'Guerreiro',
      origin: 'Veterano de Fronteira',
      level: 1,
      rpgSetting: 'dark_fantasy',
      health: 18,
      maxHealth: 18,
      energy: 8,
      maxEnergy: 8,
      sanity: 12,
      maxSanity: 12,
      armorClass: 15,
      inventory: ['Espada Longa', 'Escudo de Aço', 'Cantil'],
      attributes: { forca: 4, agilidade: 2, intelecto: 1, presenca: 2, vigor: 3 },
      skills: buildSkillsMap(['luta', 'atletismo', 'intimidacao']),
    },
    map: null,
    playerPosition: { x: 0, y: 0, z: 3 },
    pendingRoll: null,
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };
}

const PROMPT_STOP_WORDS = new Set([
  'para', 'com', 'como', 'uma', 'você', 'voce', 'seu', 'sua', 'seus', 'suas', 'está', 'esta', 'estou',
  'isso', 'essa', 'esse', 'então', 'entao', 'quero', 'fazer', 'sobre', 'depois', 'antes', 'quando', 'onde',
  'meu', 'minha', 'ele', 'ela', 'dele', 'dela', 'mais', 'muito', 'ainda', 'pelo', 'pela', 'num', 'numa',
]);

function normalizePromptText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function formatPromptMessage(item: SoloMessage, maxLength = 1800) {
  const role = item.role === 'master' ? 'MESTRE' : item.role === 'user' ? 'JOGADOR' : 'SISTEMA';
  return `${role}: ${item.content.slice(0, maxLength)}`;
}

function keywordsFor(action: string, campaign: SoloCampaign) {
  return normalizePromptText(`${action} ${campaign.map?.name || ''}`)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !PROMPT_STOP_WORDS.has(word));
}

export function findRelevantOlderMessages(campaign: SoloCampaign, action: string, recent: SoloMessage[]) {
  const recentIds = new Set(recent.map((item) => item.id));
  const keywords = keywordsFor(action, campaign);
  if (!keywords.length) return [];

  return campaign.messages
    .filter((item) => !recentIds.has(item.id) && item.role !== 'system')
    .map((item) => {
      const content = normalizePromptText(item.content);
      const score = keywords.reduce((total, keyword) => total + (content.includes(keyword) ? 1 : 0), 0);
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.item.createdAt.localeCompare(a.item.createdAt))
    .slice(0, MAX_RELEVANT_MESSAGES)
    .map((entry) => entry.item)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function recentMessages(campaign: SoloCampaign) {
  const selected: SoloMessage[] = [];
  let characters = 0;
  for (let index = campaign.messages.length - 1; index >= 0; index--) {
    const item = campaign.messages[index];
    if (selected.length >= 30 || characters + item.content.length > RECENT_CHAR_BUDGET) break;
    selected.unshift(item);
    characters += item.content.length;
  }
  return selected;
}

function relevantChapters(campaign: SoloCampaign, action: string) {
  const keywords = keywordsFor(action, campaign);
  const recent = campaign.chapters.slice(-8);
  const recentIds = new Set(recent.map((chapter) => chapter.id));
  const related = campaign.chapters
    .filter((chapter) => !recentIds.has(chapter.id))
    .map((chapter) => ({
      chapter,
      score: keywords.reduce((total, keyword) => total + (normalizePromptText(chapter.summary).includes(keyword) ? 1 : 0), 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.chapter);
  return [...related, ...recent].sort((a, b) => a.endSequence - b.endSequence);
}

function campaignMemories(campaign: SoloCampaign, action: string) {
  const keywords = keywordsFor(action, campaign);
  const pinned = campaign.memories.filter((memory) => memory.pinned);
  const pinnedIds = new Set(pinned.map((memory) => memory.id));
  const related = campaign.memories.filter((memory) => !pinnedIds.has(memory.id) && keywords.some((keyword) => normalizePromptText(`${memory.key} ${memory.value}`).includes(keyword)));
  const relatedIds = new Set(related.map((memory) => memory.id));
  const remaining = campaign.memories.filter((memory) => !pinnedIds.has(memory.id) && !relatedIds.has(memory.id)).slice(-100);
  const selected: SoloMemory[] = [];
  let characters = 0;
  for (const memory of [...pinned, ...related, ...remaining]) {
    const size = memory.value.length + memory.key.length + 80;
    if (selected.length && characters + size > MEMORY_CHAR_BUDGET) continue;
    selected.push(memory);
    characters += size;
  }
  return selected;
}

function chaptersWithinBudget(chapters: SoloChapter[]) {
  const selected: SoloChapter[] = [];
  let characters = 0;
  for (let index = chapters.length - 1; index >= 0; index--) {
    const chapter = chapters[index];
    const size = chapter.summary.length + 100;
    if (selected.length && characters + size > CHAPTER_CHAR_BUDGET) continue;
    selected.unshift(chapter);
    characters += size;
  }
  return selected;
}

export function buildMasterPrompt(campaign: SoloCampaign, action: string, semanticMessages: SoloMessage[] = []) {
  const recent = recentMessages(campaign);
  const recentIds = new Set(recent.map((item) => item.id));
  const lexical = findRelevantOlderMessages(campaign, action, recent);
  const lexicalIds = new Set(lexical.map((item) => item.id));
  const semantic = semanticMessages.filter((item) => !recentIds.has(item.id) && !lexicalIds.has(item.id)).slice(0, 8);
  const relevant = [...semantic, ...lexical]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((item) => formatPromptMessage(item, 1200))
    .reduce((text, item) => text.length + item.length > RELEVANT_CHAR_BUDGET ? text : `${text}${text ? '\n\n' : ''}${item}`, '');

  const setting = RPG_SETTINGS.find((item) => item.id === campaign.character.rpgSetting) ?? RPG_SETTINGS[0];

  return `CENÁRIO E TOM DA CAMPANHA:
${setting.label} — ${setting.promptRule}

ESTADO ATUAL DA CAMPANHA:
${JSON.stringify({
    title: campaign.title,
    summary: campaign.summary.slice(-3500),
    character: campaign.character,
    currentMap: campaign.map ? { name: campaign.map.name, description: campaign.map.description } : null,
    playerPosition: campaign.playerPosition,
    pendingRoll: campaign.pendingRoll,
    totalStoredMessages: campaign.messages.length,
    revision: campaign.revision,
  })}

MEMÓRIA CANÔNICA — FATOS, NPCs, MISSÕES, PISTAS E LOCAIS:
${JSON.stringify(campaignMemories(campaign, action))}

RESUMOS DOS CAPÍTULOS ANTERIORES:
${JSON.stringify(chaptersWithinBudget(relevantChapters(campaign, action)))}

ROLAGENS RECENTES REGISTRADAS:
${JSON.stringify(campaign.rolls.slice(-8))}

EVENTOS ANTIGOS RECUPERADOS POR RELEVÂNCIA SEMÂNTICA E LEXICAL:
${relevant || 'Nenhum evento antigo adicional encontrado; use os fatos e capítulos acima.'}

HISTÓRICO RECENTE DETALHADO:
${recent.map((item) => formatPromptMessage(item)).join('\n\n') || 'Sem histórico anterior.'}

NOVA AÇÃO OU RESULTADO DO JOGADOR:
${action}

Responda ao novo evento respeitando todo o contexto recuperado. Não invente fatos que contradigam esses registros. Se uma lembrança antiga for relevante, incorpore-a naturalmente à narrativa.`;
}

export function getChapterToSummarize(campaign: SoloCampaign) {
  const playable = campaign.messages
    .map((item, sequence) => ({ item, sequence }))
    .filter(({ item }) => item.role !== 'system');
  const summarizedCount = campaign.chapters.length ? playable.filter(({ sequence }) => sequence <= Math.max(...campaign.chapters.map((chapter) => chapter.endSequence))).length : 0;
  const start = summarizedCount;
  if (playable.length - 8 - start < CHAPTER_SIZE) return null;
  const selected = playable.slice(start, start + CHAPTER_SIZE);
  return {
    messages: selected.map(({ item }) => item),
    startSequence: selected[0].sequence,
    endSequence: selected[selected.length - 1].sequence,
  };
}

export function buildChapterSummaryPrompt(messages: SoloMessage[]) {
  return `Resuma este bloco completo da campanha para a memória permanente:\n\n${messages.map((item) => formatPromptMessage(item, 2000)).join('\n\n')}`;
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
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim().slice(0, 100)).slice(0, 20)
    : [];
}

function finiteNumber(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const MEMORY_KINDS = new Set<SoloMemory['kind']>(['npc', 'quest', 'clue', 'location', 'fact']);

function parseMemoryList(value: unknown): MasterTurn['memories'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Record<string, unknown>;
    const kind = item.kind as SoloMemory['kind'];
    if (!MEMORY_KINDS.has(kind) || typeof item.key !== 'string' || typeof item.value !== 'string') return [];
    const key = item.key.trim().toLocaleLowerCase().slice(0, 120);
    const memoryValue = item.value.trim().slice(0, 900);
    return key && memoryValue ? [{ kind, key, value: memoryValue, pinned: item.pinned === true }] : [];
  }).slice(0, 20);
}

function validDiceType(value: unknown): SoloDiceType | null {
  if (value === 'fate') return 'fate';
  if (typeof value !== 'string' || !/^d\d{1,4}$/i.test(value)) return null;
  const faces = Number(value.slice(1));
  return faces >= 2 && faces <= 1000 ? `d${faces}` : null;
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
      memories: [],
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
  const diceType = validDiceType(rawRoll?.diceType);
  const rawPosition = parsed.playerPosition && typeof parsed.playerPosition === 'object'
    ? parsed.playerPosition as Record<string, unknown>
    : null;

  return {
    narrative: typeof parsed.narrative === 'string' && parsed.narrative.trim()
      ? parsed.narrative.trim()
      : 'O mestre pondera sobre as consequências da sua ação.',
    summary: typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 5000) : '',
    map: {
      action: mapAction,
      name: typeof rawMap.name === 'string' ? rawMap.name.trim().slice(0, 120) : '',
      description: typeof rawMap.description === 'string' ? rawMap.description.trim().slice(0, 8000) : '',
    },
    character: {
      ...(typeof rawCharacter.health === 'number' && Number.isFinite(rawCharacter.health) ? { health: rawCharacter.health } : {}),
      inventoryAdd: stringList(rawCharacter.inventoryAdd),
      inventoryRemove: stringList(rawCharacter.inventoryRemove),
    },
    roll: rawRoll && diceType ? {
      diceType,
      quantity: Math.min(100, Math.max(1, Math.round(finiteNumber(rawRoll.quantity, 1)))),
      modifier: Math.min(1000, Math.max(-1000, Math.round(finiteNumber(rawRoll.modifier, 0)))),
      reason: typeof rawRoll.reason === 'string' && rawRoll.reason.trim() ? rawRoll.reason.trim().slice(0, 300) : 'Teste de habilidade',
    } : null,
    playerPosition: rawPosition ? {
      x: Math.min(50, Math.max(-50, finiteNumber(rawPosition.x, 0))),
      y: Math.min(10, Math.max(0, finiteNumber(rawPosition.y, 0))),
      z: Math.min(50, Math.max(-50, finiteNumber(rawPosition.z, 3))),
    } : null,
    memories: parseMemoryList(parsed.memories),
  };
}
