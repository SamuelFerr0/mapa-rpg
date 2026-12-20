import { createLocalId } from '@/lib/localWorkspace';
import type { SceneEnvironment } from '@/lib/map-generation';
import {
  filterKnowledgeForNarration,
  type AutonomyViolation,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type KnowledgeLayer,
  type MessageChannel,
} from '@/lib/gm-protocol';
import { buildModularGmGuidance, detectSceneModes } from '@/lib/gm-rules-reference';
import {
  createInitialProgression,
  type CharacterProgression,
} from '@/lib/progression';
import {
  analyzeActionMechanics,
  DEFAULT_CAMPAIGN_RULES,
  normalizeCampaignRules,
  type CampaignRulesConfig,
  type RollCategory,
  type SoloRollOutcome,
} from '@/lib/roll-engine';
import { buildSkillsMap, findClassDef, RPG_SETTINGS, type AttributeKey, type RpgSettingId } from '@/lib/rpg-system';
import type { CharacterVisualProfile } from '@/lib/character-visuals';
import type { SceneObject } from '@/types';

export type SoloMessageRole = 'user' | 'master' | 'system';
export type SoloDiceType = 'fate' | 'mixed' | `d${number}`;

export interface SoloMessageMetadata {
  rollOutcomes?: SoloRollOutcome[];
  autonomyWarnings?: AutonomyViolation[];
  revealedSecrets?: string[];
}

export interface SoloMessage {
  id: string;
  role: SoloMessageRole;
  content: string;
  createdAt: string;
  channel?: MessageChannel;
  metadata?: SoloMessageMetadata;
}

export interface SoloCharacter {
  name: string;
  archetype: string;
  origin?: string;
  description?: string;
  visual?: CharacterVisualProfile;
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
  progression?: CharacterProgression;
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
  id?: string;
  diceType: SoloDiceType;
  quantity: number;
  modifier: number;
  reason: string;
  category?: RollCategory;
  skillId?: string;
  attribute?: AttributeKey;
  dc?: number;
  advantage?: boolean;
  disadvantage?: boolean;
  formula?: string;
  actionIndex?: number;
  actionTotal?: number;
  damageFormula?: string;
  resourceCost?: string;
  secretIdToReveal?: string;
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
  outcome?: SoloRollOutcome;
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
  pendingRolls?: SoloRollRequest[];
  knowledge?: KnowledgeEntry[];
  rulesConfig?: CampaignRulesConfig;
  world?: import('@/engine/world-v3/schemas/WorldDefinition.schema').WorldDefinition;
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
    xpGain?: number;
    inventoryAdd: string[];
    inventoryRemove: string[];
  };
  roll: SoloRollRequest | null;
  rolls: SoloRollRequest[];
  playerPosition: { x: number; y: number; z: number } | null;
  memories: Array<Pick<SoloMemory, 'kind' | 'key' | 'value'> & { pinned?: boolean }>;
  revealSecretIds: string[];
  newSecrets: Array<Omit<KnowledgeEntry, 'id' | 'createdAt' | 'revealed'>>;
}

export const SOLO_MASTER_PROMPT = `Você é o Mestre de uma campanha solo de RPG de mesa em português do Brasil. Conduza uma experiência imparcial, imersiva e 100% fiel ao universo escolhido pelo jogador. Responda SOMENTE com um JSON válido, sem Markdown, neste formato:
{"narrative":"texto da narrativa","summary":"resumo atualizado","memories":[{"kind":"npc|quest|clue|location|fact","key":"id-estavel","value":"fato duradouro","pinned":false}],"newSecrets":[{"title":"título curto","layer":"gm_secret","category":"trap|creature|npc_motive|room_detail|plot|clue","content":"segredo oculto","publicHint":"indício público sutil","revealSkill":"percepcao","revealDc":15,"redactionKeywords":["termo-secreto"]}],"revealSecretIds":[],"map":{"action":"create|keep|none","name":"nome do local","description":"descrição arquitetônica e época"},"character":{"health":10,"xpGain":0,"inventoryAdd":[],"inventoryRemove":[]},"rolls":[{"diceType":"d20","quantity":1,"modifier":0,"reason":"motivo","category":"skill|attack|damage|attribute|saving_throw","skillId":"percepcao","dc":15}],"playerPosition":null}
Regras OBRIGATÓRIAS:
1. FIDELIDADE ABSOLUTA À ÉPOCA E UNIVERSO: Se o jogador citar contexto moderno (Resident Evil, cidade, laboratório, delegacia, Ordem Paranormal), TODO o ambiente deve ser contemporâneo. Nunca mencione elementos medievais fora de campanhas medievais.
2. AUTONOMIA TOTAL DO JOGADOR: NUNCA decida ou presuma ações, posturas ("você está ajoelhado/sentado/deitado/escondido"), deslocamentos ou decisões que o jogador não declarou explicitamente. Narre apenas o ambiente, NPCs e consequências do que foi declarado.
3. CONTROLE DE SEGREDOS: NUNCA revele fatos em SEGREDOS BLOQUEADOS antes do teste correspondente passar na DT. Caso crie novos perigos/armadilhas/motivações ocultas, registre em "newSecrets" e descreva apenas o "publicHint" visível.
4. ROLAGENS, MÚLTIPLOS ATAQUES E DT/CD:
   - NUNCA invente resultados de dados na narrativa ("você tirou 16"). O sistema rolará os dados separadamente.
   - Sempre informe "dc" (DT/CD) coerente em testes de habilidade, resistência ou ataque.
   - Se o jogador declarar N ataques/disparos (ex.: 5 tiros), crie N itens separados em "rolls" respeitando as restrições descritas em ANÁLISE MECÂNICA.
   - Use "rolls": [] em exploração pacífica ou abertura de cena sem risco imediato.
5. TROCA DE CENA (map.action): Use "create" na primeira cena e sempre que o jogador mudar de ambiente; "keep" no mesmo local.
6. health é a vida total após a ação (nunca subtraia em exploração comum). playerPosition deve ser null na maioria dos turnos.`;

export const SOLO_OOC_PROMPT = `Você está respondendo FORA DO JOGO (OOC) ao jogador de RPG em português do Brasil.
Regras OBRIGATÓRIAS:
- Responda de forma objetiva, clara e concisa à dúvida sobre regras, DT/CD, modificadores, ficha, ações por turno ou funcionamento da campanha.
- NÃO avance a história, NÃO narre eventos de cena e NÃO transforme a pergunta técnica em ação do personagem.
- NUNCA revele o conteúdo secreto interno de itens em SEGREDOS BLOQUEADOS; informe apenas a DT/CD ou o tipo de teste necessário quando pertinente.
- Responda em texto direto (sem JSON e sem Markdown excessivo).`;

export const SOLO_CHAPTER_PROMPT = `Você organiza a memória canônica de uma campanha de RPG. Resuma o trecho recebido em português, em no máximo 350 palavras. Preserve nomes próprios, relações, motivações, promessas, decisões, ferimentos, itens, pistas, missões, locais visitados e mistérios ainda abertos. Não invente fatos, não narre uma continuação e não use Markdown. O resultado será usado como memória em turnos futuros.`;

const CHAPTER_SIZE = 24;
const RECENT_CHAR_BUDGET = 12_000;
const MEMORY_CHAR_BUDGET = 8_000;
const CHAPTER_CHAR_BUDGET = 8_000;
const MAX_RELEVANT_MESSAGES = 10;

function message(
  role: SoloMessageRole,
  content: string,
  channel?: MessageChannel,
  metadata?: SoloMessageMetadata,
): SoloMessage {
  return {
    id: createLocalId(),
    role,
    content,
    createdAt: new Date().toISOString(),
    ...(channel ? { channel } : {}),
    ...(metadata ? { metadata } : {}),
  };
}

export function createSoloMessage(
  role: SoloMessageRole,
  content: string,
  channel?: MessageChannel,
  metadata?: SoloMessageMetadata,
) {
  return message(role, content, channel, metadata);
}

export function createSoloCampaign(title = 'Campanha solo'): SoloCampaign {
  const now = new Date().toISOString();
  const baseClass = findClassDef('Investigador');
  const baseAttributes = { ...baseClass.attributes };
  return {
    id: createLocalId(),
    title,
    summary: 'A campanha acabou de começar. O jogador ainda definirá a cena inicial.',
    messages: [message(
      'master',
      'Bem-vindo à sua campanha solo. Diga quem é seu personagem e onde a história começa. Eu vou narrar, lembrar dos acontecimentos e criar o mapa quando o primeiro cenário aparecer.',
      'ic',
    )],
    memories: [],
    chapters: [],
    rolls: [],
    character: {
      name: 'Agente',
      archetype: baseClass.name,
      origin: 'Definido na Campanha',
      level: 1,
      rpgSetting: 'auto',
      health: baseClass.maxHealth,
      maxHealth: baseClass.maxHealth,
      energy: baseClass.maxEnergy,
      maxEnergy: baseClass.maxEnergy,
      sanity: baseClass.maxSanity,
      maxSanity: baseClass.maxSanity,
      armorClass: baseClass.armorClass,
      inventory: [...baseClass.starterGear],
      attributes: baseAttributes,
      skills: buildSkillsMap(baseClass.trainedSkills),
      progression: createInitialProgression(baseAttributes),
    },
    map: null,
    playerPosition: { x: 0, y: 0, z: 3 },
    pendingRoll: null,
    pendingRolls: [],
    knowledge: [],
    rulesConfig: { ...DEFAULT_CAMPAIGN_RULES },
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
    .filter((item) => !recentIds.has(item.id) && item.role !== 'system' && item.channel !== 'ooc')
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
    if (item.channel === 'ooc') continue;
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
  const semantic = semanticMessages
    .filter((item) => item.channel !== 'ooc' && !recentIds.has(item.id) && !lexicalIds.has(item.id))
    .slice(0, 4);
  const relevant = [...semantic, ...lexical]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((item) => formatPromptMessage(item, 800))
    .reduce((text, item) => text.length + item.length > 4500 ? text : `${text}${text ? '\n\n' : ''}${item}`, '');

  const effectiveSettingId = inferSettingFromText(`${action} ${adapted.summary}`) ?? adapted.character.rpgSetting ?? 'auto';
  const setting = RPG_SETTINGS.find((item) => item.id === effectiveSettingId) ?? RPG_SETTINGS[0];
  const modes = detectSceneModes(action, adapted);
  const guidance = buildModularGmGuidance(modes, effectiveSettingId);
  const knowledgeCtx = filterKnowledgeForNarration(adapted.knowledge || []);
  const rules = normalizeCampaignRules(adapted.rulesConfig);
  const mechanics = analyzeActionMechanics(action, adapted.character, rules);

  const trainedSkills = Object.fromEntries(
    Object.entries(adapted.character.skills || {}).filter(([, value]) => Number(value) > 0),
  );
  const activePendingRolls = adapted.pendingRolls?.length
    ? adapted.pendingRolls
    : adapted.pendingRoll
      ? [adapted.pendingRoll]
      : [];

  return `CENÁRIO E ÉPOCA OBRIGATÓRIOS:
${setting.label} — ${setting.promptRule}

ORIENTAÇÕES MODULARES DO MESTRE:
${guidance}

ESTADO ENXUTO DA CAMPANHA:
${JSON.stringify({
    title: adapted.title,
    summary: adapted.summary.slice(-1600),
    character: {
      name: adapted.character.name,
      archetype: adapted.character.archetype,
      level: adapted.character.level ?? 1,
      health: adapted.character.health,
      maxHealth: adapted.character.maxHealth,
      energy: adapted.character.energy,
      sanity: adapted.character.sanity,
      armorClass: adapted.character.armorClass,
      inventory: adapted.character.inventory,
      attributes: adapted.character.attributes,
      trainedSkills,
    },
    rulesConfig: {
      actionEconomyMode: rules.actionEconomyMode,
      maxAttacksPerTurn: rules.maxAttacksPerTurn,
      multiAttackPenaltyStep: rules.multiAttackPenaltyStep,
      defaultDcs: { easy: rules.defaultDcEasy, medium: rules.defaultDcMedium, hard: rules.defaultDcHard },
    },
    currentMap: adapted.map ? { name: adapted.map.name, description: adapted.map.description.slice(0, 400) } : null,
    pendingRolls: activePendingRolls,
  })}

${mechanics.isAttackAction || mechanics.declaredActionCount > 1 ? `ANÁLISE MECÂNICA DA AÇÃO:\n${JSON.stringify(mechanics)}\n\n` : ''}CONHECIMENTO CONHECIDO / DESCOBERTO:
${JSON.stringify(knowledgeCtx.visibleFacts.slice(-20))}

SEGREDOS BLOQUEADOS (NÃO REVELE DETALHES OCULTOS SEM TESTE):
${JSON.stringify(knowledgeCtx.lockedHooks.slice(-15))}

MEMÓRIA CANÔNICA:
${JSON.stringify(campaignMemories(adapted, action).slice(-18).map((m) => ({ kind: m.kind, key: m.key, value: m.value })))}

CAPÍTULOS ANTERIORES:
${JSON.stringify(chaptersWithinBudget(relevantChapters(adapted, action)).slice(-3).map((c) => c.summary))}

EVENTOS ANTIGOS RELEVANTES:
${relevant || 'Nenhum.'}

HISTÓRICO RECENTE (DENTRO DO JOGO):
${recent.map((item) => formatPromptMessage(item, 850)).join('\n\n') || 'Início da campanha.'}

AÇÃO / DECLARAÇÃO ATUAL DO JOGADOR:
${action}

Responda respeitando estritamente a época/universo do jogador, sem presumir ações/posturas não declaradas, sem revelar segredos bloqueados, e use map.action="create" se o jogador declarou ou mudou de local.`;
}

export function buildOocPrompt(campaign: SoloCampaign, question: string): string {
  const rules = normalizeCampaignRules(campaign.rulesConfig);
  const knowledgeCtx = filterKnowledgeForNarration(campaign.knowledge || []);
  const pending = campaign.pendingRolls?.length
    ? campaign.pendingRolls
    : campaign.pendingRoll
      ? [campaign.pendingRoll]
      : [];

  return `CONTEXTO TÉCNICO DA CAMPANHA (FORA DO JOGO / OOC):
${JSON.stringify({
    character: {
      name: campaign.character.name,
      archetype: campaign.character.archetype,
      level: campaign.character.level ?? 1,
      health: campaign.character.health,
      maxHealth: campaign.character.maxHealth,
      energy: campaign.character.energy,
      sanity: campaign.character.sanity,
      armorClass: campaign.character.armorClass,
      attributes: campaign.character.attributes,
      skills: campaign.character.skills,
      inventory: campaign.character.inventory,
      availablePoints: campaign.character.progression?.availablePoints ?? 0,
    },
    rulesConfig: rules,
    pendingRolls: pending,
    visibleFacts: knowledgeCtx.visibleFacts.slice(-10),
    lockedChallengeHooks: knowledgeCtx.lockedHooks.slice(-10),
    currentLocation: campaign.map?.name || 'Ainda não definido',
    summary: campaign.summary.slice(-600),
  })}

PERGUNTA FORA DO JOGO (OOC) DO JOGADOR:
${question}

Responda objetivamente em português do Brasil sem avançar a narrativa nem revelar segredos fechados.`;
}

export function getChapterToSummarize(campaign: SoloCampaign) {
  const playable = campaign.messages
    .map((item, sequence) => ({ item, sequence }))
    .filter(({ item }) => item.role !== 'system' && item.channel !== 'ooc');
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
const KNOWLEDGE_CATEGORIES = new Set<KnowledgeCategory>(['creature', 'trap', 'npc_motive', 'room_detail', 'plot', 'clue']);
const KNOWLEDGE_LAYERS = new Set<KnowledgeLayer>(['world_truth', 'gm_secret', 'character_known', 'player_known', 'discovered']);
const ROLL_CATEGORIES = new Set<RollCategory>(['attack', 'damage', 'skill', 'attribute', 'saving_throw', 'custom']);
const VALID_ATTRIBUTES = new Set<AttributeKey>(['forca', 'agilidade', 'intelecto', 'presenca', 'vigor']);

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

function parseNewSecrets(value: unknown): MasterTurn['newSecrets'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Record<string, unknown>;
    if (typeof item.title !== 'string' || typeof item.content !== 'string') return [];
    const title = item.title.trim().slice(0, 120);
    const content = item.content.trim().slice(0, 1000);
    if (!title || !content) return [];
    const layer = KNOWLEDGE_LAYERS.has(item.layer as KnowledgeLayer) ? (item.layer as KnowledgeLayer) : 'gm_secret';
    const category = KNOWLEDGE_CATEGORIES.has(item.category as KnowledgeCategory) ? (item.category as KnowledgeCategory) : 'clue';
    const revealDc = item.revealDc !== undefined ? Math.round(finiteNumber(item.revealDc, 15)) : undefined;
    return [{
      title,
      layer,
      category,
      content,
      ...(typeof item.publicHint === 'string' && item.publicHint.trim() ? { publicHint: item.publicHint.trim().slice(0, 400) } : {}),
      ...(typeof item.revealCondition === 'string' && item.revealCondition.trim() ? { revealCondition: item.revealCondition.trim().slice(0, 250) } : {}),
      ...(typeof item.revealSkill === 'string' && item.revealSkill.trim() ? { revealSkill: item.revealSkill.trim().slice(0, 40) } : {}),
      ...(revealDc !== undefined && revealDc >= 1 && revealDc <= 60 ? { revealDc } : {}),
      ...(Array.isArray(item.redactionKeywords) ? { redactionKeywords: stringList(item.redactionKeywords) } : {}),
    }];
  }).slice(0, 8);
}

function validDiceType(value: unknown): SoloDiceType | null {
  if (value === 'fate' || value === 'mixed') return value;
  if (typeof value !== 'string' || !/^d\d{1,4}$/i.test(value)) return null;
  const faces = Number(value.slice(1));
  return faces >= 2 && faces <= 1000 ? `d${faces}` : null;
}

function parseSingleRoll(raw: unknown): SoloRollRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const formula = typeof item.formula === 'string' && item.formula.trim() ? item.formula.trim().slice(0, 80) : undefined;
  const diceType = validDiceType(item.diceType) || (formula ? 'mixed' : null);
  if (!diceType) return null;

  const rawDc = item.dc ?? item.dt ?? item.cd;
  const parsedDc = rawDc !== undefined && rawDc !== null && rawDc !== '' ? Math.round(finiteNumber(rawDc, 0)) : undefined;
  const category = ROLL_CATEGORIES.has(item.category as RollCategory) ? (item.category as RollCategory) : undefined;
  const attribute = VALID_ATTRIBUTES.has(item.attribute as AttributeKey) ? (item.attribute as AttributeKey) : undefined;

  return {
    diceType,
    quantity: Math.min(100, Math.max(1, Math.round(finiteNumber(item.quantity, 1)))),
    modifier: Math.min(1000, Math.max(-1000, Math.round(finiteNumber(item.modifier, 0)))),
    reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim().slice(0, 300) : 'Teste de habilidade',
    ...(category ? { category } : {}),
    ...(typeof item.skillId === 'string' && item.skillId.trim() ? { skillId: item.skillId.trim().slice(0, 40) } : {}),
    ...(attribute ? { attribute } : {}),
    ...(parsedDc !== undefined && parsedDc >= 1 && parsedDc <= 60 ? { dc: parsedDc } : {}),
    ...(item.advantage === true ? { advantage: true } : {}),
    ...(item.disadvantage === true && item.advantage !== true ? { disadvantage: true } : {}),
    ...(formula ? { formula } : {}),
    ...(typeof item.actionIndex === 'number' && Number.isFinite(item.actionIndex) ? { actionIndex: Math.max(1, Math.round(item.actionIndex)) } : {}),
    ...(typeof item.actionTotal === 'number' && Number.isFinite(item.actionTotal) ? { actionTotal: Math.max(1, Math.round(item.actionTotal)) } : {}),
    ...(typeof item.damageFormula === 'string' && item.damageFormula.trim() ? { damageFormula: item.damageFormula.trim().slice(0, 60) } : {}),
    ...(typeof item.resourceCost === 'string' && item.resourceCost.trim() ? { resourceCost: item.resourceCost.trim().slice(0, 80) } : {}),
    ...(typeof item.secretIdToReveal === 'string' && item.secretIdToReveal.trim() ? { secretIdToReveal: item.secretIdToReveal.trim().slice(0, 80) } : {}),
  };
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
      rolls: [],
      playerPosition: null,
      memories: [],
      revealSecretIds: [],
      newSecrets: [],
    };
  }

  const rawMap = parsed.map && typeof parsed.map === 'object' ? parsed.map as Record<string, unknown> : {};
  const mapAction = rawMap.action === 'create' || rawMap.action === 'keep' || rawMap.action === 'none'
    ? rawMap.action
    : 'none';
  const rawCharacter = parsed.character && typeof parsed.character === 'object'
    ? parsed.character as Record<string, unknown>
    : {};

  const parsedRollsArray = Array.isArray(parsed.rolls)
    ? parsed.rolls.map(parseSingleRoll).filter((item): item is SoloRollRequest => item !== null).slice(0, 20)
    : [];
  const legacySingleRoll = parseSingleRoll(parsed.roll);
  const rolls = parsedRollsArray.length ? parsedRollsArray : (legacySingleRoll ? [legacySingleRoll] : []);

  const rawPosition = parsed.playerPosition && typeof parsed.playerPosition === 'object'
    ? parsed.playerPosition as Record<string, unknown>
    : null;

  const xpGain =
    typeof rawCharacter.xpGain === 'number' && Number.isFinite(rawCharacter.xpGain)
      ? Math.min(500, Math.max(0, Math.round(rawCharacter.xpGain)))
      : undefined;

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
      ...(xpGain && xpGain > 0 ? { xpGain } : {}),
      inventoryAdd: stringList(rawCharacter.inventoryAdd),
      inventoryRemove: stringList(rawCharacter.inventoryRemove),
    },
    roll: rolls[0] ?? null,
    rolls,
    playerPosition: rawPosition ? {
      x: Math.min(50, Math.max(-50, finiteNumber(rawPosition.x, 0))),
      y: Math.min(10, Math.max(0, finiteNumber(rawPosition.y, 0))),
      z: Math.min(50, Math.max(-50, finiteNumber(rawPosition.z, 3))),
    } : null,
    memories: parseMemoryList(parsed.memories),
    revealSecretIds: stringList(parsed.revealSecretIds),
    newSecrets: parseNewSecrets(parsed.newSecrets),
  };
}
