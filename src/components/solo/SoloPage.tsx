import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Brain,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Dice6,
  ExternalLink,
  Heart,
  ImagePlus,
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
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';
import { rollDice, rollExpression, type RollResult } from '@/lib/dice';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { buildProceduralFallback, extendMapFromDoor, generateMapScene } from '@/lib/map-generation';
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
  createSoloCampaign,
  createSoloMessage,
  getChapterToSummarize,
  parseMasterTurn,
  SOLO_CHAPTER_PROMPT,
  SOLO_MASTER_PROMPT,
} from '@/lib/solo-engine';
import { detectExplicitLocationChange } from '@/lib/architectural-blueprints';
import { BATTLEMAP_PRESETS, buildPresetBattlemapDataUrl, type BattlemapPresetId } from '@/lib/battlemap-presets';
import { soloCampaignStore } from '@/lib/solo-storage';
import {
  buildSkillsMap,
  findClassDef,
  RPG_CLASSES,
  RPG_SETTINGS,
  RPG_SKILLS,
  SKILL_TRAINING_STEPS,
  type AttributeKey,
  type RpgSettingId,
} from '@/lib/rpg-system';
import type { SoloCampaign, SoloCharacter, SoloDiceType, SoloMap, SoloRollRequest } from '@/lib/solo-engine';
import type { Character, SceneObject } from '@/types';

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

const DEFAULT_ROLL: SoloRollRequest = {
  diceType: 'd20',
  quantity: 1,
  modifier: 0,
  reason: 'Teste livre do jogador',
};

const FREE_DICE_TYPES: SoloDiceType[] = [
  'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 'd12', 'd14', 'd16', 'd20', 'd24', 'd30', 'd50', 'd100', 'fate',
];

export default function SoloPage() {
  const [searchParams] = useSearchParams();
  const requestedCampaignId = searchParams.get('campaign') || undefined;
  const { user, signOut } = useSupabaseAuth();
  const userId = user?.id;
  const [campaign, setCampaign] = useState<SoloCampaign>(() => soloCampaignStore.load());
  const campaignRef = useRef(campaign);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [generatingMap, setGeneratingMap] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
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
  const [freeRoll, setFreeRoll] = useState<SoloRollRequest>({ ...DEFAULT_ROLL });
  const [formula, setFormula] = useState('2d6 + 1d4 + 3');
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceResult, setDiceResult] = useState<RollResult | null>(null);
  const [trayOpen, setTrayOpen] = useState(true);
  const [rollSeed, setRollSeed] = useState(1);
  const [lastQuickFormula, setLastQuickFormula] = useState<string>('1d20');
  const [activeDice, setActiveDice] = useState({ diceType: 'd20', quantity: 1 });
  const [showBattlemapMenu, setShowBattlemapMenu] = useState(false);
  const [battlemapUrlInput, setBattlemapUrlInput] = useState('');
  const battlemapInputRef = useRef<HTMLInputElement>(null);
  const mapVariationRef = useRef(0);
  const [playerRotation, setPlayerRotation] = useState(0);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [sheetTab, setSheetTab] = useState<'stats' | 'skills' | 'gear'>('stats');
  const [showSheet, setShowSheet] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [showEngineMenu, setShowEngineMenu] = useState(false);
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

  useEffect(() => {
    campaignRef.current = campaign;
    if (!soloCampaignStore.save(campaign)) setStorageWarning(true);
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [campaign]);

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

  const generateMap = useCallback(async (description: string, name: string, variation = 0) => {
    setGeneratingMap(true);
    try {
      let scene: ReturnType<typeof buildProceduralFallback>;
      try {
        scene = await generateMapScene(description, variation);
      } catch {
        scene = buildProceduralFallback(description, variation);
      }
      const map: SoloMap = {
        id: createLocalId(),
        name: name.trim() || 'Cena da campanha',
        description: description.trim(),
        objects: scene.objects,
        environment: scene.environment,
        updatedAt: new Date().toISOString(),
      };
      commit((current) => ({
        ...current,
        map,
        playerPosition: { x: 0, y: 0, z: 3 },
        messages: [
          ...current.messages,
          createSoloMessage('system', `🗺️ Mapa criado: ${map.name} (${scene.objects.length} peças organizadas).`),
        ],
      }));
      void persistGeneratedMap(map);
      return map;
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
  }, [commit, persistGeneratedMap]);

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

  const runMasterTurn = useCallback(async (action: string, base: SoloCampaign) => {
    setBusy(true);
    try {
      const semanticMessages = await findSemanticMessages(base, action);
      const response = await aiClient.narrate(
        buildMasterPrompt(base, action, semanticMessages),
        undefined,
        SOLO_MASTER_PROMPT,
        true,
        'master'
      );
      const turn = parseMasterTurn(response);
      const masterMessage = createSoloMessage('master', turn.narrative);

      commit((current) => {
        const removed = new Set(turn.character.inventoryRemove.map((item) => item.toLocaleLowerCase()));
        const inventory = current.character.inventory.filter((item) => !removed.has(item.toLocaleLowerCase()));
        turn.character.inventoryAdd.forEach((item) => {
          if (!inventory.some((existing) => existing.toLocaleLowerCase() === item.toLocaleLowerCase())) inventory.push(item);
        });
        const health = Math.min(
          current.character.maxHealth,
          Math.max(0, Math.round(turn.character.health ?? current.character.health))
        );
        const memories = [...current.memories];
        turn.memories.forEach((memory) => {
          const existingIndex = memories.findIndex((item) => item.kind === memory.kind && item.key === memory.key);
          const next = { ...memory, id: existingIndex >= 0 ? memories[existingIndex].id : createLocalId(), updatedAt: new Date().toISOString() };
          if (existingIndex >= 0) memories[existingIndex] = { ...next, pinned: next.pinned || memories[existingIndex].pinned };
          else memories.push(next);
        });

        return {
          ...current,
          summary: turn.summary || current.summary,
          memories,
          character: { ...current.character, health, inventory },
          pendingRoll: turn.roll,
          playerPosition: turn.playerPosition || current.playerPosition,
          messages: [...current.messages, masterMessage],
        };
      });
      if (userId) void indexCampaignMessage(campaignRef.current, masterMessage, userId);

      const explicitLoc = detectExplicitLocationChange(action, base.map?.description);
      const shouldBuildMap = turn.map.action === 'create' || Boolean(explicitLoc?.changed) || !campaignRef.current.map;

      if (shouldBuildMap) {
        const mapDescription = [
          action.trim() ? `Local declarado pelo jogador: ${action.trim().slice(0, 800)}` : '',
          turn.map.description,
          turn.narrative.slice(0, 600),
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
            `A narrativa não pôde ser concluída: ${errorMessage(error)}. Sua ação e a campanha estão salvas; você pode tentar continuar.`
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
    const action = input.trim();
    if (!action || isWorking) return;
    const adaptedBase = adaptCampaignToAction(campaignRef.current, action);
    const userMessage = createSoloMessage('user', action);
    commit((current) => {
      const adapted = adaptCampaignToAction(current, action);
      return {
        ...adapted,
        messages: [...adapted.messages, userMessage],
      };
    });
    setInput('');
    if (userId) void indexCampaignMessage(campaignRef.current, userMessage, userId);
    await runMasterTurn(action, adaptedBase);
  }, [input, isWorking, commit, runMasterTurn, userId]);

  const rollWith = useCallback(async (request: SoloRollRequest, triggerAi = false) => {
    if (isWorking) return;
    const result = rollDice(request.diceType, {
      quantity: request.quantity,
      modifier: request.modifier,
    });
    setTrayOpen(true);
    setActiveDice({ diceType: request.diceType, quantity: request.quantity });
    setLastQuickFormula(`${request.quantity}${request.diceType}${request.modifier ? (request.modifier > 0 ? `+${request.modifier}` : request.modifier) : ''}`);
    setDiceResult(result);
    setRollSeed((current) => current + 1);
    setDiceRolling(true);
    await new Promise((resolve) => window.setTimeout(resolve, 1250));
    setDiceRolling(false);

    const action = `Rolagem para “${request.reason}”: ${result.formula}; dados [${result.rolls.join(', ')}]; total ${result.total}.`;
    const base = { ...campaignRef.current, pendingRoll: triggerAi ? null : campaignRef.current.pendingRoll };
    const rollMessage = createSoloMessage(triggerAi ? 'user' : 'system', `🎲 ${action}`);
    commit((current) => ({
      ...current,
      pendingRoll: triggerAi ? null : current.pendingRoll,
      rolls: [
        ...current.rolls,
        {
          id: createLocalId(),
          request,
          formula: result.formula,
          rolls: result.rolls,
          total: result.total,
          createdAt: new Date().toISOString(),
        },
      ],
      messages: [...current.messages, rollMessage],
    }));
    if (userId && triggerAi) void indexCampaignMessage(campaignRef.current, rollMessage, userId);
    if (triggerAi) {
      await runMasterTurn(`${action} Continue a narrativa aplicando esse resultado.`, base);
    }
  }, [isWorking, commit, runMasterTurn, userId]);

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
    setShowBattlemapMenu(false);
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
    setShowBattlemapMenu(false);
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

  const movePlayer = useCallback((x: number, z: number) => {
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
                x: Math.min(30, Math.max(-30, item.position.x + x)),
                y: item.position.y,
                z: Math.min(30, Math.max(-30, item.position.z + z)),
              },
              rotationY: (x !== 0 || z !== 0) ? Math.atan2(x, z) : item.rotationY,
            } : item),
          },
        };
      });
      return;
    }

    if (x !== 0 || z !== 0) setPlayerRotation(Math.atan2(x, z));
    commit((current) => ({
      ...current,
      playerPosition: {
        x: Math.min(50, Math.max(-50, current.playerPosition.x + x)),
        y: current.playerPosition.y,
        z: Math.min(50, Math.max(-50, current.playerPosition.z + z)),
      },
    }));
  }, [commit, selectedNpcId]);

  const movePlayerTo = useCallback((target: { x: number; z: number }) => {
    const clampedX = Math.min(30, Math.max(-30, Number(target.x.toFixed(2))));
    const clampedZ = Math.min(30, Math.max(-30, Number(target.z.toFixed(2))));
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
            objects: current.map.objects.map((item) => {
              if (item.id !== activeNpcId) return item;
              const dx = clampedX - item.position.x;
              const dz = clampedZ - item.position.z;
              return {
                ...item,
                position: { x: clampedX, y: item.position.y, z: clampedZ },
                rotationY: (Math.abs(dx) > 0.05 || Math.abs(dz) > 0.05) ? Math.atan2(dx, dz) : item.rotationY,
              };
            }),
          },
        };
      });
      return;
    }

    const currentPos = campaignRef.current.playerPosition;
    const dx = clampedX - currentPos.x;
    const dz = clampedZ - currentPos.z;
    if (Math.abs(dx) > 0.05 || Math.abs(dz) > 0.05) {
      setPlayerRotation(Math.atan2(dx, dz));
    }
    commit((current) => ({
      ...current,
      playerPosition: {
        x: clampedX,
        y: current.playerPosition.y,
        z: clampedZ,
      },
    }));
  }, [commit, selectedNpcId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) return;
      if (event.key === 'ArrowUp') { event.preventDefault(); movePlayer(0, -1); }
      if (event.key === 'ArrowDown') { event.preventDefault(); movePlayer(0, 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); movePlayer(-1, 0); }
      if (event.key === 'ArrowRight') { event.preventDefault(); movePlayer(1, 0); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [movePlayer]);

  const exploreDoor = useCallback(async (door: SceneObject) => {
    const current = campaignRef.current;
    if (!current.map || isWorking) return;
    setGeneratingMap(true);
    try {
      const latestMaster = [...current.messages].reverse().find((item) => item.role === 'master');
      const context = [current.map.description, latestMaster?.content, current.summary].filter(Boolean).join('\n\n');
      const extended = await extendMapFromDoor(current.map.objects, door, current.playerPosition, context);
      const updatedMap: SoloMap = {
        ...current.map,
        objects: extended.objects,
        updatedAt: new Date().toISOString(),
      };
      setPlayerRotation(Math.atan2(
        extended.nextPlayerPosition.x - current.playerPosition.x,
        extended.nextPlayerPosition.z - current.playerPosition.z,
      ));
      commit((latest) => ({
        ...latest,
        map: updatedMap,
        playerPosition: extended.nextPlayerPosition,
        messages: [
          ...latest.messages,
          createSoloMessage('system', `🚪 Você abriu a porta e o mapa se estendeu para uma nova área (${extended.objects.length} objetos).`),
        ],
      }));
      void persistGeneratedMap(updatedMap);
      const base = campaignRef.current;
      const action = 'Abro a porta e avanço para explorar o próximo cômodo.';
      const userMessage = createSoloMessage('user', action);
      commit((latest) => ({ ...latest, messages: [...latest.messages, userMessage] }));
      await runMasterTurn(action, base);
    } finally {
      setGeneratingMap(false);
    }
  }, [commit, isWorking, persistGeneratedMap, runMasterTurn]);

  const playerCharacter = useMemo<Character>(() => ({
    id: `solo-${campaign.id}`,
    owner_id: 'solo',
    name: campaign.character.name,
    description: campaign.character.archetype,
    position: campaign.playerPosition,
    rotation: { x: 0, y: playerRotation, z: 0 },
    attributes: { ...campaign.character.attributes },
    inventory: [...campaign.character.inventory],
    health: campaign.character.health,
    max_health: campaign.character.maxHealth,
    is_npc: false,
    is_visible: true,
    created_at: campaign.createdAt,
    updated_at: campaign.updatedAt,
  }), [campaign, playerRotation]);

  const applyClassKit = (className: string) => {
    const cls = findClassDef(className);
    updateCharacter({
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
    });
  };

  const adjustAttribute = (key: AttributeKey, delta: number) => {
    const currentVal = campaign.character.attributes[key] ?? 0;
    const nextVal = Math.min(10, Math.max(0, currentVal + delta));
    updateCharacter({
      attributes: { ...campaign.character.attributes, [key]: nextVal },
    });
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

  const energy = campaign.character.energy ?? 10;
  const maxEnergy = campaign.character.maxEnergy ?? 10;
  const sanity = campaign.character.sanity ?? 12;
  const maxSanity = campaign.character.maxSanity ?? 12;
  const armorClass = campaign.character.armorClass ?? 12;
  const level = campaign.character.level ?? 1;
  const rpgSetting = campaign.character.rpgSetting ?? 'dark_fantasy';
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
          <button
            type="button"
            onClick={() => setShowSheet((prev) => !prev)}
            className={showSheet ? 'glass-btn-primary px-3 py-1.5 text-xs' : 'glass-btn px-3 py-1.5 text-xs'}
          >
            <UserRound size={14} /> Ficha
          </button>
          <button
            type="button"
            onClick={() => setShowEngineMenu((prev) => !prev)}
            className="glass-btn px-2.5 py-1.5 text-xs"
            aria-label="Configurar motor narrativo"
            title={cloudError || (lastRoute?.failedAttempts?.length ? `Fallback: ${lastRoute.failedAttempts.join(' · ')}` : 'Motor narrativo')}
          >
            <Settings size={14} />
            <span className="hidden sm:inline">
              {aiProgress && aiProgress.progress < 1
                ? `${Math.round(aiProgress.progress * 100)}%`
                : lastRoute?.connection === 'cloud' ? lastRoute.provider : 'Motor'}
            </span>
          </button>
          <button onClick={startNewCampaign} disabled={isWorking} className="glass-btn px-2.5 py-1.5 text-xs disabled:opacity-50"><RotateCw size={14} /> Nova</button>
          <button onClick={() => void signOut()} className="glass-btn px-2.5 py-1.5 text-xs">Sair</button>

          {showEngineMenu && (
            <div className="glass-panel absolute right-0 top-10 z-50 w-72 space-y-3 p-4">
              <div className="flex items-center justify-between">
                <span className="font-serif text-xs font-semibold uppercase tracking-wider text-accent-200">Configuração</span>
                <button type="button" onClick={() => setShowEngineMenu(false)} className="text-[#a3856d] hover:text-white"><X size={14} /></button>
              </div>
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
      </header>

      <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:overflow-hidden">
        {/* Tabuleiro 3D em tela cheia */}
        <section className="relative min-h-[540px] flex-1 overflow-hidden bg-[#090605] lg:h-full">
          {campaign.map ? (
            <GameScene
              key={campaign.map.id}
              characters={[playerCharacter]}
              objects={campaign.map.objects}
              environment={campaign.map.environment}
              quality="medium"
              selectedNpcId={selectedNpcId}
              onFloorClick={movePlayerTo}
              onDoorClick={(door) => void exploreDoor(door)}
              onNpcClick={(npc) => setSelectedNpcId((prev) => prev === npc.id ? null : npc.id)}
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
              <h2 className="font-serif text-base font-bold text-[#fbf0df]">{campaign.map?.name || 'Cena ainda não criada'}</h2>
              {isSupabaseConfigured && cloudStatus !== 'idle' && (
                <p className={`mt-0.5 flex items-center gap-1 text-[10px] ${cloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`}>
                  <Cloud size={11} /> {cloudStatus === 'saving' ? 'Salvando mapa...' : cloudStatus === 'saved' ? 'Mapa salvo na nuvem' : 'Salvo localmente; nuvem indisponível'}
                </p>
              )}
            </div>
            <div className="pointer-events-auto relative flex flex-wrap items-center justify-end gap-2">
              <input
                ref={battlemapInputRef}
                type="file"
                accept="image/*"
                onChange={handleBattlemapUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setShowBattlemapMenu((prev) => !prev)}
                disabled={isWorking}
                className={
                  showBattlemapMenu || campaign.map?.environment?.battlemapUrl
                    ? 'glass-btn-primary px-2.5 py-1.5 text-xs disabled:opacity-50'
                    : 'glass-btn px-2.5 py-1.5 text-xs disabled:opacity-50'
                }
                title="Abrir painel de Mapa 2D Ilustrado (enviar imagem, colar URL ou escolher planta tática pronta)"
              >
                <ImagePlus size={14} />
                <span>Mapa 2D</span>
              </button>
              {campaign.map?.environment?.battlemapUrl && (
                <button
                  type="button"
                  onClick={clearBattlemapOverlay}
                  className="glass-btn px-2 py-1.5 text-[11px] text-amber-300"
                  title="Voltar para a arquitetura 3D"
                >
                  Voltar 3D
                </button>
              )}
              <button onClick={generateCurrentScene} disabled={isWorking} className="glass-btn-primary text-xs disabled:opacity-50">
                {generatingMap ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {generatingMap ? 'Forjando...' : campaign.map ? 'Recriar cena' : 'Gerar mapa'}
              </button>
              {campaign.map && (
                <Link to={`/editor/${campaign.map.id}`} className="glass-btn px-2.5 text-xs" title="Abrir este mapa no editor">
                  <ExternalLink size={14} />
                </Link>
              )}

              {showBattlemapMenu && (
                <div className="glass-panel absolute right-0 top-11 z-40 w-80 space-y-3 p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#542c17]/70 pb-2">
                    <span className="font-serif text-xs font-bold uppercase tracking-wider text-accent-200">
                      Mapa 2D no Tabuleiro 3D
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBattlemapMenu(false)}
                      className="text-[#a3856d] hover:text-white"
                      aria-label="Fechar painel de Mapa 2D"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#b09884]">
                      Mapas Táticos Prontos (1 clique)
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BATTLEMAP_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPresetBattlemap(preset.id, preset.label)}
                          className="glass-btn flex flex-col items-start px-2.5 py-2 text-left hover:border-accent-400/70"
                        >
                          <span className="text-[11px] font-bold text-[#fbf0df]">{preset.label}</span>
                          <span className="mt-0.5 text-[9px] leading-tight text-[#b09884]">{preset.subtitle}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#542c17]/50 pt-2.5">
                    <button
                      type="button"
                      onClick={() => battlemapInputRef.current?.click()}
                      className="glass-btn-primary w-full justify-center py-2 text-xs"
                    >
                      <ImagePlus size={14} /> Enviar imagem do PC / Celular
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] uppercase tracking-wider text-[#b09884]">
                      Ou colar link direto (PNG / JPG / WebP)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        value={battlemapUrlInput}
                        onChange={(e) => setBattlemapUrlInput(e.target.value)}
                        placeholder="https://.../mapa.jpg"
                        className="input-field flex-1 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!battlemapUrlInput.trim()}
                        onClick={() => {
                          applyBattlemapUrl(battlemapUrlInput, 'Mapa Externo');
                          setBattlemapUrlInput('');
                        }}
                        className="glass-btn px-2.5 py-1.5 text-xs disabled:opacity-50"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>

                  {campaign.map?.environment?.battlemapUrl && (
                    <div className="flex items-center justify-between border-t border-[#542c17]/50 pt-2 text-[11px]">
                      <span className="text-[#b09884]">Escala:</span>
                      <div className="flex gap-1">
                        {[22, 30, 42].map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setBattlemapScale(sz)}
                            className={
                              (campaign.map?.environment?.battlemapSize ?? 30) === sz
                                ? 'glass-btn-primary px-2 py-0.5 text-[10px]'
                                : 'glass-btn px-2 py-0.5 text-[10px]'
                            }
                          >
                            {sz}m
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={clearBattlemapOverlay}
                          className="glass-btn px-2 py-0.5 text-[10px] text-amber-300"
                        >
                          Voltar 3D
                        </button>
                      </div>
                    </div>
                  )}
                </div>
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

          {/* HUD compacto do personagem no canto inferior esquerdo */}
          <div className="pointer-events-auto absolute bottom-3 left-3 z-20 w-[min(324px,calc(100%-7.5rem))]">
            {selectedNpcId && campaign.map?.objects.find((item) => item.id === selectedNpcId) && (
              <div className="glass-panel mb-1.5 flex items-center justify-between px-2.5 py-1 text-[11px] text-accent-200">
                <span>Movendo NPC: <b>{campaign.map.objects.find((item) => item.id === selectedNpcId)?.assetName || 'NPC'}</b></span>
                <button type="button" onClick={() => setSelectedNpcId(null)} className="text-[#b09884] hover:text-white">Voltar ao meu</button>
              </div>
            )}
            <div className="glass-panel p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-serif text-sm font-bold text-[#fbf0df]">{campaign.character.name}</span>
                    <span className="text-[10px] uppercase tracking-wider text-accent-300">· {campaign.character.archetype}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#b09884]">
                    <span>Nv. {level}</span>
                    <span className="flex items-center gap-0.5"><Shield size={10} className="text-accent-300" /> CA {armorClass}</span>
                    <span>FOR {campaign.character.attributes.forca} · AGI {campaign.character.attributes.agilidade} · INT {campaign.character.attributes.intelecto}</span>
                  </div>
                </div>
                <button type="button" onClick={() => setShowSheet((prev) => !prev)} className="glass-btn shrink-0 px-2.5 py-1 text-[11px]">
                  {showSheet ? 'Fechar' : 'Ficha'}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="flex items-center gap-1">
                  <Heart size={10} className="shrink-0 text-red-400" />
                  <div className="h-1.5 flex-1 overflow-hidden bg-red-950"><div className="h-full bg-red-500" style={{ width: `${(campaign.character.health / Math.max(1, campaign.character.maxHealth)) * 100}%` }} /></div>
                  <span>{campaign.character.health}/{campaign.character.maxHealth}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Zap size={10} className="shrink-0 text-amber-400" />
                  <div className="h-1.5 flex-1 overflow-hidden bg-amber-950"><div className="h-full bg-amber-400" style={{ width: `${(energy / Math.max(1, maxEnergy)) * 100}%` }} /></div>
                  <span>{energy}/{maxEnergy}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Brain size={10} className="shrink-0 text-sky-400" />
                  <div className="h-1.5 flex-1 overflow-hidden bg-sky-950"><div className="h-full bg-sky-400" style={{ width: `${(sanity / Math.max(1, maxSanity)) * 100}%` }} /></div>
                  <span>{sanity}/{maxSanity}</span>
                </div>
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
            <div className="glass-panel p-1.5">
              <div className="grid grid-cols-3 gap-0.5">
                <span />
                <button onClick={() => movePlayer(0, -1)} className="glass-btn p-1.5" aria-label="Mover para frente"><ChevronUp size={14} /></button>
                <span />
                <button onClick={() => movePlayer(-1, 0)} className="glass-btn p-1.5" aria-label="Mover para esquerda"><ChevronLeft size={14} /></button>
                <button onClick={() => movePlayer(0, 1)} className="glass-btn p-1.5" aria-label="Mover para trás"><ChevronDown size={14} /></button>
                <button onClick={() => movePlayer(1, 0)} className="glass-btn p-1.5" aria-label="Mover para direita"><ChevronRight size={14} /></button>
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
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setSheetTab('stats')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'stats' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Atributos</button>
                  <button type="button" onClick={() => setSheetTab('skills')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'skills' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Perícias</button>
                  <button type="button" onClick={() => setSheetTab('gear')} className={`px-2.5 py-1 text-xs font-medium ${sheetTab === 'gear' ? 'border border-accent-300/60 bg-accent-500/20 text-accent-200' : 'text-[#b09884] hover:text-white'}`}>Inventário ({campaign.character.inventory.length})</button>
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

                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                      <Heart size={12} className="shrink-0 text-red-400" />
                      <button onClick={() => updateCharacter({ health: Math.max(0, campaign.character.health - 1) })} className="glass-btn p-1" aria-label="Diminuir vida"><Minus size={11} /></button>
                      <div className="h-2 flex-1 overflow-hidden bg-red-950"><div className="h-full bg-red-500" style={{ width: `${(campaign.character.health / Math.max(1, campaign.character.maxHealth)) * 100}%` }} /></div>
                      <button onClick={() => updateCharacter({ health: Math.min(campaign.character.maxHealth, campaign.character.health + 1) })} className="glass-btn p-1" aria-label="Aumentar vida"><Plus size={11} /></button>
                      <span className="w-12 text-right text-[11px]">{campaign.character.health}/{campaign.character.maxHealth} PV</span>
                    </div>
                    <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                      <Zap size={12} className="shrink-0 text-amber-400" />
                      <button onClick={() => updateCharacter({ energy: Math.max(0, energy - 1) })} className="glass-btn p-1" aria-label="Diminuir energia"><Minus size={11} /></button>
                      <div className="h-2 flex-1 overflow-hidden bg-amber-950"><div className="h-full bg-amber-400" style={{ width: `${(energy / Math.max(1, maxEnergy)) * 100}%` }} /></div>
                      <button onClick={() => updateCharacter({ energy: Math.min(maxEnergy, energy + 1) })} className="glass-btn p-1" aria-label="Aumentar energia"><Plus size={11} /></button>
                      <span className="w-12 text-right text-[11px]">{energy}/{maxEnergy} PE</span>
                    </div>
                    <div className="flex items-center gap-1.5 border border-[#4d2916]/70 bg-[#0d0605]/80 px-2.5 py-1.5">
                      <Brain size={12} className="shrink-0 text-sky-400" />
                      <button onClick={() => updateCharacter({ sanity: Math.max(0, sanity - 1) })} className="glass-btn p-1" aria-label="Diminuir sanidade"><Minus size={11} /></button>
                      <div className="h-2 flex-1 overflow-hidden bg-sky-950"><div className="h-full bg-sky-400" style={{ width: `${(sanity / Math.max(1, maxSanity)) * 100}%` }} /></div>
                      <button onClick={() => updateCharacter({ sanity: Math.min(maxSanity, sanity + 1) })} className="glass-btn p-1" aria-label="Aumentar sanidade"><Plus size={11} /></button>
                      <span className="w-12 text-right text-[11px]">{sanity}/{maxSanity} SAN</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {([
                      ['forca', 'FOR'],
                      ['agilidade', 'AGI'],
                      ['intelecto', 'INT'],
                      ['presenca', 'PRE'],
                      ['vigor', 'VIG'],
                    ] as [AttributeKey, string][]).map(([key, label]) => (
                      <div key={key} className="border border-[#542c17]/70 bg-[#0d0605]/80 p-2 text-center">
                        <span className="block text-[10px] font-bold tracking-wider text-[#b09884]">{label}</span>
                        <div className="mt-1 flex items-center justify-center gap-1.5">
                          <button type="button" onClick={() => adjustAttribute(key, -1)} className="text-[#8c6b53] hover:text-white" aria-label={`Diminuir ${label}`}><Minus size={11} /></button>
                          <b className="text-base text-accent-200">{campaign.character.attributes[key]}</b>
                          <button type="button" onClick={() => adjustAttribute(key, 1)} className="text-[#8c6b53] hover:text-white" aria-label={`Aumentar ${label}`}><Plus size={11} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sheetTab === 'skills' && (
                <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
                  {RPG_SKILLS.map((skill) => {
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
            </section>
          )}
        </section>

        {/* Painel lateral da Crônica */}
        <section className="flex h-[560px] flex-col overflow-hidden border-t border-[#5e321a]/70 bg-[#0e0605]/95 lg:h-full lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-[#542c17]/70 px-4 py-2.5">
            <div>
              <h2 className="font-serif text-base font-bold tracking-wider text-[#fbf0df]">CRÔNICA</h2>
              <p className="text-[11px] text-[#a3856d]">{campaign.messages.length} registros · {campaign.memories.length} memórias{summarizing ? ' · resumindo...' : ''}</p>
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
            {campaign.messages.map((message) => (
              <article key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[90%]' : message.role === 'system' ? 'mx-auto max-w-[95%]' : 'mr-auto max-w-[94%]'}>
                {message.role !== 'system' && (
                  <p className={`mb-1 text-[10px] font-bold uppercase tracking-[0.16em] ${message.role === 'user' ? 'text-right text-[#b09884]' : 'text-accent-300'}`}>
                    {message.role === 'user' ? campaign.character.name : 'Narrador'}
                  </p>
                )}
                <div className={`px-3.5 py-2.5 text-sm leading-6 ${
                  message.role === 'user'
                    ? 'border border-accent-400/40 bg-accent-500/15 text-[#f7ebd9]'
                    : message.role === 'system'
                      ? 'border border-amber-900/45 bg-amber-950/20 text-center text-xs leading-5 text-amber-200/90'
                      : 'border-l-2 border-[#7a4425] bg-[#140907]/85 text-[#eadbc7]'
                }`}>
                  {message.content.split('\n').map((line, index) => <div key={index} className="whitespace-pre-line">{line || '\u00a0'}</div>)}
                </div>
              </article>
            ))}
            {busy && <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#b09884]"><Loader2 size={14} className="animate-spin text-accent-300" /> Tecendo o próximo turno...</div>}
          </div>

          <footer className="border-t border-[#542c17]/70 p-3">
            {campaign.pendingRoll && (
              <div className="mb-2.5 border border-accent-300/50 bg-accent-500/15 p-2.5">
                <p className="text-xs text-accent-200">Teste solicitado: <b>{campaign.pendingRoll.reason}</b></p>
                <button onClick={() => void rollWith(campaign.pendingRoll!, true)} disabled={isWorking} className="glass-btn-primary mt-2 w-full text-xs disabled:opacity-50">
                  <Dice6 size={14} /> Rolar {campaign.pendingRoll.quantity}{campaign.pendingRoll.diceType}{campaign.pendingRoll.modifier ? ` ${campaign.pendingRoll.modifier > 0 ? '+' : ''}${campaign.pendingRoll.modifier}` : ''}
                </button>
              </div>
            )}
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
                placeholder="O que seu personagem faz?"
                className="input-field flex-1 resize-none px-3 py-2 text-sm"
                aria-label="Ação do personagem"
              />
              <button onClick={sendMessage} disabled={isWorking || !input.trim()} className="glass-btn-primary self-end px-4 disabled:opacity-50" aria-label="Enviar ação">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Play size={17} />}
              </button>
            </div>
            {!campaign.pendingRoll && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <select value={freeRoll.diceType} onChange={(event) => setFreeRoll((current) => ({ ...current, diceType: event.target.value as SoloDiceType }))} className="input-field w-20 px-1.5 py-1 text-[11px]" aria-label="Tipo de dado livre">
                    {FREE_DICE_TYPES.map((type) => <option key={type} value={type}>{type.toUpperCase()}</option>)}
                  </select>
                  <input type="number" min={1} max={24} value={freeRoll.quantity} onChange={(event) => setFreeRoll((current) => ({ ...current, quantity: Math.min(24, Math.max(1, Number(event.target.value) || 1)) }))} className="input-field w-11 px-1 py-1 text-center text-[11px]" aria-label="Quantidade de dados" title="Quantidade" />
                  <input type="number" min={-20} max={20} value={freeRoll.modifier} onChange={(event) => setFreeRoll((current) => ({ ...current, modifier: Math.min(20, Math.max(-20, Number(event.target.value) || 0)) }))} className="input-field w-11 px-1 py-1 text-center text-[11px]" aria-label="Modificador do dado" title="Modificador" />
                  <button onClick={() => void rollWith(freeRoll)} disabled={isWorking} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50"><Dice6 size={12} /> Rolar</button>
                </div>
                <div className="flex items-center gap-1">
                  <input value={formula} onChange={(event) => setFormula(event.target.value)} className="input-field w-24 px-2 py-1 font-mono text-[11px]" aria-label="Fórmula de dados" placeholder="2d6+3" />
                  <button onClick={() => void rollFormula()} disabled={isWorking || !formula.trim()} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50">Fórmula</button>
                </div>
              </div>
            )}
          </footer>
        </section>
      </main>
    </div>
  );
}
