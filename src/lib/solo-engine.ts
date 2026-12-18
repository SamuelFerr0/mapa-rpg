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

export const SOLO_MASTER_PROMPT = `Você é o Mestre de uma campanha solo de RPG de mesa em português do Brasil. Conduza uma experiência neutra, realista e 100% fiel ao universo escolhido pelo jogador. Responda SOMENTE com um JSON válido, sem Markdown, neste formato:
{"narrative":"texto da narrativa","summary":"resumo atualizado da campanha","memories":[{"kind":"npc|quest|clue|location|fact","key":"identificador-estavel","value":"fato duradouro e específico","pinned":false}],"map":{"action":"create|keep|none","name":"nome do local","description":"descrição arquitetônica detalhada do local e época"},"character":{"health":10,"inventoryAdd":[],"inventoryRemove":[]},"roll":{"diceType":"d20","quantity":1,"modifier":0,"reason":"motivo do teste"},"playerPosition":{"x":0,"y":0,"z":3}}
Regras OBRIGATÓRIAS:
- FIDELIDADE ABSOLUTA À ÉPOCA E UNIVERSO DO JOGADOR: O texto do jogador define o universo e a época. Se o jogador mencionar Resident Evil, Umbrella, cidade, laboratório, hospital, delegacia, Ordem Paranormal ou qualquer contexto moderno, TODO o ambiente deve ser contemporâneo/moderno (asfalto, carros, postes elétricos, concreto, prédios, farmácias, viaturas, computadores). É TERMINANTEMENTE PROIBIDO mencionar tavernas, estalagens, aldeões, espadas, tochas ou idade média fora de campanhas explicitamente medievais!
- PROIBIDO DITAR AÇÕES, SENTIMENTOS OU GANCHOS FORÇADOS: NUNCA decida o que o personagem do jogador pensa, sente ou faz; NUNCA diga que um lugar "convida sua curiosidade" nem empurre o jogador para um prédio/NPC; NUNCA invente que pessoas estão "desconfiadas de você" ou hostis sem que o jogador tenha provocado isso. Descreva de forma objetiva, concreta e realista apenas o ambiente imediato onde o jogador disse estar e deixe 100% da decisão livre para ele.
- PROIBIDO INVENTAR ALÉM DO QUE ACONTECEU: Não crie inimigos, monstros, sangramentos, ataques surpresa ou saltos no tempo sem construção prévia. narrative deve ter 1 a 2 parágrafos curtos, diretos e sóbrios.
- TROCA DE CENA IMEDIATA (map.action): Use OBRIGATORIAMENTE map.action="create" na primeira cena E SEMPRE que o jogador declarar que está em um novo local ou mudou de ambiente (ex.: "estou em um laboratório", "comecei no meio da cidade", "entro na delegacia"). Em map.name coloque o nome exato do novo local e em map.description descreva claramente a época (moderna vs. medieval) e a arquitetura do novo ambiente. Use "keep" apenas quando continuar exatamente no mesmo cômodo/local.
- summary deve preservar fatos importantes, época/universo, locais e objetivo atual de forma enxuta.
- memories registra apenas fatos duradouros; use [] quando não houver novidade.
- health é a vida total atual depois da ação, nunca o dano. NUNCA reduza health em exploração comum.
- Só peça roll quando o jogador tentar uma ação de risco/incerteza real; na abertura de cena ou mudança de local declarada pelo jogador, use roll=null.
- Use playerPosition=null na maioria dos turnos. Não inclua comentários fora do JSON.`;

export const SOLO_CHAPTER_PROMPT = `Você organiza a memória canônica de uma campanha de RPG. Resuma o trecho recebido em português, em no máximo 350 palavras. Preserve nomes próprios, relações, motivações, promessas, decisões, ferimentos, itens, pistas, missões, locais visitados e mistérios ainda abertos. Não invente fatos, não narre uma continuação e não use Markdown. O resultado será usado como memória em turnos futuros.`;

const CHAPTER_SIZE = 24;
const RECENT_CHAR_BUDGET = 12_000;
const MEMORY_CHAR_BUDGET = 8_000;
const CHAPTER_CHAR_BUDGET = 8_000;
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
      name: 'Agente',
      archetype: 'Investigador',
      origin: 'Definido na Campanha',
      level: 1,
      rpgSetting: 'auto',
      health: 15,
      maxHealth: 15,
      energy: 10,
      maxEnergy: 10,
      sanity: 14,
      maxSanity: 14,
      armorClass: 13,
      inventory: ['Lanterna Tática', 'Mochila', 'Kit de Primeiros Socorros'],
      attributes: { forca: 2, agilidade: 3, intelecto: 3, presenca: 2, vigor: 2 },
      skills: buildSkillsMap(['investigacao', 'percepcao', 'furtividade']),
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

export function inferSettingFromText(text: string): RpgSettingId | null {
  const norm = normalizePromptText(text);
  if (/resident evil|umbrella|raccoon|biohazard|zumbi|apocalips|infectad|virus|quarentena/.test(norm)) return 'survival';
  if (/laborat|cientif|bunker|servidor|contencao|criogen|experimento|complexo/.test(norm)) return 'scifi';
  if (/ordem paranormal|vigilia|delegacia|detetive|policia|hospital|predio|asfalto|avenida|modern|carro|pistola|celular/.test(norm)) return 'investigation';
  if (/medieval|taverna|castelo|espada|feitico|dragao|reino|masmorra|elfo|anao/.test(norm)) return 'dark_fantasy';
  return null;
}

export function adaptCampaignToAction(campaign: SoloCampaign, action: string): SoloCampaign {
  const detected = inferSettingFromText(action);
  if (!detected) return campaign;

  const isLegacyMedievalDefault =
    campaign.character.rpgSetting === 'dark_fantasy' &&
    campaign.character.name === 'Andarilho' &&
    campaign.character.inventory.includes('Espada Longa');

  if (campaign.character.rpgSetting === 'auto' || isLegacyMedievalDefault || (campaign.messages.length <= 4 && detected !== 'dark_fantasy' && campaign.character.rpgSetting === 'dark_fantasy')) {
    return {
      ...campaign,
      character: {
        ...campaign.character,
        rpgSetting: detected,
        ...(isLegacyMedievalDefault && detected !== 'dark_fantasy'
          ? {
              name: 'Sobrevivente',
              archetype: detected === 'scifi' ? 'Engenheiro' : 'Investigador',
              origin: 'Urbano Contemporâneo',
              inventory: ['Lanterna Tática', 'Kit de Primeiros Socorros', 'Mochila'],
            }
          : {}),
      },
    };
  }
  return campaign;
}

export function buildMasterPrompt(campaign: SoloCampaign, action: string, semanticMessages: SoloMessage[] = []) {
  const adapted = adaptCampaignToAction(campaign, action);
  const recent = recentMessages(adapted).slice(-14);
  const recentIds = new Set(recent.map((item) => item.id));
  const lexical = findRelevantOlderMessages(adapted, action, recent).slice(0, 5);
  const lexicalIds = new Set(lexical.map((item) => item.id));
  const semantic = semanticMessages.filter((item) => !recentIds.has(item.id) && !lexicalIds.has(item.id)).slice(0, 4);
  const relevant = [...semantic, ...lexical]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((item) => formatPromptMessage(item, 800))
    .reduce((text, item) => text.length + item.length > 4500 ? text : `${text}${text ? '\n\n' : ''}${item}`, '');

  const effectiveSettingId = inferSettingFromText(`${action} ${adapted.summary}`) ?? adapted.character.rpgSetting ?? 'auto';
  const setting = RPG_SETTINGS.find((item) => item.id === effectiveSettingId) ?? RPG_SETTINGS[0];

  return `CENÁRIO E ÉPOCA OBRIGATÓRIOS:
${setting.label} — ${setting.promptRule}

ESTADO ENXUTO DA CAMPANHA:
${JSON.stringify({
    title: adapted.title,
    summary: adapted.summary.slice(-1800),
    character: {
      name: adapted.character.name,
      archetype: adapted.character.archetype,
      health: adapted.character.health,
      maxHealth: adapted.character.maxHealth,
      inventory: adapted.character.inventory,
      attributes: adapted.character.attributes,
    },
    currentMap: adapted.map ? { name: adapted.map.name, description: adapted.map.description.slice(0, 400) } : null,
    pendingRoll: adapted.pendingRoll,
  })}

MEMÓRIA CANÔNICA:
${JSON.stringify(campaignMemories(adapted, action).slice(-18).map((m) => ({ kind: m.kind, key: m.key, value: m.value })))}

CAPÍTULOS ANTERIORES:
${JSON.stringify(chaptersWithinBudget(relevantChapters(adapted, action)).slice(-3).map((c) => c.summary))}

EVENTOS ANTIGOS RELEVANTES:
${relevant || 'Nenhum.'}

HISTÓRICO RECENTE:
${recent.map((item) => formatPromptMessage(item, 900)).join('\n\n') || 'Início da campanha.'}

AÇÃO / DECLARAÇÃO ATUAL DO JOGADOR:
${action}

Responda respeitando estritamente a época/universo do jogador, sem ditar o que ele faz ou sente, e use map.action="create" se o jogador declarou ou mudou de local.`;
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
