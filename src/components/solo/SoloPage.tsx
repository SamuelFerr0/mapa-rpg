import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Dice6,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  ImagePlus,
  Layers,
  Loader2,
  Map as MapIcon,
  Minus,
  Package,
  Play,
  Plus,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import { GameScene } from '@/components/game/Scene3D';
import DiceTray3D from '@/components/game/DiceTray3D';
import { renderOriginalPortraitDataUrl } from '@/components/game/standeeArt';
import {
  createMedievalFantasyRules,
  createSurvivalHorrorRules,
  getDynamicSheetFields,
} from '@/lib/campaign-rules';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';
import { rollExpression, type RollResult } from '@/lib/dice';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { CampaignWorldCoordinator } from '@/engine/world-v3/campaign/CampaignWorldCoordinator';
import { planWorldWithAI } from '@/lib/world-plan-client';
import { WorldRenderer } from '@/engine/world-v3/rendering/WorldRenderer';
import { resolvePlayerMove } from '@/engine/world-v3/core/WorldNavigation';
import { TerrainField } from '@/engine/world-v3/terrain/TerrainField';
import type { LocationDefinition } from '@/engine/world-v3/schemas/LocationDefinition.schema';
import type { WorldDefinition } from '@/engine/world-v3/schemas/WorldDefinition.schema';
import { compileFloorplanIRToScene } from '@/lib/floorplan-ir';
import { extractFloorplanFromImageFile } from '@/lib/sketch-analyzer';
import { aiClient, BROWSER_MODELS, supportsBrowserAI } from '@/lib/ai-client';
import type { AIProvider, AIRoute } from '@/lib/ai-client';
import { findSemanticMessages, indexCampaignMessage } from '@/lib/campaign-memory';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseMaps } from '@/lib/supabaseMaps';
import { supabaseSoloCampaignStore } from '@/lib/supabaseSolo';
import type { SoloCampaignListItem } from '@/lib/supabaseSolo';
import {
  adaptCampaignToAction,
  buildChapterSummaryPrompt,
  buildMasterPrompt,
  buildOocPrompt,
  createSoloCampaign,
  createSoloMessage,
  getChapterToSummarize,
  parseMasterTurn,
  SOLO_CHAPTER_PROMPT,
  SOLO_MASTER_PROMPT,
  SOLO_OOC_PROMPT,
} from '@/lib/solo-engine';
import {
  classifyPlayerInput,
  detectAutonomyViolations,
  filterKnowledgeForNarration,
  sanitizeSecretLeaks,
  unlockMatchingSecrets,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type KnowledgeLayer,
} from '@/lib/gm-protocol';
import {
  detectFabricatedDiceInNarrative,
  executeRollQueue,
  executeRollRequest,
  formatRollOutcomeReport,
  normalizeCampaignRules,
  validateAndNormalizeTurnRolls,
  type ActionEconomyMode,
  type CampaignRulesConfig,
} from '@/lib/roll-engine';
import {
  clampTokenFraming,
  createCharacterVisualProfile,
  DEFAULT_TOKEN_FRAMING,
  prepareUploadedReferenceImage,
  serializeVisualToAttributes,
} from '@/lib/character-visuals';
const detectExplicitLocationChange = (
  text: string,
  _currentName?: string | null,
): { changed: boolean; suggestedName?: string } => {
  const m = text.match(/(?:entrar|ir para|chegar|viajar|voltar)\s+(?:na|no|em|para|ao|à)\s+([a-zA-ZÀ-ÿ0-9\s]{3,40})/i);
  if (!m) return { changed: false };
  return { changed: true, suggestedName: m[1].trim() };
};
import { BATTLEMAP_PRESETS, buildPresetBattlemapDataUrl, type BattlemapPresetId } from '@/lib/battlemap-presets';
import { soloCampaignStore } from '@/lib/solo-storage';
import {
  buildSkillsMap,
  findClassDef,
  RPG_CLASSES,
  RPG_SETTINGS,
  SKILL_TRAINING_STEPS,
  type AttributeKey,
  type RpgSettingId,
} from '@/lib/rpg-system';
import type { SoloCampaign, SoloCharacter, SoloDiceType, SoloMap, SoloRollRequest } from '@/lib/solo-engine';
import {
  allocateAttributePoint,
  awardCharacterXp,
  createInitialProgression,
  levelUpCharacter,
  normalizeCharacterProgression,
  recalculateDerivedStats,
  updateProgressionConfig,
  xpRequiredForNextLevel,
} from '@/lib/progression';
import {
  type CameraGroundBasis,
  computeRelativeMoveVector,
  DEFAULT_CAMERA_GROUND_BASIS,
  smoothAngleLerp,
} from '@/lib/camera-movement';
import type { Character } from '@/types';

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object') {
    const item = error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
    const parts = [
      item.message ? String(item.message) : 'Erro desconhecido',
      item.code ? `código ${String(item.code)}` : '',
      item.details ? String(item.details) : '',
      item.hint ? String(item.hint) : '',
    ].filter(Boolean);
    return parts.join(' · ');
  }
  return 'Erro desconhecido';
}

export default function SoloPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCampaignId = searchParams.get('campaign') || undefined;
  const importCharacterId = searchParams.get('importCharacter') || undefined;
  const { user, signOut } = useSupabaseAuth();
  const userId = user?.id;
  const [campaign, setCampaign] = useState<SoloCampaign>(() => soloCampaignStore.load());
  const campaignRef = useRef(campaign);
  const [input, setInput] = useState('');
  const [inputMode, setInputMode] = useState<'auto' | 'ic' | 'ooc'>('auto');
  const [busy, setBusy] = useState(false);
  const [generatingMap, setGeneratingMap] = useState(false);
  const worldCoordinatorRef = useRef(new CampaignWorldCoordinator());
  const [v3Location, setV3Location] = useState<LocationDefinition | null>(null);
  const v3Terrain = useMemo(
    () => (v3Location ? new TerrainField(v3Location.seed, v3Location.biome, v3Location.terrainModifiers ?? []) : null),
    [v3Location],
  );
  // movimento (teclado/D-pad) no mundo v3: usa colisão e altura reais, sem o limite antigo de ±30 m
  const v3Ref = useRef<{ location: LocationDefinition; terrain: TerrainField } | null>(null);
  v3Ref.current = v3Location && v3Terrain ? { location: v3Location, terrain: v3Terrain } : null;
  const [summarizing, setSummarizing] = useState(false);
  const [renderQuality, setRenderQuality] = useState<'low' | 'medium' | 'high'>(() => {
    try {
      const saved = localStorage.getItem('world_v3_quality');
      if (saved === 'low' || saved === 'medium' || saved === 'high') return saved;
    } catch {
      // ignore
    }
    return 'medium';
  });
  const [provider, setProvider] = useState<AIProvider>(() => aiClient.getProvider());
  const [model, setModel] = useState(() => aiClient.getBrowserModel());
  const [lastRoute, setLastRoute] = useState<AIRoute | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [aiProgress, setAiProgress] = useState<{ progress: number; text: string } | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [storageWarning, setStorageWarning] = useState(false);
  const [campaignCloudStatus, setCampaignCloudStatus] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [cloudReady, setCloudReady] = useState(false);
  const [campaignList, setCampaignList] = useState<SoloCampaignListItem[]>([]);
  const [formula] = useState('2d6 + 1d4 + 3');
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceResult, setDiceResult] = useState<RollResult | null>(null);
  const [trayOpen, setTrayOpen] = useState(true);
  const [rollSeed, setRollSeed] = useState(1);
  const [lastQuickFormula, setLastQuickFormula] = useState<string>('1d20');
  const [activeDice, setActiveDice] = useState({ diceType: 'd20', quantity: 1 });
  const [activeHeaderMenu, setActiveHeaderMenu] = useState<'none' | 'map' | 'gm'>('none');
  const [gmMenuTab, setGmMenuTab] = useState<'secrets' | 'rules' | 'engine'>('secrets');
  const [battlemapUrlInput, setBattlemapUrlInput] = useState('');
  const battlemapInputRef = useRef<HTMLInputElement>(null);
  const sketchMapInputRef = useRef<HTMLInputElement>(null);
  const mapVariationRef = useRef(0);
  const [playerRotation, setPlayerRotation] = useState(0);
  const cameraBasisRef = useRef<CameraGroundBasis>(DEFAULT_CAMERA_GROUND_BASIS);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [sheetTab, setSheetTab] = useState<'stats' | 'skills' | 'gear' | 'history' | 'visual'>('stats');
  const [sheetGenreOverride, setSheetGenreOverride] = useState<'auto' | 'medieval_fantasy' | 'survival_horror'>('auto');
  const [showSheet, setShowSheet] = useState(false);
  const [progressionError, setProgressionError] = useState<string | null>(null);
  const [newItem, setNewItem] = useState('');
  const [newSecretTitle, setNewSecretTitle] = useState('');
  const [newSecretContent, setNewSecretContent] = useState('');
  const [newSecretHint, setNewSecretHint] = useState('');
  const [newSecretLayer, setNewSecretLayer] = useState<KnowledgeLayer>('gm_secret');
  const [newSecretCategory, setNewSecretCategory] = useState<KnowledgeCategory>('clue');
  const [newSecretSkill, setNewSecretSkill] = useState('percepcao');
  const [newSecretDc, setNewSecretDc] = useState(15);
  const [newSecretKeywords, setNewSecretKeywords] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const isWorking = busy || generatingMap || diceRolling || campaignCloudStatus === 'loading';

  const commit = useCallback((update: (current: SoloCampaign) => SoloCampaign) => {
    const current = campaignRef.current;
    const next = {
      ...update(current),
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    campaignRef.current = next;
    setCampaign(next);
  }, []);

  const saveTimerRef = useRef<number | null>(null);
  const lastSeenCampaignRef = useRef<SoloCampaign>(campaign);

  useEffect(() => {
    campaignRef.current = campaign;
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;

    // Andar muda só `playerPosition`: salva no máximo 1×/s (serializar a campanha com o mundo v3 a cada passo travava o jogo).
    const prev = lastSeenCampaignRef.current as unknown as Record<string, unknown>;
    const cur = campaign as unknown as Record<string, unknown>;
    lastSeenCampaignRef.current = campaign;
    const onlyPosition =
      prev.id === cur.id &&
      Object.keys(cur).every((k) => k === 'revision' || k === 'updatedAt' || k === 'playerPosition' || prev[k] === cur[k]);

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (onlyPosition) {
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        if (!soloCampaignStore.save(campaignRef.current)) setStorageWarning(true);
      }, 1000);
    } else if (!soloCampaignStore.save(campaign)) {
      setStorageWarning(true);
    }
  }, [campaign]);

  // grava o que estiver pendente ao fechar a aba ou sair da tela
  useEffect(() => {
    const flush = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        soloCampaignStore.save(campaignRef.current);
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      flush();
    };
  }, []);

  useEffect(() => {
    aiClient.setBrowserModel(model);
  }, [model]);

  useEffect(() => {
    aiClient.setProgressHandler((report) => setAiProgress(report));
    return () => aiClient.setProgressHandler(null);
  }, []);

  useEffect(() => {
    setCloudReady(false);
    if (!userId) {
      setCampaignCloudStatus('idle');
      return;
    }

    let cancelled = false;
    setCampaignCloudStatus('loading');
    void Promise.all([
      supabaseSoloCampaignStore.load(userId, requestedCampaignId),
      supabaseSoloCampaignStore.list(userId),
    ]).then(async ([cloudCampaign, list]) => {
      if (cancelled) return;
      setCampaignList(list);
      if (cloudCampaign) {
        commit(() => cloudCampaign);
        setCampaignCloudStatus('saved');
        setPersistenceError(null);
      } else {
        // Migra a campanha local existente no primeiro login, sem descartá-la.
        const result = await supabaseSoloCampaignStore.save(campaignRef.current, userId);
        if (result.ok) setCampaignList([{ id: campaignRef.current.id, title: campaignRef.current.title, updatedAt: campaignRef.current.updatedAt }]);
        setCampaignCloudStatus(result.ok ? 'saved' : 'error');
        setPersistenceError(result.ok ? null : result.error || 'Falha ao migrar a campanha local para a conta.');
      }
      if (!cancelled) setCloudReady(true);
    }).catch((error) => {
      if (!cancelled) {
        setCampaignCloudStatus('error');
        setPersistenceError(errorMessage(error));
        setCloudReady(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userId, commit, requestedCampaignId]);

  useEffect(() => {
    if (!userId || !cloudReady) return;
    setCampaignCloudStatus('saving');
    const timeout = window.setTimeout(() => {
      void supabaseSoloCampaignStore.save(campaign, userId).then((result) => {
        setCampaignCloudStatus(result.ok ? 'saved' : 'error');
        setPersistenceError(result.ok ? null : result.error || 'Falha ao salvar a campanha.');
      }).catch((error) => {
        setCampaignCloudStatus('error');
        setPersistenceError(errorMessage(error));
      });
    }, 750);
    return () => window.clearTimeout(timeout);
  }, [campaign, userId, cloudReady]);

  const persistGeneratedMap = useCallback(async (map: SoloMap) => {
    try {
      localWorkspace.maps.save({
        id: map.id,
        name: map.name,
        objects: map.objects,
        updatedAt: map.updatedAt,
      });
    } catch {
      setStorageWarning(true);
    }

    if (!isSupabaseConfigured) {
      setCloudStatus('idle');
      return;
    }

    setCloudStatus('saving');
    try {
      await supabaseMaps.save({
        map: {
          id: map.id,
          name: map.name,
          description: map.description,
          version: 1,
          is_public: false,
        },
        objects: map.objects,
      });
      setCloudStatus('saved');
      setPersistenceError(null);
    } catch (error) {
      setCloudStatus('error');
      setPersistenceError(`Falha ao salvar o mapa: ${errorMessage(error)}`);
    }
  }, []);

  const buildStableLocationId = (name: string, parentId?: string) => {
    const slug = (name.trim() || 'cena')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cena';
    return parentId ? `${parentId}__${slug}` : slug;
  };

  useEffect(() => {
    const worldKey = `solo_world_v3_${campaign.id}`;
    let worldToRestore: WorldDefinition | undefined = campaign.world;
    if (!worldToRestore) {
      try {
        const raw = localStorage.getItem(worldKey);
        if (raw) worldToRestore = JSON.parse(raw) as WorldDefinition;
      } catch {
        // ignore parse errors
      }
    }
    if (worldToRestore && worldToRestore.locations) {
      const restored = worldCoordinatorRef.current.restoreWorld(worldToRestore);
      setV3Location(restored.activeLocation);
    } else {
      setV3Location(null);
    }
  }, [campaign.id, campaign.world]);

  const inferInitialScope = (locName: string, desc: string): 'interior' | 'region' => {
    const combined = `${locName} ${desc}`;
    const hasExteriorCue =
      /\b(vila|vilarejo|aldeia|povoado|cidade|acampamento|floresta|bosque|vale|montanha|costa|praia|porto|cais|p[aâ]ntano|estrada|rua|pra[cç]a|jardim|p[aá]tio|terreno|colina|fiorde|exterior|fora|arredores|fachada|port[aã]o)\b/i.test(
        combined,
      );
    if (hasExteriorCue) return 'region';
    const isExplicitInterior =
      /\b(no\s+interior|interior\s+d[aeo]|dentro\s+d[aeo]|c[oô]modo|quarto|por[aã]o|subsolo|masmorra|calabou[cç]o|corredor\s+interno|cela\s+d[aeo]|sala\s+de\s+exames|laborat[oó]rio\s+subterr[aâ]neo)\b/i.test(
        combined,
      );
    return isExplicitInterior ? 'interior' : 'region';
  };

  const generateMap = useCallback(async (description: string, name: string, variation = 0) => {
    const currentCampaign = campaignRef.current;
    const currentWorld = worldCoordinatorRef.current.getState().world ?? currentCampaign.world ?? null;
    const initialScope = inferInitialScope(name, description);
    const initialParentId = initialScope === 'interior' ? currentWorld?.activeLocationId : undefined;
    const initialLocKey = buildStableLocationId(name, initialParentId);
    const worldStorageKey = `solo_world_v3_${currentCampaign.id}`;

    const writeWorldCache = (world: WorldDefinition) => {
      try {
        localStorage.setItem(worldStorageKey, JSON.stringify(world));
      } catch {
        // ignore quota errors
      }
    };

    if (currentWorld && !worldCoordinatorRef.current.getState().world) {
      worldCoordinatorRef.current.restoreWorld(currentWorld);
    }

    const existingInitial =
      variation === 0
        ? currentWorld?.locations[initialLocKey] ??
          currentWorld?.locations[buildStableLocationId(name, undefined)]
        : undefined;
    setGeneratingMap(true);
    try {
      const worldPlan = existingInitial
        ? undefined
        : await planWorldWithAI({
            name: name.trim() || 'Cena da campanha',
            description: description.trim(),
            memorySummary: currentCampaign.summary,
            scope: initialScope,
            seed: currentCampaign.id,
            provider,
          });
      // Reconcilia o escopo com o plano semântico: vilas, ermos e prédios únicos (ex.: mansão com jardim/terreno) usam 'region'
      const scope: 'interior' | 'region' = existingInitial
        ? (existingInitial.scope === 'interior' ? 'interior' : 'region')
        : worldPlan
          ? worldPlan.kind === 'structure_interior' && initialScope === 'interior'
            ? 'interior'
            : 'region'
          : initialScope;
      const parentId = existingInitial ? existingInitial.parentLocationId : scope === 'interior' ? currentWorld?.activeLocationId : undefined;
      const locKey = existingInitial ? existingInitial.id : buildStableLocationId(name, parentId);
      const existingLoc = variation === 0 ? currentWorld?.locations[locKey] : undefined;

      const v3Result = await worldCoordinatorRef.current.handleTransition(
        currentCampaign.id,
        {
          action: existingLoc ? 'return' : 'enter_new',
          locationId: locKey,
          parentLocationId: parentId,
          scope,
          name: name.trim() || 'Cena da campanha',
          description: description.trim(),
          requirements: [],
        },
        currentCampaign.summary,
        worldPlan,
      );

      if (v3Result.status === 'failed' || !v3Result.world || !v3Result.activeLocation) {
        throw new Error(v3Result.error || 'Falha ao gerar mundo 3D v3.');
      }

      setV3Location(v3Result.activeLocation);
      writeWorldCache(v3Result.world);

      commit((current) => ({
        ...current,
        world: v3Result.world ?? current.world,
        playerPosition: v3Result.activeLocation?.spawnPoint ?? current.playerPosition,
        messages: [
          ...current.messages,
          createSoloMessage(
            'system',
            existingLoc
              ? `🗺️ Local restaurado: ${v3Result.activeLocation?.name} (${v3Result.activeLocation?.buildings.length ?? 0} construções preservadas).`
              : `🗺️ Mundo 3D criado: ${v3Result.activeLocation?.name} (${v3Result.activeLocation?.buildings.length ?? 0} construções).`,
          ),
        ],
      }));
      return v3Result.activeLocation;
    } catch (error) {
      commit((current) => ({
        ...current,
        messages: [
          ...current.messages,
          createSoloMessage('system', `Não consegui montar o mapa desta cena: ${errorMessage(error)}. A história continua disponível e você pode tentar novamente.`),
        ],
      }));
      return null;
    } finally {
      setGeneratingMap(false);
    }
  }, [commit]);

  const changeProvider = (next: AIProvider) => {
    setProvider(next);
    aiClient.setProvider(next);
    setLastRoute(null);
    setCloudError(null);
    setAiProgress(null);
  };

  const maybeCreateChapter = useCallback(async () => {
    if (summarizing) return;
    const current = campaignRef.current;
    const pending = getChapterToSummarize(current);
    if (!pending) return;
    setSummarizing(true);
    try {
      const summary = await aiClient.narrate(
        buildChapterSummaryPrompt(pending.messages),
        undefined,
        SOLO_CHAPTER_PROMPT,
        false,
        'summary'
      );
      if (!summary.trim()) return;
      commit((latest) => {
        if (latest.chapters.some((chapter) => chapter.endSequence === pending.endSequence)) return latest;
        return {
          ...latest,
          chapters: [
            ...latest.chapters,
            {
              id: createLocalId(),
              title: `Capítulo ${latest.chapters.length + 1}`,
              summary: summary.trim().slice(0, 6000),
              startSequence: pending.startSequence,
              endSequence: pending.endSequence,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
    } catch {
      // O resumo será tentado em um turno futuro; a narrativa nunca é bloqueada.
    } finally {
      setSummarizing(false);
    }
  }, [commit, summarizing]);

  useEffect(() => {
    if (!importCharacterId) return;
    if (userId && !cloudReady) return;
    const found = localWorkspace.characters.list().find((item) => item.id === importCharacterId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('importCharacter');
    setSearchParams(nextParams, { replace: true });
    if (!found) return;
    commit((current) => {
      const normalized = normalizeCharacterProgression(current.character);
      const cls = findClassDef(found.archetype);
      const visual = found.visual ?? createCharacterVisualProfile(found.description, found.archetype);
      return {
        ...current,
        character: recalculateDerivedStats({
          ...normalized,
          name: found.name,
          archetype: cls?.name || found.archetype,
          description: found.description,
          visual,
        }),
        messages: [
          ...current.messages,
          createSoloMessage(
            'system',
            `👤 Personagem "${found.name}" importado para o mapa (${visual.mode === 'uploaded' ? 'imagem de referência' : 'standee procedural'}).`,
          ),
        ],
      };
    });
  }, [importCharacterId, userId, cloudReady, searchParams, setSearchParams, commit]);

  const runMasterTurn = useCallback(async (action: string, base: SoloCampaign) => {
    setBusy(true);
    try {
      const knowledgeCtx = filterKnowledgeForNarration(base.knowledge || []);
      const semanticMessages = await findSemanticMessages(base, action);
      const response = await aiClient.narrate(
        buildMasterPrompt(base, action, semanticMessages),
        undefined,
        SOLO_MASTER_PROMPT,
        true,
        'master',
        { redactionTerms: knowledgeCtx.redactionTerms },
      );
      const turn = parseMasterTurn(response);
      const { rolls: normalizedRolls, mechanicsNotice } = validateAndNormalizeTurnRolls(
        turn.rolls,
        action,
        base.character,
        base.rulesConfig,
      );
      const sanitized = sanitizeSecretLeaks(turn.narrative, knowledgeCtx.lockedEntries);
      const autonomyWarnings = detectAutonomyViolations(sanitized.text, action);
      const fabricatedDice = detectFabricatedDiceInNarrative(sanitized.text, normalizedRolls.length > 0);
      const masterMessage = createSoloMessage(
        'master',
        sanitized.text,
        'ic',
        autonomyWarnings.length ? { autonomyWarnings } : undefined,
      );

      let unlockedTitles: string[] = [];
      commit((current) => {
        const removed = new Set(turn.character.inventoryRemove.map((item) => item.toLocaleLowerCase()));
        const inventory = current.character.inventory.filter((item) => !removed.has(item.toLocaleLowerCase()));
        turn.character.inventoryAdd.forEach((item) => {
          if (!inventory.some((existing) => existing.toLocaleLowerCase() === item.toLocaleLowerCase())) inventory.push(item);
        });
        const health = Math.min(
          current.character.maxHealth,
          Math.max(0, Math.round(turn.character.health ?? current.character.health)),
        );
        const memories = [...current.memories];
        turn.memories.forEach((memory) => {
          const existingIndex = memories.findIndex((item) => item.kind === memory.kind && item.key === memory.key);
          const next = { ...memory, id: existingIndex >= 0 ? memories[existingIndex].id : createLocalId(), updatedAt: new Date().toISOString() };
          if (existingIndex >= 0) memories[existingIndex] = { ...next, pinned: next.pinned || memories[existingIndex].pinned };
          else memories.push(next);
        });

        const existingKnowledge = [...(current.knowledge || [])];
        for (const draft of turn.newSecrets) {
          if (existingKnowledge.some((k) => k.title.toLowerCase() === draft.title.toLowerCase())) continue;
          existingKnowledge.push({
            ...draft,
            id: createLocalId(),
            revealed: draft.layer === 'character_known' || draft.layer === 'player_known' || draft.layer === 'discovered',
            createdAt: new Date().toISOString(),
          });
        }
        const unlocked = unlockMatchingSecrets(existingKnowledge, [], turn.revealSecretIds);
        unlockedTitles = unlocked.newlyUnlocked.map((u) => u.title);

        let nextCharacter: SoloCharacter = { ...current.character, health, inventory };
        const extraMessages = [masterMessage];
        if (turn.character.xpGain && turn.character.xpGain > 0) {
          const xpRes = awardCharacterXp(nextCharacter, turn.character.xpGain, 'Evento da narrativa');
          nextCharacter = xpRes.character;
          extraMessages.push(
            createSoloMessage(
              'system',
              xpRes.leveledUp
                ? `⬆️ +${turn.character.xpGain} XP! Você subiu para o Nível ${nextCharacter.level} (+${xpRes.pointsAdded} pts).`
                : `✨ +${turn.character.xpGain} XP recebidos.`,
            ),
          );
        }
        if (mechanicsNotice) {
          extraMessages.push(createSoloMessage('system', `⚙️ Regra aplicada: ${mechanicsNotice}`));
        }
        if (fabricatedDice) {
          extraMessages.push(createSoloMessage('system', '⚠️ A IA mencionou um valor de dado na narrativa; considere apenas as rolagens oficiais executadas pelo sistema abaixo.'));
        }
        if (sanitized.leakedSecretIds.length) {
          extraMessages.push(createSoloMessage('system', `🔒 ${sanitized.leakedSecretIds.length} detalhe(s) secreto(s) foram protegidos antes de exibição.`));
        }
        if (unlockedTitles.length) {
          extraMessages.push(createSoloMessage('system', `🔓 Segredo(s) descoberto(s): ${unlockedTitles.join(', ')}.`));
        }

        return {
          ...current,
          summary: turn.summary || current.summary,
          memories,
          knowledge: unlocked.entries,
          character: nextCharacter,
          pendingRoll: normalizedRolls[0] ?? null,
          pendingRolls: normalizedRolls,
          playerPosition: turn.playerPosition || current.playerPosition,
          messages: [...current.messages, ...extraMessages],
        };
      });
      if (userId) void indexCampaignMessage(campaignRef.current, masterMessage, userId);

      const explicitLoc = detectExplicitLocationChange(action, base.map?.description);
      const shouldBuildMap = turn.map.action === 'create' || Boolean(explicitLoc?.changed) || (!campaignRef.current.world && !campaignRef.current.map);

      if (shouldBuildMap) {
        const mapDescription = [
          action.trim() ? `Local declarado pelo jogador: ${action.trim().slice(0, 800)}` : '',
          turn.map.description,
          sanitized.text.slice(0, 600),
        ].filter(Boolean).join('\n\n');
        const nextMapName =
          (turn.map.action === 'create' && turn.map.name)
            ? turn.map.name
            : explicitLoc?.suggestedName || turn.map.name || 'Novo local';
        await generateMap(mapDescription, nextMapName, 0);
      }
      void maybeCreateChapter();
    } catch (error) {
      commit((current) => ({
        ...current,
        messages: [
          ...current.messages,
          createSoloMessage(
            'system',
            `A narrativa não pôde ser concluída: ${errorMessage(error)}. Sua ação e a campanha estão salvas; você pode tentar continuar.`,
          ),
        ],
      }));
    } finally {
      setLastRoute(aiClient.getLastRoute());
      setCloudError(aiClient.getLastCloudError());
      setBusy(false);
    }
  }, [commit, generateMap, maybeCreateChapter, userId]);

  const sendMessage = useCallback(async () => {
    const rawAction = input.trim();
    if (!rawAction || isWorking) return;
    const classified = classifyPlayerInput(rawAction, inputMode);
    setInput('');

    if (classified.channel === 'ooc') {
      const oocUserMessage = createSoloMessage('user', classified.cleanText, 'ooc');
      commit((current) => ({
        ...current,
        messages: [...current.messages, oocUserMessage],
      }));
      setBusy(true);
      try {
        const snapshot = campaignRef.current;
        const knowledgeCtx = filterKnowledgeForNarration(snapshot.knowledge || []);
        const answer = await aiClient.narrate(
          buildOocPrompt(snapshot, classified.cleanText),
          undefined,
          SOLO_OOC_PROMPT,
          false,
          'ooc',
          { redactionTerms: knowledgeCtx.redactionTerms },
        );
        const sanitized = sanitizeSecretLeaks(answer.trim(), knowledgeCtx.lockedEntries);
        commit((current) => ({
          ...current,
          messages: [...current.messages, createSoloMessage('master', sanitized.text, 'ooc')],
        }));
      } catch (error) {
        commit((current) => ({
          ...current,
          messages: [...current.messages, createSoloMessage('system', `Falha ao responder dúvida OOC: ${errorMessage(error)}`, 'ooc')],
        }));
      } finally {
        setLastRoute(aiClient.getLastRoute());
        setCloudError(aiClient.getLastCloudError());
        setBusy(false);
      }
      return;
    }

    const adaptedBase = adaptCampaignToAction(campaignRef.current, classified.cleanText);
    const userMessage = createSoloMessage('user', classified.cleanText, 'ic');
    commit((current) => {
      const adapted = adaptCampaignToAction(current, classified.cleanText);
      return {
        ...adapted,
        messages: [...adapted.messages, userMessage],
      };
    });
    if (userId) void indexCampaignMessage(campaignRef.current, userMessage, userId);
    await runMasterTurn(classified.cleanText, adaptedBase);
  }, [input, inputMode, isWorking, commit, runMasterTurn, userId]);

  const executePendingRolls = useCallback(async (toExecute: SoloRollRequest[], remaining: SoloRollRequest[]) => {
    if (isWorking || !toExecute.length) return;
    const outcomes = executeRollQueue(toExecute, undefined, campaignRef.current.rulesConfig);
    const lastOutcome = outcomes[outcomes.length - 1];

    setTrayOpen(true);
    setActiveDice({
      diceType: lastOutcome.diceType,
      quantity: Math.max(1, lastOutcome.rolls.length),
    });
    setLastQuickFormula(lastOutcome.formula);
    setDiceResult({
      formula: lastOutcome.formula,
      diceType: lastOutcome.diceType,
      quantity: Math.max(1, lastOutcome.rolls.length),
      modifier: lastOutcome.modifier,
      rolls: lastOutcome.rolls,
      total: lastOutcome.total,
      ...(lastOutcome.dropped ? { dropped: lastOutcome.dropped } : {}),
    });
    setRollSeed((current) => current + 1);
    setDiceRolling(true);
    await new Promise((resolve) => window.setTimeout(resolve, 1100));
    setDiceRolling(false);

    const reportText = formatRollOutcomeReport(outcomes);
    const rollMessage = createSoloMessage(
      remaining.length === 0 ? 'user' : 'system',
      reportText,
      'ic',
      { rollOutcomes: outcomes },
    );

    let newlyUnlockedTitles: string[] = [];
    commit((current) => {
      const unlocked = unlockMatchingSecrets(current.knowledge || [], outcomes);
      newlyUnlockedTitles = unlocked.newlyUnlocked.map((u) => u.title);
      const extra = newlyUnlockedTitles.length
        ? [createSoloMessage('system', `🔓 Segredo(s) revelado(s) pelo sucesso no teste: ${newlyUnlockedTitles.join(', ')}.`)]
        : [];
      return {
        ...current,
        knowledge: unlocked.entries,
        pendingRoll: remaining[0] ?? null,
        pendingRolls: remaining,
        rolls: [
          ...current.rolls,
          ...outcomes.map((outcome) => ({
            id: outcome.id,
            request: outcome.request,
            formula: outcome.formula,
            rolls: outcome.rolls,
            total: outcome.total,
            createdAt: new Date().toISOString(),
            outcome,
          })),
        ],
        messages: [...current.messages, rollMessage, ...extra],
      };
    });

    if (remaining.length === 0) {
      if (userId) void indexCampaignMessage(campaignRef.current, rollMessage, userId);
      const base = { ...campaignRef.current, pendingRoll: null, pendingRolls: [] };
      await runMasterTurn(`${reportText}\nContinue a narrativa aplicando fielmente cada resultado acima (não altere números).`, base);
    }
  }, [isWorking, commit, runMasterTurn, userId]);

  const rollWith = useCallback(async (request: SoloRollRequest, triggerAi = false) => {
    if (isWorking) return;
    if (triggerAi) {
      await executePendingRolls([request], []);
      return;
    }
    const outcome = executeRollRequest(request, undefined, campaignRef.current.rulesConfig);
    setTrayOpen(true);
    setActiveDice({ diceType: outcome.diceType, quantity: Math.max(1, outcome.rolls.length) });
    setLastQuickFormula(outcome.formula);
    setDiceResult({
      formula: outcome.formula,
      diceType: outcome.diceType,
      quantity: Math.max(1, outcome.rolls.length),
      modifier: outcome.modifier,
      rolls: outcome.rolls,
      total: outcome.total,
      ...(outcome.dropped ? { dropped: outcome.dropped } : {}),
    });
    setRollSeed((current) => current + 1);
    setDiceRolling(true);
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
    setDiceRolling(false);

    const rollMessage = createSoloMessage('system', `🎲 ${outcome.formattedSummary}`, 'ic', { rollOutcomes: [outcome] });
    commit((current) => ({
      ...current,
      rolls: [
        ...current.rolls,
        {
          id: outcome.id,
          request: outcome.request,
          formula: outcome.formula,
          rolls: outcome.rolls,
          total: outcome.total,
          createdAt: new Date().toISOString(),
          outcome,
        },
      ],
      messages: [...current.messages, rollMessage],
    }));
  }, [isWorking, executePendingRolls, commit]);

  const rollFormula = useCallback(async (overrideFormula?: string) => {
    const targetFormula = (overrideFormula ?? formula).trim();
    if (isWorking || !targetFormula) return;
    try {
      const expression = rollExpression(targetFormula);
      const rolls = expression.terms.flatMap((term) => term.result?.rolls || []);
      const singleTerm = expression.terms.length === 1 && expression.terms[0].result ? expression.terms[0].result : null;
      const combined: RollResult = singleTerm
        ? singleTerm
        : {
            formula: expression.formula,
            diceType: 'mixed',
            quantity: rolls.length,
            modifier: 0,
            rolls,
            total: expression.total,
            expression,
          };
      setTrayOpen(true);
      setLastQuickFormula(targetFormula);
      setActiveDice({
        diceType: singleTerm ? singleTerm.diceType : 'mixed',
        quantity: singleTerm ? singleTerm.quantity : rolls.length,
      });
      setDiceResult(combined);
      setRollSeed((current) => current + 1);
      setDiceRolling(true);
      await new Promise((resolve) => window.setTimeout(resolve, 1250));
      setDiceRolling(false);

      const action = `Rolagem na bandeja “${expression.formula}”: dados [${rolls.join(', ')}]; total ${expression.total}.`;
      const request: SoloRollRequest = {
        diceType: (singleTerm ? singleTerm.diceType : 'mixed') as SoloDiceType,
        quantity: Math.max(1, rolls.length),
        modifier: singleTerm ? singleTerm.modifier : 0,
        reason: `Bandeja (${expression.formula})`,
      };
      const rollMessage = createSoloMessage('system', `🎲 ${action}`);
      commit((current) => ({
        ...current,
        rolls: [...current.rolls, {
          id: createLocalId(), request, formula: expression.formula, rolls, total: expression.total,
          createdAt: new Date().toISOString(),
        }],
        messages: [...current.messages, rollMessage],
      }));
    } catch (error) {
      setDiceRolling(false);
      commit((current) => ({
        ...current,
        messages: [...current.messages, createSoloMessage('system', `Fórmula inválida: ${errorMessage(error)}`)],
      }));
    }
  }, [commit, formula, isWorking]);

  const applyBattlemapUrl = useCallback((url: string, label: string, size = 30) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const current = campaignRef.current;
    const baseMap: SoloMap = current.map ?? {
      id: createLocalId(),
      name: label || 'Mapa Tático 2D',
      description: `Mapa 2D ilustrado (${label})`,
      objects: [],
      updatedAt: new Date().toISOString(),
    };
    const updatedMap: SoloMap = {
      ...baseMap,
      name: label || baseMap.name,
      environment: {
        backgroundColor: '#07090d',
        fogColor: '#090c12',
        ambientColor: '#c8d6e5',
        ...(baseMap.environment || {}),
        battlemapUrl: trimmed,
        battlemapSize: size,
      },
      updatedAt: new Date().toISOString(),
    };
    commit((latest) => ({
      ...latest,
      map: updatedMap,
      messages: [
        ...latest.messages,
        createSoloMessage('system', `🗺️ Mapa 2D "${label}" ativo no tabuleiro 3D (clique no piso para mover o personagem).`),
      ],
    }));
    setActiveHeaderMenu('none');
    void persistGeneratedMap(updatedMap);
  }, [commit, persistGeneratedMap]);

  const setBattlemapScale = useCallback((size: number) => {
    const current = campaignRef.current;
    if (!current.map?.environment?.battlemapUrl) return;
    const updatedMap: SoloMap = {
      ...current.map,
      environment: { ...current.map.environment, battlemapSize: size },
      updatedAt: new Date().toISOString(),
    };
    commit((latest) => ({ ...latest, map: updatedMap }));
    void persistGeneratedMap(updatedMap);
  }, [commit, persistGeneratedMap]);

  const handleBattlemapUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        applyBattlemapUrl(dataUrl, file.name.replace(/\.[^.]+$/, '') || 'Mapa Ilustrado');
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }, [applyBattlemapUrl]);

  const handleSketchToMap3D = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || isWorking) return;
    setGeneratingMap(true);
    setActiveHeaderMenu('none');
    try {
      const ir = await extractFloorplanFromImageFile(file, { maxGridSize: 60, targetLongestMeters: 22 });
      const compiled = compileFloorplanIRToScene(ir, { cutawayMode: 'diorama', createId: createLocalId });
      const mapName = file.name.replace(/\.[^.]+$/, '') || 'Planta 3D';
      const updatedMap: SoloMap = {
        id: createLocalId(),
        name: mapName,
        description: `Reconstrução fiel de rascunho (${ir.metrics.roomCount} cômodo(s), ${ir.metrics.corridorCount} corredor(es), ${ir.metrics.doorCount} porta(s)).`,
        objects: compiled.objects,
        environment: compiled.environment,
        updatedAt: new Date().toISOString(),
      };
      commit((latest) => ({
        ...latest,
        map: updatedMap,
        playerPosition: { x: 0, y: 0, z: 0 },
        messages: [
          ...latest.messages,
          createSoloMessage(
            'system',
            `📐 Rascunho convertido para 3D fiel: ${ir.metrics.roomCount} cômodo(s), ${ir.metrics.corridorCount} corredor(es), ${ir.metrics.partitionWallCount} divisória(s), ${ir.metrics.doorCount} porta(s), ${ir.metrics.windowCount} janela(s), ${ir.metrics.objectCount} objeto(s).`,
          ),
        ],
      }));
      void persistGeneratedMap(updatedMap);
    } catch (error) {
      commit((latest) => ({
        ...latest,
        messages: [...latest.messages, createSoloMessage('system', `Falha ao converter rascunho para 3D: ${errorMessage(error)}`)],
      }));
    } finally {
      setGeneratingMap(false);
    }
  }, [isWorking, commit, persistGeneratedMap]);

  const applyPresetBattlemap = useCallback((presetId: BattlemapPresetId, label: string) => {
    const dataUrl = buildPresetBattlemapDataUrl(presetId);
    applyBattlemapUrl(dataUrl, label, 30);
  }, [applyBattlemapUrl]);

  const clearBattlemapOverlay = useCallback(() => {
    const current = campaignRef.current;
    if (!current.map?.environment?.battlemapUrl) return;
    const { battlemapUrl: _removed, ...restEnv } = current.map.environment;
    const updatedMap: SoloMap = {
      ...current.map,
      environment: restEnv,
      updatedAt: new Date().toISOString(),
    };
    commit((latest) => ({ ...latest, map: updatedMap }));
    setActiveHeaderMenu('none');
    void persistGeneratedMap(updatedMap);
  }, [commit, persistGeneratedMap]);

  const generateCurrentScene = useCallback(async () => {
    if (isWorking) return;
    mapVariationRef.current += 1;
    const current = campaignRef.current;
    const latestUser = [...current.messages].reverse().find((message) => message.role === 'user');
    const latestMaster = [...current.messages].reverse().find((message) => message.role === 'master');
    const explicitLoc = latestUser ? detectExplicitLocationChange(latestUser.content, null) : null;
    const description = [
      latestUser ? `Local atual pedido pelo jogador: ${latestUser.content}` : '',
      !explicitLoc && latestMaster ? latestMaster.content.slice(0, 600) : '',
      !latestUser ? current.map?.description || current.summary : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const targetName = explicitLoc?.suggestedName || current.map?.name || 'Cena da campanha';
    await generateMap(description, targetName, mapVariationRef.current);
  }, [isWorking, generateMap]);

  const startNewCampaign = () => {
    if (isWorking) return;
    if (!window.confirm('Começar uma nova campanha? A atual continuará salva na sua conta e poderá ser aberta pelo seletor de campanhas.')) return;
    const next = createSoloCampaign(`Campanha ${campaignList.length + 1}`);
    commit(() => next);
    setCampaignList((current) => [{ id: next.id, title: next.title, updatedAt: next.updatedAt }, ...current]);
    setInput('');
    setCloudStatus('idle');
  };

  const selectCampaign = async (campaignId: string) => {
    if (!userId || campaignId === campaignRef.current.id || isWorking) return;
    setCloudReady(false);
    setCampaignCloudStatus('loading');
    try {
      const selected = await supabaseSoloCampaignStore.load(userId, campaignId);
      if (!selected) throw new Error('Campanha não encontrada.');
      commit(() => selected);
      setCampaignCloudStatus('saved');
      setPersistenceError(null);
    } catch (error) {
      setCampaignCloudStatus('error');
      setPersistenceError(errorMessage(error));
    } finally {
      setCloudReady(true);
    }
  };

  const updateCharacter = (patch: Partial<SoloCharacter>) => {
    commit((current) => ({
      ...current,
      character: { ...current.character, ...patch },
    }));
  };

  const applyWorldDeltaMove = useCallback((dx: number, dz: number, snapAngle = false) => {
    if (Math.abs(dx) < 1e-4 && Math.abs(dz) < 1e-4) return;
    const targetRotation = Math.atan2(dx, dz);
    const activeNpcId = selectedNpcId && campaignRef.current.map?.objects.some((item) => item.id === selectedNpcId)
      ? selectedNpcId
      : null;

    if (activeNpcId) {
      commit((current) => {
        if (!current.map) return current;
        return {
          ...current,
          map: {
            ...current.map,
            objects: current.map.objects.map((item) => item.id === activeNpcId ? {
              ...item,
              position: {
                x: Number(Math.min(30, Math.max(-30, item.position.x + dx)).toFixed(3)),
                y: item.position.y,
                z: Number(Math.min(30, Math.max(-30, item.position.z + dz)).toFixed(3)),
              },
              rotationY: snapAngle ? targetRotation : smoothAngleLerp(item.rotationY, targetRotation, 0.55),
            } : item),
          },
        };
      });
      return;
    }

    const v3 = v3Ref.current;
    if (v3) {
      commit((current) => {
        const p = current.playerPosition;
        const next = resolvePlayerMove(p, { x: p.x + dx, z: p.z + dz }, v3.location, v3.terrain);
        return { ...current, playerPosition: { x: Number(next.x.toFixed(3)), y: next.y, z: Number(next.z.toFixed(3)) } };
      });
      return;
    }

    setPlayerRotation((prev) => (snapAngle ? targetRotation : smoothAngleLerp(prev, targetRotation, 0.55)));
    commit((current) => ({
      ...current,
      playerPosition: {
        x: Number(Math.min(30, Math.max(-30, current.playerPosition.x + dx)).toFixed(3)),
        y: current.playerPosition.y,
        z: Number(Math.min(30, Math.max(-30, current.playerPosition.z + dz)).toFixed(3)),
      },
    }));
  }, [commit, selectedNpcId]);

  const moveRelative = useCallback((forward: number, right: number, speed = 1, snapAngle = false) => {
    const move = computeRelativeMoveVector({ forward, right }, cameraBasisRef.current, speed);
    if (move.magnitude <= 0) return;
    applyWorldDeltaMove(move.dx, move.dz, snapAngle);
  }, [applyWorldDeltaMove]);


  useEffect(() => {
    const pressedKeys = new Set<string>();
    const moveKeySet = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);
    let rafId = 0;
    let lastTick = 0;

    const readDirection = () => ({
      forward: (pressedKeys.has('arrowup') || pressedKeys.has('w') ? 1 : 0) - (pressedKeys.has('arrowdown') || pressedKeys.has('s') ? 1 : 0),
      right: (pressedKeys.has('arrowright') || pressedKeys.has('d') ? 1 : 0) - (pressedKeys.has('arrowleft') || pressedKeys.has('a') ? 1 : 0),
    });

    const tick = (now: number) => {
      const { forward, right } = readDirection();
      if (forward === 0 && right === 0) {
        rafId = 0;
        return;
      }
      const elapsedMs = now - lastTick;
      if (elapsedMs >= 65) {
        const dt = Math.min(elapsedMs / 1000, 0.12);
        const speed = (pressedKeys.has('shift') ? 10.5 : 6.2) * dt;
        moveRelative(forward, right, speed, false);
        lastTick = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (v3Ref.current) return; // no mundo v3 o WASD é tratado dentro do WorldRenderer
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === 'shift') {
        pressedKeys.add('shift');
        return;
      }
      if (!moveKeySet.has(key)) return;
      event.preventDefault();

      const wasPressed = pressedKeys.has(key);
      pressedKeys.add(key);
      if (!wasPressed) {
        const { forward, right } = readDirection();
        if (forward !== 0 || right !== 0) {
          moveRelative(forward, right, event.shiftKey ? 0.95 : 0.55, false);
          lastTick = performance.now();
        }
      }
      if (!rafId) {
        lastTick = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      pressedKeys.delete(event.key.toLowerCase());
      const { forward, right } = readDirection();
      if (forward === 0 && right === 0 && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const clearAll = () => {
      pressedKeys.clear();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAll);
    return () => {
      clearAll();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
    };
  }, [moveRelative]);


  const effectiveVisual = useMemo(
    () => campaign.character.visual ?? createCharacterVisualProfile(campaign.character.description || '', campaign.character.archetype),
    [campaign.character.visual, campaign.character.description, campaign.character.archetype],
  );

  const playerCharacter = useMemo<Character>(() => ({
    id: `solo-${campaign.id}`,
    owner_id: 'solo',
    name: campaign.character.name,
    description: campaign.character.description || campaign.character.archetype,
    ...(effectiveVisual.mode === 'uploaded' && effectiveVisual.referenceImageUrl
      ? { portrait_url: effectiveVisual.referenceImageUrl }
      : {}),
    position: campaign.playerPosition,
    rotation: { x: 0, y: playerRotation, z: 0 },
    attributes: serializeVisualToAttributes({ ...campaign.character.attributes }, effectiveVisual),
    inventory: [...campaign.character.inventory],
    health: campaign.character.health,
    max_health: campaign.character.maxHealth,
    is_npc: false,
    is_visible: true,
    created_at: campaign.createdAt,
    updated_at: campaign.updatedAt,
  }), [campaign, playerRotation, effectiveVisual]);

  const hudPortraitUrl = useMemo(() => {
    if (effectiveVisual.mode === 'uploaded' && effectiveVisual.referenceImageUrl) {
      return effectiveVisual.referenceImageUrl;
    }
    return renderOriginalPortraitDataUrl(playerCharacter);
  }, [effectiveVisual, playerCharacter]);

  const updateVisualProfile = (patch: Partial<typeof effectiveVisual>) => {
    const nextVisual = createCharacterVisualProfile(
      campaignRef.current.character.description || '',
      campaignRef.current.character.archetype,
      {
        ...effectiveVisual,
        ...patch,
        framing: patch.framing ? clampTokenFraming({ ...effectiveVisual.framing, ...patch.framing }) : effectiveVisual.framing,
        updatedAt: new Date().toISOString(),
      },
    );
    updateCharacter({ visual: nextVisual });
  };

  const handleSheetImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await prepareUploadedReferenceImage(file, 768);
      updateVisualProfile({ mode: 'uploaded', referenceImageUrl: dataUrl, framing: effectiveVisual.framing ?? DEFAULT_TOKEN_FRAMING });
    } catch (error) {
      setProgressionError(errorMessage(error));
    }
  };

  const handleAddSecret = () => {
    if (!newSecretTitle.trim() || !newSecretContent.trim()) return;
    const entry: KnowledgeEntry = {
      id: createLocalId(),
      title: newSecretTitle.trim(),
      content: newSecretContent.trim(),
      layer: newSecretLayer,
      category: newSecretCategory,
      ...(newSecretHint.trim() ? { publicHint: newSecretHint.trim() } : {}),
      ...(newSecretSkill.trim() ? { revealSkill: newSecretSkill.trim() } : {}),
      revealDc: Math.max(1, Math.min(60, Number(newSecretDc) || 15)),
      redactionKeywords: newSecretKeywords
        .split(',')
        .map((k) => k.trim())
        .filter((k) => k.length >= 3),
      revealed: newSecretLayer === 'character_known' || newSecretLayer === 'player_known' || newSecretLayer === 'discovered',
      createdAt: new Date().toISOString(),
    };
    commit((current) => ({ ...current, knowledge: [...(current.knowledge || []), entry] }));
    setNewSecretTitle('');
    setNewSecretContent('');
    setNewSecretHint('');
    setNewSecretKeywords('');
  };

  const toggleSecretReveal = (secretId: string) => {
    commit((current) => ({
      ...current,
      knowledge: (current.knowledge || []).map((entry) =>
        entry.id === secretId
          ? {
              ...entry,
              revealed: !entry.revealed,
              layer: !entry.revealed ? 'discovered' : 'gm_secret',
              ...(!entry.revealed ? { revealedAt: new Date().toISOString() } : {}),
            }
          : entry,
      ),
    }));
  };

  const updateRulesConfig = (patch: Partial<CampaignRulesConfig>) => {
    commit((current) => ({
      ...current,
      rulesConfig: normalizeCampaignRules({ ...(current.rulesConfig || {}), ...patch }),
    }));
  };

  const applyClassKit = (className: string) => {
    const cls = findClassDef(className);
    setProgressionError(null);
    commit((current) => {
      const normalized = normalizeCharacterProgression(current.character);
      const prevProg = normalized.progression!;
      const resetProg = {
        ...createInitialProgression(cls.attributes, prevProg.config),
        xp: prevProg.xp,
        totalPointsGranted: prevProg.totalPointsGranted,
        availablePoints: prevProg.totalPointsGranted,
        grantedLevels: prevProg.grantedLevels,
        history: prevProg.history,
      };
      const updated = recalculateDerivedStats({
        ...normalized,
        archetype: cls.name,
        health: cls.maxHealth,
        maxHealth: cls.maxHealth,
        energy: cls.maxEnergy,
        maxEnergy: cls.maxEnergy,
        sanity: cls.maxSanity,
        maxSanity: cls.maxSanity,
        armorClass: cls.armorClass,
        attributes: { ...cls.attributes },
        skills: buildSkillsMap(cls.trainedSkills),
        inventory: [...cls.starterGear],
        progression: resetProg,
      });
      return { ...current, character: updated };
    });
  };

  const adjustAttribute = (key: AttributeKey, delta: number) => {
    const step: 1 | -1 = delta >= 0 ? 1 : -1;
    const result = allocateAttributePoint(campaignRef.current.character, key, step);
    if (!result.ok) {
      setProgressionError(result.error || 'Não foi possível ajustar o atributo.');
      return;
    }
    setProgressionError(null);
    commit((current) => ({ ...current, character: result.character }));
  };

  const handleLevelUp = () => {
    setProgressionError(null);
    const result = levelUpCharacter(campaignRef.current.character);
    if (!result.levelsGained.length) return;
    commit((current) => ({
      ...current,
      character: result.character,
      messages: [
        ...current.messages,
        createSoloMessage(
          'system',
          `⬆️ Nível ${result.character.level} alcançado! +${result.pointsAdded} ponto(s) de atributo disponíveis na ficha (PV/PE/SAN recalculados).`,
        ),
      ],
    }));
  };

  const handleAwardXp = (amount: number) => {
    setProgressionError(null);
    const result = awardCharacterXp(campaignRef.current.character, amount, 'Treino / marco da crônica');
    commit((current) => ({
      ...current,
      character: result.character,
      ...(result.leveledUp
        ? {
            messages: [
              ...current.messages,
              createSoloMessage(
                'system',
                `⬆️ Experiência (+${amount} XP) elevou seu personagem ao Nível ${result.character.level}! +${result.pointsAdded} ponto(s) para distribuir.`,
              ),
            ],
          }
        : {}),
    }));
  };

  const handleUpdatePointsPerLevel = (pointsPerLevel: number) => {
    setProgressionError(null);
    const updated = updateProgressionConfig(campaignRef.current.character, { pointsPerLevel });
    commit((current) => ({ ...current, character: updated }));
  };

  const cycleSkillTraining = (skillId: string) => {
    const currentSkills = campaign.character.skills || {};
    const currentValue = currentSkills[skillId] ?? 0;
    const index = SKILL_TRAINING_STEPS.indexOf(currentValue as (typeof SKILL_TRAINING_STEPS)[number]);
    const nextValue = SKILL_TRAINING_STEPS[(index + 1) % SKILL_TRAINING_STEPS.length];
    updateCharacter({
      skills: { ...currentSkills, [skillId]: nextValue },
    });
  };

  const addInventoryItem = () => {
    const trimmed = newItem.trim();
    if (!trimmed) return;
    if (!campaign.character.inventory.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      updateCharacter({ inventory: [...campaign.character.inventory, trimmed] });
    }
    setNewItem('');
  };

  const normalizedChar = useMemo(() => normalizeCharacterProgression(campaign.character), [campaign.character]);
  const progression = normalizedChar.progression!;
  const energy = campaign.character.energy ?? 10;
  const maxEnergy = campaign.character.maxEnergy ?? 10;
  const sanity = campaign.character.sanity ?? 12;
  const maxSanity = campaign.character.maxSanity ?? 12;
  const sheetFields = useMemo(() => {
    const inferredSurvival = /resident|survival|biohazard|zumbi|investig|ordem|scifi|cientif/i.test(
      `${campaign.title} ${campaign.character.description || ''}`,
    );
    const isSurvival = sheetGenreOverride === 'survival_horror'
      || (sheetGenreOverride === 'auto' && inferredSurvival);
    return getDynamicSheetFields(isSurvival ? createSurvivalHorrorRules() : createMedievalFantasyRules());
  }, [sheetGenreOverride, campaign.title, campaign.character.description]);
  const armorClass = campaign.character.armorClass ?? 12;
  const level = normalizedChar.level ?? 1;
  const nextLevelXp = xpRequiredForNextLevel(level, progression.config);
  const rpgSetting = campaign.character.rpgSetting ?? 'auto';
  const skills = campaign.character.skills || {};

  return (
    <div className="flex min-h-screen flex-col text-[#f3eadc] lg:h-screen lg:overflow-hidden">
      <header className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#5e321a]/70 bg-[#0b0504]/95 px-4 py-2 backdrop-blur">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <Link to="/" className="glass-btn px-2.5 py-1.5" aria-label="Voltar para o início"><ArrowLeft size={16} /></Link>
          <span className="font-serif text-sm font-bold tracking-[0.16em] text-[#f5e7d3] sm:text-base">FORJA DE MAPAS</span>
          <select value={campaign.id} onChange={(event) => void selectCampaign(event.target.value)} className="input-field w-44 px-2.5 py-1.5 text-xs sm:w-52" aria-label="Campanha salva na conta" disabled={campaignCloudStatus === 'loading'}>
            {!campaignList.some((item) => item.id === campaign.id) && <option value={campaign.id}>{campaign.title}</option>}
            {campaignList.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          <span className={`text-[11px] ${campaignCloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`} title={user?.email || ''}>
            {campaignCloudStatus === 'loading' ? 'Carregando...' : campaignCloudStatus === 'saving' ? 'Sincronizando...' : campaignCloudStatus === 'error' ? 'Cache local ativo' : 'Tudo salvo na conta'}
          </span>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          <input ref={battlemapInputRef} type="file" accept="image/*" onChange={handleBattlemapUpload} className="hidden" />
          <input ref={sketchMapInputRef} type="file" accept="image/*" onChange={(e) => void handleSketchToMap3D(e)} className="hidden" />

          <button
            type="button"
            onClick={() => { setShowSheet((prev) => !prev); setActiveHeaderMenu('none'); }}
            className={showSheet ? 'glass-btn-primary px-3 py-1.5 text-xs' : 'glass-btn px-3 py-1.5 text-xs'}
          >
            <UserRound size={14} /> Ficha
            {progression.availablePoints > 0 && (
              <span className="ml-1 rounded bg-emerald-500/30 px-1 py-0.2 text-[10px] font-bold text-emerald-200">+{progression.availablePoints}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveHeaderMenu((prev) => (prev === 'map' ? 'none' : 'map'))}
            className={activeHeaderMenu === 'map' ? 'glass-btn-primary px-2.5 py-1.5 text-xs' : 'glass-btn px-2.5 py-1.5 text-xs'}
          >
            <MapIcon size={14} /> Mapa
          </button>

          <button
            type="button"
            onClick={() => setActiveHeaderMenu((prev) => (prev === 'gm' ? 'none' : 'gm'))}
            className={activeHeaderMenu === 'gm' ? 'glass-btn-primary px-2.5 py-1.5 text-xs' : 'glass-btn px-2.5 py-1.5 text-xs'}
            title={cloudError || (lastRoute?.failedAttempts?.length ? `Fallback: ${lastRoute.failedAttempts.join(' · ')}` : 'Mestre, Segredos, Regras e Motor IA')}
          >
            <Settings size={14} />
            <span className="hidden sm:inline">
              {aiProgress && aiProgress.progress < 1
                ? `${Math.round(aiProgress.progress * 100)}%`
                : 'Mestre'}
            </span>
          </button>

          <button onClick={startNewCampaign} disabled={isWorking} className="glass-btn px-2.5 py-1.5 text-xs disabled:opacity-50"><RotateCw size={14} /> Nova</button>
          <button onClick={() => void signOut()} className="glass-btn px-2.5 py-1.5 text-xs">Sair</button>

          {activeHeaderMenu === 'map' && (
            <div className="glass-panel absolute right-0 top-10 z-50 w-80 space-y-3 p-3.5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#542c17]/70 pb-2">
                <span className="font-serif text-xs font-bold uppercase tracking-wider text-accent-200">Controles do Mapa</span>
                <button type="button" onClick={() => setActiveHeaderMenu('none')} className="text-[#a3856d] hover:text-white" aria-label="Fechar menu Mapa"><X size={14} /></button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => { setActiveHeaderMenu('none'); void generateCurrentScene(); }} disabled={isWorking} className="glass-btn-primary justify-center py-2 text-[11px] disabled:opacity-50">
                  {generatingMap ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  Recriar cena 3D
                </button>
                <button type="button" onClick={() => sketchMapInputRef.current?.click()} disabled={isWorking} className="glass-btn justify-center py-2 text-[11px] disabled:opacity-50">
                  <Layers size={13} /> Rascunho → 3D
                </button>
                {campaign.map && (
                  <Link to={`/editor/${campaign.map.id}`} onClick={() => setActiveHeaderMenu('none')} className="glass-btn col-span-2 justify-center py-1.5 text-[11px]">
                    <ExternalLink size={13} /> Abrir este mapa no Editor 3D
                  </Link>
                )}
              </div>

              <div className="border-t border-[#542c17]/50 pt-2.5 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#b09884]">Mapa 2D / Presets</p>
                <div className="grid grid-cols-2 gap-1">
                  {BATTLEMAP_PRESETS.map((preset) => (
                    <button key={preset.id} type="button" onClick={() => applyPresetBattlemap(preset.id, preset.label)} className="glass-btn flex flex-col items-start px-2 py-1.5 text-left hover:border-accent-400/70">
                      <span className="text-[10px] font-bold text-[#fbf0df]">{preset.label}</span>
                      <span className="text-[9px] text-[#b09884]">{preset.subtitle}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => battlemapInputRef.current?.click()} className="glass-btn w-full justify-center py-1.5 text-[11px]">
                  <ImagePlus size={13} /> Enviar imagem 2D
                </button>
                <div className="flex gap-1.5">
                  <input value={battlemapUrlInput} onChange={(e) => setBattlemapUrlInput(e.target.value)} placeholder="URL direta PNG/JPG/WebP" className="input-field flex-1 px-2 py-1 text-[11px]" />
                  <button type="button" disabled={!battlemapUrlInput.trim()} onClick={() => { applyBattlemapUrl(battlemapUrlInput, 'Mapa Externo'); setBattlemapUrlInput(''); }} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50">Usar</button>
                </div>
                {campaign.map?.environment?.battlemapUrl && (
                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <div className="flex gap-1">
                      {[22, 30, 42].map((sz) => (
                        <button key={sz} type="button" onClick={() => setBattlemapScale(sz)} className={(campaign.map?.environment?.battlemapSize ?? 30) === sz ? 'glass-btn-primary px-1.5 py-0.5 text-[10px]' : 'glass-btn px-1.5 py-0.5 text-[10px]'}>
                          {sz}m
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={clearBattlemapOverlay} className="glass-btn px-2 py-0.5 text-[10px] text-amber-300">Voltar 3D</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeHeaderMenu === 'gm' && (
            <div className="glass-panel absolute right-0 top-10 z-50 w-96 max-w-[calc(100vw-2rem)] space-y-3 p-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#542c17]/70 pb-2">
                <span className="font-serif text-xs font-bold uppercase tracking-wider text-accent-200">Painel do Mestre</span>
                <button type="button" onClick={() => setActiveHeaderMenu('none')} className="text-[#a3856d] hover:text-white" aria-label="Fechar menu Mestre"><X size={14} /></button>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded bg-[#0d0605] p-1 text-[11px]">
                <button type="button" onClick={() => setGmMenuTab('secrets')} className={`rounded py-1 ${gmMenuTab === 'secrets' ? 'bg-accent-500/25 text-accent-200' : 'text-[#a3856d]'}`}>Segredos ({(campaign.knowledge || []).length})</button>
                <button type="button" onClick={() => setGmMenuTab('rules')} className={`rounded py-1 ${gmMenuTab === 'rules' ? 'bg-accent-500/25 text-accent-200' : 'text-[#a3856d]'}`}>Regras</button>
                <button type="button" onClick={() => setGmMenuTab('engine')} className={`rounded py-1 ${gmMenuTab === 'engine' ? 'bg-accent-500/25 text-accent-200' : 'text-[#a3856d]'}`}>Motor IA</button>
              </div>

              {gmMenuTab === 'secrets' && (
                <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1 text-[11px]">
                  <p className="text-[#b09884]">Camadas isoladas: segredos bloqueados são filtrados antes do prompt e redigidos no servidor.</p>
                  {(campaign.knowledge || []).map((entry) => (
                    <div key={entry.id} className="rounded border border-[#4d2916]/70 bg-[#0d0605]/80 p-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <b className="text-[#f5e7d3]">{entry.title}</b>
                          <span className="ml-1.5 text-[9px] uppercase text-accent-300">{entry.layer} · {entry.category}</span>
                        </div>
                        <button type="button" onClick={() => toggleSecretReveal(entry.id)} className="glass-btn px-1.5 py-0.5 text-[10px]" title={entry.revealed ? 'Ocultar novamente' : 'Revelar ao jogador'}>
                          {entry.revealed ? <EyeOff size={11} /> : <Eye size={11} />}
                        </button>
                      </div>
                      <p className="mt-1 text-[#c9b29d]">{entry.content}</p>
                      {entry.revealSkill && <p className="mt-0.5 text-[10px] text-[#8c705b]">Teste: {entry.revealSkill} — DT {entry.revealDc ?? 15}</p>}
                    </div>
                  ))}
                  <div className="space-y-1.5 border-t border-[#542c17]/60 pt-2">
                    <p className="font-semibold text-accent-200">Adicionar entrada de conhecimento</p>
                    <input value={newSecretTitle} onChange={(e) => setNewSecretTitle(e.target.value)} placeholder="Título curto" className="input-field px-2 py-1 text-[11px]" />
                    <textarea value={newSecretContent} onChange={(e) => setNewSecretContent(e.target.value)} rows={2} placeholder="Conteúdo (oculto ou conhecido)" className="input-field px-2 py-1 text-[11px]" />
                    <input value={newSecretHint} onChange={(e) => setNewSecretHint(e.target.value)} placeholder="Indício público sutil (opcional)" className="input-field px-2 py-1 text-[11px]" />
                    <div className="grid grid-cols-2 gap-1.5">
                      <select value={newSecretLayer} onChange={(e) => setNewSecretLayer(e.target.value as KnowledgeLayer)} className="input-field px-1.5 py-1 text-[10px]">
                        <option value="gm_secret">Segredo do Mestre</option>
                        <option value="world_truth">Verdade do Mundo</option>
                        <option value="character_known">Conhec. Personagem</option>
                        <option value="player_known">Conhec. Jogador</option>
                        <option value="discovered">Descoberto</option>
                      </select>
                      <select value={newSecretCategory} onChange={(e) => setNewSecretCategory(e.target.value as KnowledgeCategory)} className="input-field px-1.5 py-1 text-[10px]">
                        <option value="clue">Pista</option>
                        <option value="trap">Armadilha</option>
                        <option value="creature">Criatura</option>
                        <option value="npc_motive">Motivação NPC</option>
                        <option value="room_detail">Detalhe de Sala</option>
                        <option value="plot">Trama</option>
                      </select>
                      <input value={newSecretSkill} onChange={(e) => setNewSecretSkill(e.target.value)} placeholder="Perícia (ex: percepcao)" className="input-field px-2 py-1 text-[10px]" />
                      <input type="number" min={1} max={60} value={newSecretDc} onChange={(e) => setNewSecretDc(Number(e.target.value) || 15)} placeholder="DT" className="input-field px-2 py-1 text-[10px]" />
                    </div>
                    <input value={newSecretKeywords} onChange={(e) => setNewSecretKeywords(e.target.value)} placeholder="Palavras bloqueadas p/ redação (vírgula)" className="input-field px-2 py-1 text-[10px]" />
                    <button type="button" onClick={handleAddSecret} className="glass-btn-primary w-full py-1.5 text-[11px]"><BookOpen size={12} /> Registrar na camada</button>
                  </div>
                </div>
              )}

              {gmMenuTab === 'rules' && (() => {
                const rc = normalizeCampaignRules(campaign.rulesConfig);
                return (
                  <div className="space-y-2.5 text-[11px]">
                    <label className="block text-[#b09884]">
                      Economia de ações / múltiplos ataques
                      <select value={rc.actionEconomyMode} onChange={(e) => updateRulesConfig({ actionEconomyMode: e.target.value as ActionEconomyMode })} className="input-field mt-1 px-2 py-1.5 text-xs">
                        <option value="independent_attacks">Ataques independentes livres</option>
                        <option value="multi_roll_penalty">Múltiplos com penalidade progressiva</option>
                        <option value="strict_turn_limit">Limite estrito por turno</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="text-[#b09884]">
                        Máx./turno
                        <input type="number" min={1} max={10} value={rc.maxAttacksPerTurn} onChange={(e) => updateRulesConfig({ maxAttacksPerTurn: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} className="input-field mt-1 px-2 py-1 text-xs" />
                      </label>
                      <label className="text-[#b09884]">
                        Penalidade
                        <input type="number" min={0} max={10} value={rc.multiAttackPenaltyStep} onChange={(e) => updateRulesConfig({ multiAttackPenaltyStep: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} className="input-field mt-1 px-2 py-1 text-xs" />
                      </label>
                      <label className="text-[#b09884]">
                        DT média
                        <input type="number" min={5} max={35} value={rc.defaultDcMedium} onChange={(e) => updateRulesConfig({ defaultDcMedium: Math.max(5, Math.min(35, Number(e.target.value) || 15)) })} className="input-field mt-1 px-2 py-1 text-xs" />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[#eadbc7]">
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={rc.criticalOn20} onChange={(e) => updateRulesConfig({ criticalOn20: e.target.checked })} className="accent-amber-500" />
                        <span>Crítico no 20</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={rc.fumbleOn1} onChange={(e) => updateRulesConfig({ fumbleOn1: e.target.checked })} className="accent-amber-500" />
                        <span>Falha crítica no 1</span>
                      </label>
                    </div>
                    <p className="text-[10px] text-[#8c705b]">Munição declarada no inventário (ex.: “6 balas”) limita automaticamente os disparos.</p>
                  </div>
                );
              })()}

              {gmMenuTab === 'engine' && (
                <div className="space-y-3">
                  {lastRoute && (
                    <p className="text-[11px] text-[#c9b29d]">
                      Ativo: <b className="text-accent-200">{lastRoute.provider}</b>
                      {lastRoute.failedAttempts?.length ? ` (antes: ${lastRoute.failedAttempts[0]})` : ''}
                    </p>
                  )}
                  <label className="block text-[11px] text-[#b09884]">
                    Modo de execução
                    <select value={provider} onChange={(event) => changeProvider(event.target.value as AIProvider)} className="input-field mt-1 px-3 py-2 text-xs" aria-label="Modo de execução da IA">
                      <option value="auto">Automático (Nuvem + WebGPU)</option>
                      <option value="browser" disabled={!supportsBrowserAI()}>Somente local (WebGPU)</option>
                    </select>
                  </label>
                  <label className="block text-[11px] text-[#b09884]">
                    Modelo local (contingência)
                    <select value={model} onChange={(event) => setModel(event.target.value)} className="input-field mt-1 px-3 py-2 text-xs" aria-label="Modelo da contingência no navegador">
                      {BROWSER_MODELS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:overflow-hidden">
        {/* Tabuleiro 3D em tela cheia */}
        <section className="relative min-h-[540px] flex-1 overflow-hidden bg-[#090605] lg:h-full">
          {v3Location ? (
            <WorldRenderer
              location={v3Location}
              className="h-full w-full"
              playerCharacter={playerCharacter}
              playerPosition={campaign.playerPosition}
              onPlayerMove={(pos) => commit((current) => ({ ...current, playerPosition: pos }))}
              npcs={v3Location.npcs}
              selectedNpcId={selectedNpcId}
              onNpcClick={(npc) => setSelectedNpcId((prev) => prev === npc.id ? null : npc.id)}
              onPoiClick={(poi) => {
                if (poi.kind !== 'building_entrance') {
                  setInput(`Observo e examino ${poi.name}.`);
                  return;
                }
                if (isWorking) return;
                const currentCampaign = campaignRef.current;
                const posKey = `solo_world_positions_${currentCampaign.id}`;
                const readPositions = (): Record<string, { x: number; y: number; z: number }> => {
                  try {
                    return JSON.parse(localStorage.getItem(posKey) || '{}') as Record<string, { x: number; y: number; z: number }>;
                  } catch {
                    return {};
                  }
                };
                const positions = readPositions();
                positions[v3Location.id] = currentCampaign.playerPosition;
                try {
                  localStorage.setItem(posKey, JSON.stringify(positions));
                } catch {
                  // ignore quota
                }
                const targetId = poi.linkedLocationId || `${v3Location.id}__${poi.id}`;
                const currentWorld = worldCoordinatorRef.current.getState().world ?? currentCampaign.world;
                const isReturning = Boolean(currentWorld?.locations[targetId]);
                const isExitingToParent = targetId === v3Location.parentLocationId;
                void worldCoordinatorRef.current.handleTransition(
                  currentCampaign.id,
                  {
                    action: isReturning ? 'return' : 'enter_new',
                    locationId: targetId,
                    parentLocationId: isExitingToParent ? undefined : v3Location.id,
                    scope: isExitingToParent ? 'region' : 'interior',
                    name: poi.name,
                    description: poi.description,
                    requirements: [],
                  },
                  currentCampaign.summary,
                ).then((res) => {
                  if (res.world && res.activeLocation) {
                    setV3Location(res.activeLocation);
                    const restoredPos = positions[res.activeLocation.id] ?? res.activeLocation.spawnPoint;
                    try {
                      localStorage.setItem(`solo_world_v3_${currentCampaign.id}`, JSON.stringify(res.world));
                    } catch {
                      // ignore
                    }
                    commit((current) => ({
                      ...current,
                      world: res.world ?? current.world,
                      playerPosition: restoredPos,
                    }));
                  }
                });
              }}
              cameraBasisRef={cameraBasisRef}
              cameraKeyboardEnabled
              quality={renderQuality}
            />
          ) : campaign.map ? (
            <GameScene
              key={campaign.map.id}
              characters={[playerCharacter]}
              objects={campaign.map.objects}
              environment={campaign.map.environment}
              quality="medium"
              selectedNpcId={selectedNpcId}
              onNpcClick={(npc) => setSelectedNpcId((prev) => prev === npc.id ? null : npc.id)}
              cameraBasisRef={cameraBasisRef}
              cameraKeyboardEnabled={false}
              embedded
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,#2b1109_0,#0c0605_70%)] p-8 text-center">
              <MapIcon className="mb-4 text-accent-300" size={42} />
              <h2 className="font-serif text-xl font-semibold text-[#fbf0df]">O tabuleiro nasce com a crônica</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#bfa894]">Descreva na crônica onde seu personagem está e o cenário 3D será erguido ao seu redor.</p>
              <button onClick={generateCurrentScene} disabled={isWorking} className="glass-btn-primary mt-5 text-xs disabled:opacity-50">
                <Sparkles size={15} /> Gerar cenário atual
              </button>
            </div>
          )}

          {/* Placa de local e ações no topo do mapa */}
          <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex items-start justify-between gap-3">
            <div className="glass-panel px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#b09884]">Local atual</p>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-base font-bold text-[#fbf0df]">{v3Location?.name || campaign.map?.name || 'Cena ainda não criada'}</h2>
                <select
                  aria-label="Qualidade 3D"
                  value={renderQuality}
                  onChange={(e) => {
                    const next = e.target.value as 'low' | 'medium' | 'high';
                    setRenderQuality(next);
                    try {
                      localStorage.setItem('world_v3_quality', next);
                    } catch {
                      // ignore
                    }
                  }}
                  className="pointer-events-auto rounded border border-[#5c4636] bg-[#1a130e]/90 px-1.5 py-0.5 text-[10px] text-[#e5d2ba]"
                >
                  <option value="low">Baixa</option>
                  <option value="medium">Média</option>
                  <option value="high">Alta</option>
                </select>
              </div>
              {isSupabaseConfigured && cloudStatus !== 'idle' && (
                <p className={`mt-0.5 flex items-center gap-1 text-[10px] ${cloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`}>
                  <Cloud size={11} /> {cloudStatus === 'saving' ? 'Salvando mapa...' : cloudStatus === 'saved' ? 'Mapa salvo na nuvem' : 'Salvo localmente; nuvem indisponível'}
                </p>
              )}
            </div>
          </div>

          {generatingMap && (
            <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center">
              <span className="glass-panel px-4 py-1.5 text-xs text-accent-200">
                Construindo arquitetura, luzes e peças do cenário...
              </span>
            </div>
          )}

          {/* HUD compacto clicável do personagem no canto inferior esquerdo */}
          <div className="pointer-events-auto absolute bottom-3 left-3 z-20 w-[min(324px,calc(100%-7.5rem))]">
            {selectedNpcId && campaign.map?.objects.find((item) => item.id === selectedNpcId) && (
              <div className="glass-panel mb-1.5 flex items-center justify-between px-2.5 py-1 text-[11px] text-accent-200">
                <span>Movendo NPC: <b>{campaign.map.objects.find((item) => item.id === selectedNpcId)?.assetName || 'NPC'}</b></span>
                <button type="button" onClick={() => setSelectedNpcId(null)} className="text-[#b09884] hover:text-white">Voltar ao meu</button>
              </div>
            )}
            <div
              role="button"
              tabIndex={0}
              onClick={() => { setShowSheet((prev) => !prev); setActiveHeaderMenu('none'); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowSheet((prev) => !prev); setActiveHeaderMenu('none'); } }}
              title="Clique para abrir ou fechar a ficha do personagem"
              className="glass-panel cursor-pointer p-2.5 transition-colors hover:border-accent-400/60"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-accent-400/40 bg-[#140c09]">
                  {hudPortraitUrl ? (
                    <img src={hudPortraitUrl} alt={campaign.character.name} className="h-full w-full object-cover" />
                  ) : (
                    <UserRound size={18} className="text-accent-300/80" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-serif text-sm font-bold text-[#fbf0df]">{campaign.character.name}</span>
                    <span className="truncate text-[10px] uppercase tracking-wider text-accent-300">· {campaign.character.archetype}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-[#b09884]">
                    <span>Nv. {level}</span>
                    <span className="flex items-center gap-0.5"><Shield size={10} className="text-accent-300" /> CA {armorClass}</span>
                    {progression.availablePoints > 0 && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[10px] font-bold text-emerald-300">
                        +{progression.availablePoints} pt{progression.availablePoints > 1 ? 's' : ''}
                      </span>
                    )}
                    <span>FOR {campaign.character.attributes.forca} · AGI {campaign.character.attributes.agilidade} · INT {campaign.character.attributes.intelecto}</span>
                  </div>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="flex items-center gap-1">
                  <Heart size={10} className="shrink-0 text-red-400" />
                  <div className="h-1.5 flex-1 overflow-hidden bg-red-950"><div className="h-full bg-red-500" style={{ width: `${(campaign.character.health / Math.max(1, campaign.character.maxHealth)) * 100}%` }} /></div>
                  <span>{campaign.character.health}/{campaign.character.maxHealth}</span>
                </div>
                {sheetFields.showEnergy && (
                  <div className="flex items-center gap-1">
                    <Zap size={10} className="shrink-0 text-amber-400" />
                    <div className="h-1.5 flex-1 overflow-hidden bg-amber-950"><div className="h-full bg-amber-400" style={{ width: `${(energy / Math.max(1, maxEnergy)) * 100}%` }} /></div>
                    <span>{energy}/{maxEnergy}</span>
                  </div>
                )}
                {sheetFields.showSanity && (
                  <div className="flex items-center gap-1">
                    <Brain size={10} className="shrink-0 text-sky-400" />
                    <div className="h-1.5 flex-1 overflow-hidden bg-sky-950"><div className="h-full bg-sky-400" style={{ width: `${(sanity / Math.max(1, maxSanity)) * 100}%` }} /></div>
                    <span>{sanity}/{maxSanity}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bandeja 3D física de dados estilo Owlbear + D-pad no canto inferior direito */}
          <div className="pointer-events-auto absolute bottom-3 right-3 z-20 flex items-end justify-end gap-2">
            <DiceTray3D
              open={trayOpen}
              onToggleOpen={() => setTrayOpen((prev) => !prev)}
              rolling={diceRolling}
              rollSeed={rollSeed}
              result={diceResult}
              diceType={activeDice.diceType}
              quantity={activeDice.quantity}
              disabled={isWorking}
              onQuickRoll={(expr) => void rollFormula(expr)}
              onReroll={() => void rollFormula(lastQuickFormula)}
              onClear={() => setDiceResult(null)}
            />
            <div className="glass-panel p-1.5" title="Direcionais alinhados à perspectiva atual da câmera">
              <div className="grid grid-cols-3 gap-0.5">
                <span />
                <button type="button" onClick={() => moveRelative(1, 0, 0.9, false)} className="glass-btn p-1.5" aria-label="Mover para frente (câmera)"><ChevronUp size={14} /></button>
                <span />
                <button type="button" onClick={() => moveRelative(0, -1, 0.9, false)} className="glass-btn p-1.5" aria-label="Mover para esquerda (câmera)"><ChevronLeft size={14} /></button>
                <button type="button" onClick={() => moveRelative(-1, 0, 0.9, false)} className="glass-btn p-1.5" aria-label="Mover para trás (câmera)"><ChevronDown size={14} /></button>
                <button type="button" onClick={() => moveRelative(0, 1, 0.9, false)} className="glass-btn p-1.5" aria-label="Mover para direita (câmera)"><ChevronRight size={14} /></button>
              </div>
            </div>
          </div>

          {/* Drawer / Painel completo da Ficha do Personagem */}
          {showSheet && (
            <section className="glass-panel absolute bottom-28 left-3 right-3 z-30 max-h-[65%] overflow-y-auto p-4 lg:right-auto lg:w-[680px]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#542c17]/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <UserRound size={15} className="text-accent-300" />
                  <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#fbf0df]">Ficha do Personagem</h3>
                  <span className="border border-[#61341b] bg-[#1c0e09] px-2 py-0.5 text-[10px] text-accent-200">Nv. {level}</span>
                  <span className="border border-[#61341b] bg-[#1c0e09] px-2 py-0.5 text-[10px] text-[#e6d5c1]">CA {armorClass}</span>
                  <span className={`border px-2 py-0.5 text-[10px] font-semibold ${progression.availablePoints > 0 ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300' : 'border-[#61341b] bg-[#1c0e09] text-[#a3856d]'}`}>
                    {progression.availablePoints} pt{progression.availablePoints === 1 ? '' : 's'} disp.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <button type="button" onClick={() => setSheetTab('stats')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'stats' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Atributos</button>
                  <button type="button" onClick={() => setSheetTab('skills')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'skills' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Perícias</button>
                  <button type="button" onClick={() => setSheetTab('gear')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'gear' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Inventário ({campaign.character.inventory.length})</button>
                  <button type="button" onClick={() => setSheetTab('history')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'history' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Histórico ({progression.history.length})</button>
                  <button type="button" onClick={() => setSheetTab('visual')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'visual' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Visual & Token</button>
                  <select
                    value={sheetGenreOverride}
                    onChange={(e) => setSheetGenreOverride(e.target.value as 'auto' | 'medieval_fantasy' | 'survival_horror')}
                    aria-label="Gênero da ficha"
                    className="ml-auto border border-[#4d2916]/80 bg-[#0d0605]/90 px-2 py-1 text-[11px] text-[#d6c2ae]"
                  >
                    <option value="auto">Ficha: Auto</option>
                    <option value="medieval_fantasy">Fantasia (Mana)</option>
                    <option value="survival_horror">Survival (SAN)</option>
                  </select>
                  <button type="button" onClick={() => setShowSheet(false)} className="ml-1 text-[#a3856d] hover:text-white" aria-label="Fechar ficha"><X size={15} /></button>
                </div>
              </div>

              {sheetTab === 'stats' && (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input value={campaign.character.name} onChange={(event) => updateCharacter({ name: event.target.value })} className="input-field px-3 py-1.5 text-sm" aria-label="Nome do personagem" placeholder="Nome" />
                    <div className="flex gap-1">
                      <select value={campaign.character.archetype} onChange={(event) => updateCharacter({ archetype: event.target.value })} className="input-field flex-1 px-3 py-1.5 text-sm" aria-label="Classe do personagem">
                        {RPG_CLASSES.map((cls) => (
                          <option key={cls.name} value={cls.name}>{cls.name} ({cls.category})</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => applyClassKit(campaign.character.archetype)} className="glass-btn px-2.5 py-1.5 text-[11px]" title="Aplicar atributos, perícias e equipamento iniciais desta classe">Kit</button>
                    </div>
                    <input value={campaign.character.origin || ''} onChange={(event) => updateCharacter({ origin: event.target.value })} className="input-field px-3 py-1.5 text-sm" aria-label="Origem do personagem" placeholder="Origem / Antecedente" />
                    <select value={rpgSetting} onChange={(event) => updateCharacter({ rpgSetting: event.target.value as RpgSettingId })} className="input-field px-3 py-1.5 text-sm" aria-label="Cenário do RPG">
                      {RPG_SETTINGS.map((setting) => (
                        <option key={setting.id} value={setting.id}>{setting.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Barra de Progressão, XP, Nível e Regra de Pontos */}
                  <div className="space-y-2 border border-[#542c17]/70 bg-[#0d0605]/85 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-accent-200">Nível {level}</span>
                        <span className="text-[11px] text-[#b09884]">XP: {progression.xp}/{nextLevelXp}</span>
                        <span className={`text-[11px] font-semibold ${progression.availablePoints > 0 ? 'text-emerald-300' : 'text-[#8c705b]'}`}>
                          Disponíveis: {progression.availablePoints} (Ganhos: {progression.totalPointsGranted})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="flex items-center gap-1 text-[10px] text-[#b09884]">
                          Pts/Nv:
                          <select
                            value={progression.config.pointsPerLevel}
                            onChange={(e) => handleUpdatePointsPerLevel(Number(e.target.value))}
                            className="input-field w-12 px-1 py-0.5 text-[10px]"
                            aria-label="Pontos por nível"
                          >
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </label>
                        <button type="button" onClick={() => handleAwardXp(25)} className="glass-btn px-2 py-0.5 text-[10px]">+25 XP</button>
                        <button type="button" onClick={handleLevelUp} className="glass-btn-primary px-2.5 py-0.5 text-[10px]">Subir Nível</button>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-[#24130d]">
                      <div className="h-full bg-accent-400 transition-all" style={{ width: `${Math.min(100, (progression.xp / Math.max(1, nextLevelXp)) * 100)}%` }} />
                    </div>
                    {progressionError && (
                      <p className="text-[11px] text-amber-300" role="status">{progressionError}</p>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                      <Heart size={12} className="shrink-0 text-red-400" />
                      <button onClick={() => updateCharacter({ health: Math.max(0, campaign.character.health - 1) })} className="glass-btn p-1" aria-label="Diminuir vida"><Minus size={11} /></button>
                      <div className="h-2 flex-1 overflow-hidden bg-red-950"><div className="h-full bg-red-500" style={{ width: `${(campaign.character.health / Math.max(1, campaign.character.maxHealth)) * 100}%` }} /></div>
                      <button onClick={() => updateCharacter({ health: Math.min(campaign.character.maxHealth, campaign.character.health + 1) })} className="glass-btn p-1" aria-label="Aumentar vida"><Plus size={11} /></button>
                      <button onClick={() => updateCharacter({ health: Math.max(0, campaign.character.health - 5) })} className="glass-btn px-1.5 py-0.5 text-[10px]" title="Dano narrativo">-5</button>
                      <button onClick={() => updateCharacter({ health: Math.min(campaign.character.maxHealth, campaign.character.health + 8) })} className="glass-btn px-1.5 py-0.5 text-[10px] text-emerald-300" title="Cura narrativa sem kit">+8</button>
                      <span className="w-12 text-right text-[11px]">{campaign.character.health}/{campaign.character.maxHealth} PV</span>
                    </div>
                    {sheetFields.showEnergy && (
                      <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                        <Zap size={12} className="shrink-0 text-amber-400" />
                        <button onClick={() => updateCharacter({ energy: Math.max(0, energy - 1) })} className="glass-btn p-1" aria-label="Diminuir energia"><Minus size={11} /></button>
                        <div className="h-2 flex-1 overflow-hidden bg-amber-950"><div className="h-full bg-amber-400" style={{ width: `${(energy / Math.max(1, maxEnergy)) * 100}%` }} /></div>
                        <button onClick={() => updateCharacter({ energy: Math.min(maxEnergy, energy + 1) })} className="glass-btn p-1" aria-label="Aumentar energia"><Plus size={11} /></button>
                        <span className="w-12 text-right text-[11px]">{energy}/{maxEnergy} {sheetFields.energyLabel}</span>
                      </div>
                    )}
                    {sheetFields.showSanity && (
                      <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                        <Brain size={12} className="shrink-0 text-sky-400" />
                        <button onClick={() => updateCharacter({ sanity: Math.max(0, sanity - 1) })} className="glass-btn p-1" aria-label="Diminuir sanidade"><Minus size={11} /></button>
                        <div className="h-2 flex-1 overflow-hidden bg-sky-950"><div className="h-full bg-sky-400" style={{ width: `${(sanity / Math.max(1, maxSanity)) * 100}%` }} /></div>
                        <button onClick={() => updateCharacter({ sanity: Math.min(maxSanity, sanity + 1) })} className="glass-btn p-1" aria-label="Aumentar sanidade"><Plus size={11} /></button>
                        <span className="w-12 text-right text-[11px]">{sanity}/{maxSanity} SAN</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {([
                      ['forca', 'FOR'],
                      ['agilidade', 'AGI'],
                      ['intelecto', 'INT'],
                      ['presenca', 'PRE'],
                      ['vigor', 'VIG'],
                    ] as [AttributeKey, string][]).map(([key, label]) => {
                      const val = campaign.character.attributes[key] ?? 0;
                      const baseVal = progression.baseAttributes[key] ?? 0;
                      const canRefund = val > baseVal && progression.totalPointsSpent > 0;
                      const canSpend = progression.availablePoints > 0 && val < progression.config.maxAttributeValue;
                      return (
                        <div key={key} className="border border-[#542c17]/70 bg-[#0d0605]/80 p-2 text-center">
                          <span className="block text-[10px] font-bold tracking-wider text-[#b09884]">{label}</span>
                          <div className="mt-1 flex items-center justify-center gap-1.5">
                            <button type="button" onClick={() => adjustAttribute(key, -1)} disabled={!canRefund} className="text-[#8c6b53] hover:text-white disabled:opacity-30" aria-label={`Diminuir ${label}`}><Minus size={11} /></button>
                            <b className="text-base text-accent-200">{val}</b>
                            <button type="button" onClick={() => adjustAttribute(key, 1)} disabled={!canSpend} className="text-[#8c6b53] hover:text-emerald-300 disabled:opacity-30" aria-label={`Aumentar ${label}`}><Plus size={11} /></button>
                          </div>
                          <span className="mt-0.5 block text-[9px] text-[#785c48]">base {baseVal}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sheetTab === 'skills' && (
                <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
                  {sheetFields.skills.map((skill) => {
                    const bonus = skills[skill.id] ?? 0;
                    const attrVal = campaign.character.attributes[skill.attribute] ?? 0;
                    const totalMod = bonus + attrVal;
                    return (
                      <div key={skill.id} className="flex items-center justify-between gap-1 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5 text-xs">
                        <div className="min-w-0">
                          <span className="block truncate font-medium text-[#f5e7d3]">{skill.label}</span>
                          <button type="button" onClick={() => cycleSkillTraining(skill.id)} className="text-[10px] text-[#b09884] hover:text-accent-300" title="Alterar treinamento (+0 / +2 / +5 / +10)">
                            Treino +{bonus}
                          </button>
                        </div>
                        <button type="button" disabled={isWorking} onClick={() => void rollWith({ diceType: 'd20', quantity: 1, modifier: totalMod, reason: `Teste de ${skill.label}` })} className="glass-btn shrink-0 px-2 py-1 text-[10px]">
                          <Dice6 size={11} /> +{totalMod}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {sheetTab === 'gear' && (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input value={newItem} onChange={(event) => setNewItem(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addInventoryItem(); } }} className="input-field flex-1 px-3 py-1.5 text-xs" placeholder="Adicionar item, arma, poção ou pista..." aria-label="Novo item do inventário" />
                    <button type="button" onClick={addInventoryItem} className="glass-btn-primary px-3 py-1.5 text-xs"><Plus size={13} /> Adicionar</button>
                  </div>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                    {campaign.character.inventory.length ? campaign.character.inventory.map((item) => (
                      <span key={item} className="flex items-center gap-1.5 border border-[#5c321b]/80 bg-[#1a0d08] px-2.5 py-1 text-[11px] text-[#f3eadc]">
                        <Package size={11} className="text-accent-300" />
                        {item}
                        <button onClick={() => updateCharacter({ inventory: campaign.character.inventory.filter((existing) => existing !== item) })} aria-label={`Remover ${item}`} className="text-[#8c6b53] hover:text-red-400"><X size={11} /></button>
                      </span>
                    )) : <span className="text-xs text-[#8c705b]">Inventário vazio.</span>}
                  </div>
                </div>
              )}

              {sheetTab === 'history' && (
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {progression.history.length ? [...progression.history].reverse().map((event) => (
                    <div key={event.id} className="flex items-start justify-between gap-2 border border-[#4d2916]/60 bg-[#0d0605]/70 px-2.5 py-1.5 text-xs">
                      <span className="text-[#eadbc7]">{event.summary}</span>
                      <span className="shrink-0 text-[10px] text-[#8c705b]">Nv.{event.level}</span>
                    </div>
                  )) : (
                    <p className="text-xs text-[#8c705b]">Nenhuma evolução registrada ainda. Ganhe XP ou suba de nível para acompanhar o histórico.</p>
                  )}
                </div>
              )}

              {sheetTab === 'visual' && (
                <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                  <div className="space-y-2.5 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateVisualProfile({ mode: 'original' })}
                        className={effectiveVisual.mode === 'original' ? 'glass-btn-primary px-2.5 py-1 text-[11px]' : 'glass-btn px-2.5 py-1 text-[11px]'}
                      >
                        Original (Descrição)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateVisualProfile({ mode: 'uploaded' })}
                        className={effectiveVisual.mode === 'uploaded' ? 'glass-btn-primary px-2.5 py-1 text-[11px]' : 'glass-btn px-2.5 py-1 text-[11px]'}
                      >
                        Imagem de Referência
                      </button>
                    </div>

                    <label className="block text-[11px] text-[#b09884]">
                      Descrição física (raça, cabelos, olhos, roupas, equipamentos)
                      <textarea
                        value={campaign.character.description || ''}
                        onChange={(e) => {
                          const desc = e.target.value;
                          const nextVisual = createCharacterVisualProfile(desc, campaign.character.archetype, {
                            ...effectiveVisual,
                            updatedAt: new Date().toISOString(),
                          });
                          updateCharacter({ description: desc, visual: nextVisual });
                        }}
                        rows={2}
                        className="input-field mt-1 px-2.5 py-1.5 text-xs"
                        placeholder="Ex.: Elfo de cabelos brancos longos, olhos verdes, manto verde e arco..."
                      />
                    </label>

                    {effectiveVisual.mode === 'uploaded' && (
                      <div className="space-y-2 border border-[#542c17]/70 bg-[#0d0605]/80 p-2.5">
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 border border-dashed border-accent-400/50 bg-accent-500/10 px-2 py-1.5 text-[11px] text-accent-200">
                          <input type="file" accept="image/*" className="sr-only" onChange={(e) => void handleSheetImageUpload(e)} />
                          <ImagePlus size={13} /> {effectiveVisual.referenceImageUrl ? 'Trocar imagem' : 'Enviar imagem PNG/JPG/WebP'}
                        </label>
                        <label className="flex items-start gap-1.5 text-[10px] text-[#c9b29d]">
                          <input
                            type="checkbox"
                            checked={Boolean(effectiveVisual.rightsConfirmed)}
                            onChange={(e) => updateVisualProfile({ rightsConfirmed: e.target.checked })}
                            className="mt-0.5 accent-amber-500"
                          />
                          <span>Confirmo que possuo permissão de uso desta imagem.</span>
                        </label>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[#b09884]">
                          <label>
                            Formato
                            <select
                              value={effectiveVisual.framing.shape}
                              onChange={(e) => updateVisualProfile({ framing: { ...effectiveVisual.framing, shape: e.target.value as 'standee' | 'medallion' } })}
                              className="input-field mt-0.5 px-1.5 py-1 text-[10px]"
                            >
                              <option value="standee">Standee 2.5D</option>
                              <option value="medallion">Medalhão Circular</option>
                            </select>
                          </label>
                          <label>
                            Zoom ({effectiveVisual.framing.zoom.toFixed(2)}x)
                            <input
                              type="range"
                              min="0.6"
                              max="2.5"
                              step="0.05"
                              value={effectiveVisual.framing.zoom}
                              onChange={(e) => updateVisualProfile({ framing: { ...effectiveVisual.framing, zoom: Number(e.target.value) } })}
                              className="mt-1 w-full accent-amber-500"
                            />
                          </label>
                          <label>
                            Eixo X ({effectiveVisual.framing.offsetX.toFixed(2)})
                            <input
                              type="range"
                              min="-1"
                              max="1"
                              step="0.05"
                              value={effectiveVisual.framing.offsetX}
                              onChange={(e) => updateVisualProfile({ framing: { ...effectiveVisual.framing, offsetX: Number(e.target.value) } })}
                              className="mt-1 w-full accent-amber-500"
                            />
                          </label>
                          <label>
                            Eixo Y ({effectiveVisual.framing.offsetY.toFixed(2)})
                            <input
                              type="range"
                              min="-1"
                              max="1"
                              step="0.05"
                              value={effectiveVisual.framing.offsetY}
                              onChange={(e) => updateVisualProfile({ framing: { ...effectiveVisual.framing, offsetY: Number(e.target.value) } })}
                              className="mt-1 w-full accent-amber-500"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                    <p className="text-[10px] text-[#8c705b]">
                      Espécie: <b>{effectiveVisual.appearance.species}</b> · Cabelo: <b>{effectiveVisual.appearance.hairStyle}</b>
                      {effectiveVisual.appearance.specialTraits.length ? ` · ${effectiveVisual.appearance.specialTraits.join(', ')}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-col items-center justify-center border border-[#542c17]/70 bg-[#0d0605]/85 p-2.5">
                    <span className="mb-1.5 text-[10px] uppercase tracking-wider text-[#b09884]">Standee no Mapa</span>
                    <div className={`flex h-36 w-28 items-center justify-center overflow-hidden border-2 border-accent-400/50 bg-[#140c09] ${effectiveVisual.mode === 'uploaded' && effectiveVisual.framing.shape === 'medallion' ? 'h-28 w-28 rounded-full' : 'rounded-lg'}`}>
                      {hudPortraitUrl ? (
                        <img
                          src={hudPortraitUrl}
                          alt="Prévia do token"
                          className="h-full w-full object-cover"
                          style={
                            effectiveVisual.mode === 'uploaded'
                              ? { transform: `translate(${effectiveVisual.framing.offsetX * 35}%, ${effectiveVisual.framing.offsetY * 30}%) scale(${effectiveVisual.framing.zoom})` }
                              : undefined
                          }
                        />
                      ) : (
                        <UserRound size={32} className="text-[#8c705b]" />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </section>

        {/* Painel lateral da Crônica */}
        <section className="flex h-[560px] flex-col overflow-hidden border-t border-[#5e321a]/70 bg-[#0e0605]/95 lg:h-full lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-[#542c17]/70 px-4 py-2.5">
            <div>
              <h2 className="font-serif text-base font-bold tracking-wider text-[#fbf0df]">CRÔNICA</h2>
              <p className="text-[11px] text-[#a3856d]">{campaign.messages.length} registros · {campaign.memories.length} memórias · {(campaign.knowledge || []).filter((k) => !k.revealed).length} segredos ativos{summarizing ? ' · resumindo...' : ''}</p>
            </div>
          </div>

          {(persistenceError || cloudError || storageWarning) && (
            <div className="space-y-2 border-b border-[#542c17]/70 p-3">
              {persistenceError && (
                <details className="border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-100">
                  <summary className="cursor-pointer font-semibold">Erro ao salvar ou carregar dados</summary>
                  <p className="mt-1.5 break-words text-red-200">{persistenceError}</p>
                </details>
              )}
              {cloudError && (
                <details className="border border-amber-900/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-100">
                  <summary className="cursor-pointer font-semibold">Diagnóstico da nuvem</summary>
                  <p className="mt-1.5 break-words text-amber-200">{cloudError}</p>
                </details>
              )}
              {storageWarning && (
                <p className="border border-amber-900/50 bg-amber-950/25 px-3 py-2 text-xs text-amber-200">
                  Armazenamento do navegador cheio; exporte seus mapas.
                </p>
              )}
            </div>
          )}

          <div ref={scrollRef} className="flex-1 space-y-3.5 overflow-y-auto p-4">
            {campaign.messages.map((message) => {
              const isOoc = message.channel === 'ooc';
              const warnings = message.metadata?.autonomyWarnings || [];
              return (
                <article key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[90%]' : message.role === 'system' ? 'mx-auto max-w-[95%]' : 'mr-auto max-w-[94%]'}>
                  {message.role !== 'system' && (
                    <p className={`mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] ${message.role === 'user' ? 'justify-end text-[#b09884]' : 'text-accent-300'}`}>
                      {isOoc && <span className="rounded border border-sky-700/70 bg-sky-950/60 px-1.5 py-0.2 text-[9px] text-sky-300">FORA DO JOGO (OOC)</span>}
                      <span>{message.role === 'user' ? campaign.character.name : isOoc ? 'Mestre (OOC)' : 'Narrador'}</span>
                    </p>
                  )}
                  <div className={`space-y-2.5 px-4 py-3 text-sm leading-7 ${
                    isOoc
                      ? 'border border-sky-800/60 bg-sky-950/25 text-sky-100'
                      : message.role === 'user'
                        ? 'border border-accent-400/40 bg-accent-500/15 text-[#f7ebd9]'
                        : message.role === 'system'
                          ? 'border border-amber-900/45 bg-amber-950/20 text-center text-xs leading-6 text-amber-200/90'
                          : 'border-l-2 border-[#7a4425] bg-[#140907]/85 text-[#eadbc7]'
                  }`}>
                    {message.content
                      .replace(/\\n/g, '\n')
                      .split('\n')
                      .flatMap((line) => {
                        const t = line.trim();
                        if (t.length <= 260) return [line];
                        return t.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"«])/);
                      })
                      .map((line, index) => {
                      const trimmed = line.trim();
                      if (!trimmed) return <div key={index} className="h-2" />;
                      const isHeading = /^#{1,3}\s+/.test(trimmed);
                      const isBullet = /^[-*•]\s+/.test(trimmed);
                      const cleanLine = trimmed.replace(/^#{1,3}\s+/, '').replace(/^[-*•]\s+/, '');
                      const parts = cleanLine.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => {
                        if (part.startsWith('**') && part.endsWith('**')) {
                          return <strong key={i} className="font-semibold text-amber-100">{part.slice(2, -2)}</strong>;
                        }
                        if (part.startsWith('*') && part.endsWith('*')) {
                          return <em key={i} className="italic text-[#f0dcc2]">{part.slice(1, -1)}</em>;
                        }
                        if (part.startsWith('`') && part.endsWith('`')) {
                          return <code key={i} className="rounded bg-black/40 px-1 py-0.5 text-xs text-amber-200">{part.slice(1, -1)}</code>;
                        }
                        return part;
                      });
                      if (isHeading) {
                        return <div key={index} className="mt-1.5 font-semibold tracking-wide text-amber-200">{parts}</div>;
                      }
                      if (isBullet) {
                        return <div key={index} className="flex gap-1.5 pl-1"><span className="text-amber-400">•</span><span>{parts}</span></div>;
                      }
                      return <div key={index} className="whitespace-pre-line">{parts}</div>;
                    })}
                    {warnings.length > 0 && (
                      <p className="mt-2 border-t border-amber-800/40 pt-1.5 text-[10px] text-amber-300/90" title={warnings.map((w) => w.reason).join(' | ')}>
                        ⚠️ Alerta de autonomia: a narrativa pode ter presumido postura/decisão não declarada ({warnings[0].pattern}). Você decide suas ações!
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
            {busy && <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#b09884]"><Loader2 size={14} className="animate-spin text-accent-300" /> Tecendo o próximo turno...</div>}
          </div>

          <footer className="border-t border-[#542c17]/70 p-3">
            {(() => {
              const queue = campaign.pendingRolls?.length
                ? campaign.pendingRolls
                : campaign.pendingRoll
                  ? [campaign.pendingRoll]
                  : [];
              if (!queue.length) return null;
              const next = queue[0];
              const modText = next.modifier ? (next.modifier > 0 ? ` +${next.modifier}` : ` ${next.modifier}`) : '';
              return (
                <div className="mb-2.5 space-y-2 border border-accent-300/50 bg-accent-500/15 p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-accent-200">
                    <span className="font-semibold">
                      {queue.length > 1 ? `Fila de rolagens (${queue.length} pendentes)` : 'Teste solicitado'}
                    </span>
                    {next.dc !== undefined && <span className="rounded bg-[#0d0605]/70 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">DT {next.dc}</span>}
                  </div>
                  <div className="max-h-24 space-y-1 overflow-y-auto text-[11px] text-[#f3eadc]">
                    {queue.map((req, idx) => (
                      <div key={req.id || idx} className="flex items-center justify-between gap-2 rounded bg-[#0d0605]/60 px-2 py-1">
                        <span className="truncate">{idx + 1}. {req.reason}</span>
                        <span className="shrink-0 font-mono text-[10px] text-accent-300">
                          {req.formula || `${req.quantity}${req.diceType}${req.modifier ? (req.modifier > 0 ? `+${req.modifier}` : req.modifier) : ''}`}
                          {req.dc !== undefined ? ` · DT ${req.dc}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void executePendingRolls([next], queue.slice(1))}
                      disabled={isWorking}
                      className="glass-btn-primary flex-1 text-xs disabled:opacity-50"
                    >
                      <Dice6 size={13} /> Rolar próximo ({next.quantity}{next.diceType}{modText})
                    </button>
                    {queue.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void executePendingRolls(queue, [])}
                        disabled={isWorking}
                        className="glass-btn px-2.5 text-xs disabled:opacity-50"
                      >
                        Rolar todos ({queue.length})
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="mb-1.5 flex items-center gap-1 text-[10px]">
              {([
                ['auto', 'Auto'],
                ['ic', 'Em Jogo (IC)'],
                ['ooc', 'Fora (OOC)'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setInputMode(mode)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    inputMode === mode
                      ? mode === 'ooc'
                        ? 'bg-sky-600/35 text-sky-200 ring-1 ring-sky-400/50'
                        : 'bg-accent-500/30 text-accent-200 ring-1 ring-accent-400/50'
                      : 'bg-[#1a0d08] text-[#a3856d] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="ml-auto text-[10px] text-[#785c48]">Use ((...)) ou /ooc</span>
            </div>

            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                rows={2}
                placeholder={inputMode === 'ooc' ? 'Tire dúvidas sobre regras, DT/CD ou ficha (não avança a cena)...' : 'O que seu personagem faz?'}
                className="input-field flex-1 resize-none px-3 py-2 text-sm"
                aria-label={inputMode === 'ooc' ? 'Pergunta fora do jogo' : 'Ação do personagem'}
              />
              <button onClick={sendMessage} disabled={isWorking || !input.trim()} className="glass-btn-primary self-end px-4 disabled:opacity-50" aria-label="Enviar mensagem">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Play size={17} />}
              </button>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
