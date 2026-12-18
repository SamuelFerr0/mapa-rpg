import type { SoloRollOutcome } from '@/lib/roll-engine';

export type MessageChannel = 'ic' | 'ooc';
export type InputMode = 'auto' | 'ic' | 'ooc';

export interface ClassifiedPlayerInput {
  channel: MessageChannel;
  cleanText: string;
  reason: string;
}

export interface AutonomyViolation {
  pattern: string;
  excerpt: string;
  reason: string;
}

export type KnowledgeLayer =
  | 'world_truth'
  | 'gm_secret'
  | 'character_known'
  | 'player_known'
  | 'discovered';

export type KnowledgeCategory =
  | 'creature'
  | 'trap'
  | 'npc_motive'
  | 'room_detail'
  | 'plot'
  | 'clue';

export interface KnowledgeEntry {
  id: string;
  title: string;
  layer: KnowledgeLayer;
  category: KnowledgeCategory;
  content: string;
  publicHint?: string;
  revealCondition?: string;
  revealSkill?: string;
  revealDc?: number;
  revealed: boolean;
  revealedAt?: string;
  redactionKeywords?: string[];
  createdAt: string;
}

export interface LockedSecretHook {
  id: string;
  category: KnowledgeCategory;
  publicHint: string;
  revealSkill?: string;
  revealDc?: number;
  revealCondition?: string;
}

export interface FilteredKnowledgeContext {
  visibleFacts: Array<{
    id: string;
    layer: KnowledgeLayer;
    category: KnowledgeCategory;
    title: string;
    content: string;
  }>;
  lockedHooks: LockedSecretHook[];
  lockedEntries: KnowledgeEntry[];
  redactionTerms: string[];
}

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Classifica a mensagem do jogador entre FORA DO JOGO (OOC) e DENTRO DO JOGO (IC).
 */
export function classifyPlayerInput(text: string, mode: InputMode = 'auto'): ClassifiedPlayerInput {
  const trimmed = text.trim();

  // Prefixos explícitos OOC sempre vencem
  const prefixMatch = trimmed.match(/^\/(?:ooc|fora|regra|regras|dt|cd|ajuda)\b\s*(.*)$/i);
  if (prefixMatch) {
    return {
      channel: 'ooc',
      cleanText: (prefixMatch[1] || trimmed).trim(),
      reason: 'Comando explícito fora do jogo (/).',
    };
  }
  const bracketMatch = trimmed.match(/^\[(?:ooc|fora)\]\s*(.+)$/i);
  if (bracketMatch) {
    return {
      channel: 'ooc',
      cleanText: bracketMatch[1].trim(),
      reason: 'Marcador explícito [OOC].',
    };
  }
  const parenMatch = trimmed.match(/^\(\((.+)\)\)$/s);
  if (parenMatch) {
    return {
      channel: 'ooc',
      cleanText: parenMatch[1].trim(),
      reason: 'Parênteses duplos ((...)) indicam comentário OOC.',
    };
  }

  if (mode === 'ic') {
    return { channel: 'ic', cleanText: trimmed, reason: 'Modo manual Dentro do Jogo (IC).' };
  }
  if (mode === 'ooc') {
    return { channel: 'ooc', cleanText: trimmed, reason: 'Modo manual Fora do Jogo (OOC).' };
  }

  const norm = normalizeText(trimmed);
  const looksLikeQuestion = /\?$/.test(trimmed) || /^(qual|quais|como|quanto|quantos|quantas|por que|porque|posso|da pra|tem como|o que e)\b/.test(norm);
  const mentionsMechanicsOrMeta =
    /\b(dt|cd|dificuldade|modificador|bonus|pericia|atributo|ficha|regra|regras|sistema|dado|dados|d20|d100|d10|d6|rolagem|rolagens|rolar|quantos?\s+ataques?|ataques?\s+por\s+turno|por\s+turno|economia\s+de\s+acoes|municao|nivel|xp|pontos?\s+de\s+atributo|armadura|ca\b|pv\b|pe\b|san\b|ooc|fora\s+do\s+jogo|plataforma|botao|menu|mapa\s+3d|campanha)/.test(
      norm,
    );
  const addressesMasterDirectly = /^(mestre|gm|ia|narrador)\s*[,:]/.test(norm);
  const hasIcActionVerb = /\b(examino|examinar|abro|abrir|entro|entrar|ataco|atacar|atir|dispar|caminh|ando|andar|olho|olhar|pego|pegar|falo\s+com|digo\s+para|investigo|investigar|procuro|procurar)/.test(
    norm,
  );

  if (
    (mentionsMechanicsOrMeta && (looksLikeQuestion || addressesMasterDirectly || !hasIcActionVerb)) ||
    (addressesMasterDirectly && looksLikeQuestion)
  ) {
    return {
      channel: 'ooc',
      cleanText: trimmed,
      reason: 'Pergunta técnica/mecânica ou orientação direta ao mestre detectada automaticamente.',
    };
  }

  return {
    channel: 'ic',
    cleanText: trimmed,
    reason: 'Ação ou interpretação dentro da cena.',
  };
}

const POSTURE_CHECKS: Array<{ regex: RegExp; allowedInPlayer: RegExp; label: string }> = [
  {
    regex: /\bvoce\s+(?:esta|fica|permanece|se\s+encontra)\s+(?:ajoelhad[oa]|agachad[oa]|sentad[oa]|deitad[oa]|escondid[oa]|inclinad[oa])\b/g,
    allowedInPlayer: /\b(ajoelh|agach|sent|deit|escond|inclin)/,
    label: 'Postura/posição presumida sem declaração do jogador',
  },
  {
    regex: /\bvoce\s+se\s+(?:ajoelha|agacha|senta|deita|esconde)\b/g,
    allowedInPlayer: /\b(ajoelh|agach|sent|deit|escond)/,
    label: 'Movimento postural involuntário imposto ao personagem',
  },
  {
    regex: /\bvoce\s+(?:[^.!?\n]{0,80}\be\s+)?(?:decide|resolve|escolhe|opta\s+por)\b/g,
    allowedInPlayer: /\b(decid|resolv|escolh)/,
    label: 'Decisão tomada no lugar do jogador',
  },
  {
    regex: /\bvoce\s+(?:[^.!?\n]{0,80}\be\s+)?(?:caminha\s+ate|entra\s+n[oa]|atravessa\s+a|abre\s+a\s+porta|puxa\s+a\s+arma|saca\s+a|corre\s+em\s+direcao)\b/g,
    allowedInPlayer: /\b(caminh|entr|atravess|abr|pux|sac|corr|and)/,
    label: 'Deslocamento ou ação física executada sem declaração do jogador',
  },
];

/**
 * Detecta quando a narrativa do Mestre presumiu posturas, posições, decisões ou ações não declaradas pelo jogador.
 */
export function detectAutonomyViolations(narrative: string, playerAction: string): AutonomyViolation[] {
  const normNarrative = normalizeText(narrative);
  const normAction = normalizeText(playerAction);
  const violations: AutonomyViolation[] = [];

  for (const check of POSTURE_CHECKS) {
    if (check.allowedInPlayer.test(normAction)) continue;
    check.regex.lastIndex = 0;
    const match = check.regex.exec(normNarrative);
    if (match) {
      const start = Math.max(0, match.index - 20);
      const end = Math.min(narrative.length, match.index + match[0].length + 45);
      violations.push({
        pattern: check.label,
        excerpt: narrative.slice(start, end).trim(),
        reason: `A narrativa presumiu "${match[0]}" sem o jogador ter declarado isso.`,
      });
    }
  }

  return violations;
}

/**
 * Separa o conhecimento da campanha em 5 camadas e filtra estritamente segredos não descobertos
 * para que NÃO sejam entregues ao prompt narrativo.
 */
export function filterKnowledgeForNarration(entries: KnowledgeEntry[] = []): FilteredKnowledgeContext {
  const visibleFacts: FilteredKnowledgeContext['visibleFacts'] = [];
  const lockedHooks: LockedSecretHook[] = [];
  const lockedEntries: KnowledgeEntry[] = [];
  const redactionTermSet = new Set<string>();

  for (const entry of entries) {
    const isVisible =
      entry.revealed === true ||
      entry.layer === 'character_known' ||
      entry.layer === 'player_known' ||
      entry.layer === 'discovered';

    if (isVisible) {
      visibleFacts.push({
        id: entry.id,
        layer: entry.revealed && (entry.layer === 'world_truth' || entry.layer === 'gm_secret') ? 'discovered' : entry.layer,
        category: entry.category,
        title: entry.title,
        content: entry.content,
      });
      continue;
    }

    lockedEntries.push(entry);
    lockedHooks.push({
      id: entry.id,
      category: entry.category,
      publicHint: entry.publicHint || 'Detalhe ainda não observado ou descoberto pelo personagem.',
      ...(entry.revealSkill ? { revealSkill: entry.revealSkill } : {}),
      ...(entry.revealDc !== undefined ? { revealDc: entry.revealDc } : {}),
      ...(entry.revealCondition ? { revealCondition: entry.revealCondition } : {}),
    });

    for (const kw of entry.redactionKeywords || []) {
      const clean = kw.trim();
      if (clean.length >= 3) redactionTermSet.add(clean);
    }
  }

  return {
    visibleFacts,
    lockedHooks,
    lockedEntries,
    redactionTerms: Array.from(redactionTermSet).slice(0, 40),
  };
}

export function unlockMatchingSecrets(
  entries: KnowledgeEntry[],
  outcomes: SoloRollOutcome[],
  explicitRevealIds: string[] = [],
): { entries: KnowledgeEntry[]; newlyUnlocked: KnowledgeEntry[] } {
  const explicitSet = new Set(explicitRevealIds);
  const now = new Date().toISOString();
  const newlyUnlocked: KnowledgeEntry[] = [];

  const updated = entries.map((entry) => {
    if (entry.revealed) return entry;

    const unlockedExplicitly = explicitSet.has(entry.id);
    const unlockedByRoll = outcomes.some((outcome) => {
      if (outcome.success !== true) return false;
      if (outcome.request.secretIdToReveal && outcome.request.secretIdToReveal === entry.id) return true;
      if (!entry.revealSkill) return false;
      const skillMatch = normalizeText(outcome.request.skillId || outcome.request.reason).includes(
        normalizeText(entry.revealSkill),
      );
      if (!skillMatch) return false;
      return entry.revealDc === undefined || outcome.total >= entry.revealDc;
    });

    if (!unlockedExplicitly && !unlockedByRoll) return entry;

    const nextEntry: KnowledgeEntry = {
      ...entry,
      revealed: true,
      layer: 'discovered',
      revealedAt: now,
    };
    newlyUnlocked.push(nextEntry);
    return nextEntry;
  });

  return { entries: updated, newlyUnlocked };
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Proteção adicional contra vazamentos acidentais de palavras-chave secretas bloqueadas na narrativa.
 */
export function sanitizeSecretLeaks(
  narrative: string,
  lockedEntries: KnowledgeEntry[],
): { text: string; leakedSecretIds: string[] } {
  let sanitized = narrative;
  const leakedIds = new Set<string>();

  for (const entry of lockedEntries) {
    if (entry.revealed) continue;
    const keywords = (entry.redactionKeywords || []).filter((kw) => kw.trim().length >= 3);
    for (const keyword of keywords) {
      const pattern = new RegExp(escapeRegex(keyword.trim()), 'gi');
      if (pattern.test(sanitized)) {
        leakedIds.add(entry.id);
        sanitized = sanitized.replace(pattern, '[informação oculta]');
      }
    }
  }

  return {
    text: sanitized,
    leakedSecretIds: Array.from(leakedIds),
  };
}
