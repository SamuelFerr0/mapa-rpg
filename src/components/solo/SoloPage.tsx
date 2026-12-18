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
  Heart,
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
  Swords,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import { GameScene } from '@/components/game/Scene3D';
import DiceTray3D from '@/components/game/DiceTray3D';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';
import { rollDice, rollExpression, type RollResult } from '@/lib/dice';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { buildProceduralFallback, generateMapScene } from '@/lib/map-generation';
import { aiClient, BROWSER_MODELS, supportsBrowserAI } from '@/lib/ai-client';
import type { AIProvider, AIRoute } from '@/lib/ai-client';
import { findSemanticMessages, indexCampaignMessage } from '@/lib/campaign-memory';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseMaps } from '@/lib/supabaseMaps';
import { supabaseSoloCampaignStore } from '@/lib/supabaseSolo';
import type { SoloCampaignListItem } from '@/lib/supabaseSolo';
import {
  buildChapterSummaryPrompt,
  buildMasterPrompt,
  createSoloCampaign,
  createSoloMessage,
  getChapterToSummarize,
  parseMasterTurn,
  SOLO_CHAPTER_PROMPT,
  SOLO_MASTER_PROMPT,
} from '@/lib/solo-engine';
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
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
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
  const [activeDice, setActiveDice] = useState({ diceType: 'd20', quantity: 1 });
  const [playerRotation, setPlayerRotation] = useState(0);
  const [sheetTab, setSheetTab] = useState<'stats' | 'skills' | 'gear'>('stats');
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
    void aiClient.testConnection().then(setAiAvailable);
  }, [provider]);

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

  const generateMap = useCallback(async (description: string, name: string) => {
    setGeneratingMap(true);
    try {
      let scene: ReturnType<typeof buildProceduralFallback>;
      let usedFallback = false;
      try {
        scene = await generateMapScene(description);
      } catch {
        // Uma falha de provedor ou de JSON nunca deixa a exploração sem cenário.
        scene = buildProceduralFallback(description);
        usedFallback = true;
      }
      setLastRoute(aiClient.getLastRoute());
      setCloudError(aiClient.getLastCloudError());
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
          createSoloMessage('system', `🗺️ Mapa criado: ${map.name} (${scene.objects.length} objetos). ${usedFallback ? 'Contingência procedural usada; a história não foi interrompida.' : 'Cenário projetado pela IA e pronto para editar.'}`),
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
    setAiAvailable(null);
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

      if (turn.map.action === 'create') {
        if (turn.map.description) {
          const mapDescription = [
            turn.map.description,
            action.trim() ? `Pedido original do jogador: ${action.trim().slice(0, 800)}` : '',
          ].filter(Boolean).join('\n\n');
          await generateMap(mapDescription, turn.map.name || 'Novo local');
        } else {
          commit((current) => ({
            ...current,
            messages: [
              ...current.messages,
              createSoloMessage('system', 'A cena mudou, mas a IA não descreveu o local. Use “Gerar mapa desta cena” para tentar novamente.'),
            ],
          }));
        }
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
    const base = campaignRef.current;
    const userMessage = createSoloMessage('user', action);
    commit((current) => ({
      ...current,
      messages: [...current.messages, userMessage],
    }));
    setInput('');
    if (userId) void indexCampaignMessage(campaignRef.current, userMessage, userId);
    await runMasterTurn(action, base);
  }, [input, isWorking, commit, runMasterTurn, userId]);

  const rollWith = useCallback(async (request: SoloRollRequest) => {
    if (isWorking) return;
    setActiveDice({ diceType: request.diceType, quantity: request.quantity });
    setDiceResult(null);
    setDiceRolling(true);
    const result = rollDice(request.diceType, {
      quantity: request.quantity,
      modifier: request.modifier,
    });
    await new Promise((resolve) => window.setTimeout(resolve, 1100));
    setDiceRolling(false);
    setDiceResult(result);

    const action = `Rolagem para “${request.reason}”: ${result.formula}; dados [${result.rolls.join(', ')}]; total ${result.total}. Continue a narrativa aplicando esse resultado.`;
    const base = { ...campaignRef.current, pendingRoll: null };
    const rollMessage = createSoloMessage('user', `🎲 ${action}`);
    commit((current) => ({
      ...current,
      pendingRoll: null,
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
    if (userId) void indexCampaignMessage(campaignRef.current, rollMessage, userId);
    await runMasterTurn(action, base);
  }, [isWorking, commit, runMasterTurn, userId]);

  const rollFormula = useCallback(async () => {
    if (isWorking || !formula.trim()) return;
    try {
      const expression = rollExpression(formula);
      const rolls = expression.terms.flatMap((term) => term.result?.rolls || []);
      const combined: RollResult = {
        formula: expression.formula,
        diceType: 'mixed',
        quantity: rolls.length,
        modifier: 0,
        rolls,
        total: expression.total,
        expression,
      };
      setActiveDice({ diceType: 'mixed', quantity: rolls.length });
      setDiceResult(null);
      setDiceRolling(true);
      await new Promise((resolve) => window.setTimeout(resolve, 1100));
      setDiceRolling(false);
      setDiceResult(combined);

      const action = `Rolagem de fórmula “${expression.formula}”: dados [${rolls.join(', ')}]; total ${expression.total}. Continue a narrativa aplicando esse resultado.`;
      const request: SoloRollRequest = { diceType: 'mixed', quantity: rolls.length, modifier: 0, reason: `Fórmula ${expression.formula}` };
      const base = campaignRef.current;
      const rollMessage = createSoloMessage('user', `🎲 ${action}`);
      commit((current) => ({
        ...current,
        rolls: [...current.rolls, {
          id: createLocalId(), request, formula: expression.formula, rolls, total: expression.total,
          createdAt: new Date().toISOString(),
        }],
        messages: [...current.messages, rollMessage],
      }));
      if (userId) void indexCampaignMessage(campaignRef.current, rollMessage, userId);
      await runMasterTurn(action, base);
    } catch (error) {
      setDiceRolling(false);
      commit((current) => ({
        ...current,
        messages: [...current.messages, createSoloMessage('system', `Fórmula inválida: ${errorMessage(error)}`)],
      }));
    }
  }, [commit, formula, isWorking, runMasterTurn, userId]);

  const generateCurrentScene = useCallback(async () => {
    if (isWorking) return;
    const current = campaignRef.current;
    const latestMaster = [...current.messages].reverse().find((message) => message.role === 'master');
    const latestUser = [...current.messages].reverse().find((message) => message.role === 'user');
    const description = [
      latestUser ? `Pedido/ação recente do jogador: ${latestUser.content}` : '',
      latestMaster ? `Descrição atual da cena pelo Mestre:\n${latestMaster.content}` : '',
      !latestMaster ? current.map?.description || current.summary : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    await generateMap(description, current.map?.name || 'Cena da campanha');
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

  const movePlayer = (x: number, z: number) => {
    if (x !== 0 || z !== 0) setPlayerRotation(Math.atan2(x, z));
    commit((current) => ({
      ...current,
      playerPosition: {
        x: Math.min(50, Math.max(-50, current.playerPosition.x + x)),
        y: current.playerPosition.y,
        z: Math.min(50, Math.max(-50, current.playerPosition.z + z)),
      },
    }));
  };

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
    <div className="min-h-screen text-[#f3eadc]">
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#5e321a]/65 bg-[#0d0605]/95 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="glass-btn px-3" aria-label="Voltar para o início"><ArrowLeft size={17} /></Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-300/50 bg-gradient-to-b from-[#8f3310] to-[#4a1606] shadow-[0_0_12px_rgba(212,90,30,0.28)]">
            <Swords className="h-5 w-5 text-accent-200" />
          </div>
          <div>
            <h1 className="font-serif text-lg font-bold tracking-wide text-[#fbf0df]">CRÔNICA SOLO</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#b09884]">Forja de Mapas · Tabuleiro 3D & Ficha</p>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          <span
            title={cloudError || (lastRoute?.failedAttempts?.length ? `Provedores anteriores falharam: ${lastRoute.failedAttempts.join(' · ')}` : 'Conexão ativa')}
            className={`rounded-full border border-[#542c17]/70 bg-[#180c08] px-3 py-1 text-[11px] ${aiAvailable === false ? 'text-red-400' : lastRoute?.connection === 'browser' ? 'text-amber-300' : 'text-accent-200'}`}
          >
            {aiProgress && aiProgress.progress < 1
              ? `Carregando local ${Math.round(aiProgress.progress * 100)}%`
              : lastRoute
                ? lastRoute.connection === 'cloud'
                  ? `● ${lastRoute.provider}${lastRoute.failedAttempts?.length ? ` (antes: ${lastRoute.failedAttempts[0]})` : ''}`
                  : '● Local (WebGPU)'
                : aiAvailable === false ? '● Offline' : '● Conectado'}
          </span>
          <button
            type="button"
            onClick={() => setShowEngineMenu((prev) => !prev)}
            className="glass-btn px-3 py-2 text-xs"
            aria-label="Configurar motor narrativo"
            title="Motor narrativo e contingência"
          >
            <Settings size={15} /> Motor
          </button>
          <button onClick={startNewCampaign} disabled={isWorking} className="glass-btn text-xs disabled:opacity-50"><RotateCw size={15} /> Nova campanha</button>

          {showEngineMenu && (
            <div className="glass-panel absolute right-0 top-12 z-40 w-72 space-y-3 p-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="font-serif text-xs font-semibold uppercase tracking-wider text-accent-200">Motor da Crônica</span>
                <button type="button" onClick={() => setShowEngineMenu(false)} className="text-[#a3856d] hover:text-white"><X size={14} /></button>
              </div>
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

      <main className="mx-auto grid max-w-[1800px] gap-4 p-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(390px,0.65fr)]">
        <section className="glass-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 xl:col-span-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <select value={campaign.id} onChange={(event) => void selectCampaign(event.target.value)} className="input-field min-w-52 max-w-full px-3 py-2 text-sm" aria-label="Campanha salva na conta" disabled={campaignCloudStatus === 'loading'}>
              {!campaignList.some((item) => item.id === campaign.id) && <option value={campaign.id}>{campaign.title}</option>}
              {campaignList.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <div className="text-xs text-[#b09884]">
              <span className="font-semibold text-[#f5e7d3]">{user?.email}</span>
              <span className={`ml-2 ${campaignCloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`}>
                {campaignCloudStatus === 'loading' ? 'Carregando...' : campaignCloudStatus === 'saving' ? 'Sincronizando...' : campaignCloudStatus === 'error' ? 'Falha na sincronização; cache local ativo' : 'Tudo salvo na conta'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#a3856d]">
            <span><BookOpen size={12} className="mr-1 inline" /> {campaign.messages.length} eventos · {campaign.chapters.length} capítulos · {campaign.memories.length} fatos{summarizing ? ' · resumindo memória...' : ''}</span>
            <button onClick={() => void signOut()} className="glass-btn px-3 py-1 text-xs">Sair</button>
          </div>
        </section>

        {persistenceError && (
          <details className="rounded-lg border border-red-900/60 bg-red-950/30 px-4 py-3 text-xs text-red-100 xl:col-span-2">
            <summary className="cursor-pointer font-semibold">Erro ao salvar ou carregar dados — clique para abrir</summary>
            <p className="mt-2 break-words leading-5 text-red-200">{persistenceError}</p>
            <p className="mt-2 leading-5 text-red-300/80">Se o erro mencionar RLS, owner_id ou row-level security, confirme se o mapa antigo pertence ao mesmo usuário do Magic Link. Não desative a segurança para contornar o problema.</p>
          </details>
        )}

        {cloudError && (
          <details className="rounded-lg border border-amber-900/60 bg-amber-950/30 px-4 py-3 text-xs text-amber-100 xl:col-span-2">
            <summary className="cursor-pointer font-semibold">Diagnóstico da nuvem — clique para abrir</summary>
            <p className="mt-2 break-words leading-5 text-amber-200">{cloudError}</p>
            <p className="mt-2 leading-5 text-amber-300/80">Confira Edge Functions → ai-router → Logs no Supabase para mais detalhes.</p>
          </details>
        )}

        {storageWarning && (
          <div className="rounded-lg border border-amber-900/50 bg-amber-950/25 px-4 py-3 text-sm text-amber-200 xl:col-span-2">
            O armazenamento do navegador está cheio ou bloqueado. A campanha continua em memória, mas pode se perder ao fechar esta página. Exporte os mapas pelo editor ou libere espaço do navegador.
          </div>
        )}
        <div className="space-y-4">
          <section className="glass-panel relative h-[54vh] min-h-[410px] overflow-hidden">
            {campaign.map ? (
              <GameScene
                key={campaign.map.id}
                characters={[playerCharacter]}
                objects={campaign.map.objects}
                environment={campaign.map.environment}
                quality="medium"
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

            <div className="pointer-events-none absolute left-4 right-4 top-4 z-20 flex items-start justify-between gap-3">
              <div className="rounded-lg border border-[#61341b]/75 bg-[#0f0705]/90 px-3 py-2 backdrop-blur">
                <p className="text-[10px] uppercase tracking-wider text-[#b09884]">Local atual</p>
                <h2 className="font-serif text-lg font-semibold text-[#fbf0df]">{campaign.map?.name || 'Cena ainda não criada'}</h2>
                {isSupabaseConfigured && cloudStatus !== 'idle' && (
                  <p className={`mt-1 flex items-center gap-1 text-[10px] ${cloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`}>
                    <Cloud size={11} /> {cloudStatus === 'saving' ? 'Salvando mapa...' : cloudStatus === 'saved' ? 'Mapa salvo na nuvem' : 'Salvo localmente; nuvem indisponível'}
                  </p>
                )}
              </div>
              <div className="pointer-events-auto flex gap-2">
                <button onClick={generateCurrentScene} disabled={isWorking} className="glass-btn-primary text-xs disabled:opacity-50">
                  {generatingMap ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  {generatingMap ? 'Forjando mapa...' : campaign.map ? 'Recriar cena' : 'Gerar mapa'}
                </button>
                {campaign.map && (
                  <Link to={`/editor/${campaign.map.id}`} className="glass-btn px-3 text-xs" title="Abrir este mapa no editor">
                    <ExternalLink size={15} />
                  </Link>
                )}
              </div>
            </div>

            {generatingMap && (
              <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center">
                <span className="rounded-full border border-accent-300/40 bg-[#120806]/95 px-4 py-2 text-xs text-accent-200 shadow-xl">
                  Construindo arquitetura, luzes e peças do cenário...
                </span>
              </div>
            )}
          </section>

          <section className="glass-panel p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#4d2916]/60 pb-3">
              <div className="flex items-center gap-2">
                <UserRound size={16} className="text-accent-300" />
                <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#f5e7d3]">Ficha do Personagem</h3>
                <span className="rounded border border-[#61341b]/70 bg-[#1c0e09] px-2 py-0.5 text-[10px] font-semibold text-accent-200">Nv. {level}</span>
                <span className="flex items-center gap-1 rounded border border-[#61341b]/70 bg-[#1c0e09] px-2 py-0.5 text-[10px] text-[#e6d5c1]" title="Classe de Armadura / Defesa"><Shield size={11} className="text-accent-300" /> CA {armorClass}</span>
              </div>

              <div className="flex flex-wrap gap-1">
                <button type="button" onClick={() => setSheetTab('stats')} className={`rounded-md px-3 py-1 text-xs font-medium transition ${sheetTab === 'stats' ? 'bg-accent-500/25 text-accent-200 border border-accent-300/50' : 'text-[#b09884] hover:text-white'}`}>Atributos</button>
                <button type="button" onClick={() => setSheetTab('skills')} className={`rounded-md px-3 py-1 text-xs font-medium transition ${sheetTab === 'skills' ? 'bg-accent-500/25 text-accent-200 border border-accent-300/50' : 'text-[#b09884] hover:text-white'}`}>Perícias</button>
                <button type="button" onClick={() => setSheetTab('gear')} className={`rounded-md px-3 py-1 text-xs font-medium transition ${sheetTab === 'gear' ? 'bg-accent-500/25 text-accent-200 border border-accent-300/50' : 'text-[#b09884] hover:text-white'}`}>Inventário ({campaign.character.inventory.length})</button>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
              <div>
                {sheetTab === 'stats' && (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <input
                        value={campaign.character.name}
                        onChange={(event) => updateCharacter({ name: event.target.value })}
                        className="input-field px-3 py-2 text-sm"
                        aria-label="Nome do personagem"
                        placeholder="Nome"
                      />
                      <div className="flex gap-1">
                        <select
                          value={campaign.character.archetype}
                          onChange={(event) => updateCharacter({ archetype: event.target.value })}
                          className="input-field flex-1 px-3 py-2 text-sm"
                          aria-label="Classe do personagem"
                        >
                          {RPG_CLASSES.map((cls) => (
                            <option key={cls.name} value={cls.name}>{cls.name} ({cls.category})</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => applyClassKit(campaign.character.archetype)}
                          className="glass-btn px-2.5 py-2 text-[11px]"
                          title="Aplicar atributos, perícias e equipamento iniciais desta classe"
                        >
                          Kit
                        </button>
                      </div>
                      <input
                        value={campaign.character.origin || ''}
                        onChange={(event) => updateCharacter({ origin: event.target.value })}
                        className="input-field px-3 py-2 text-sm"
                        aria-label="Origem do personagem"
                        placeholder="Origem / Antecedente"
                      />
                      <select
                        value={rpgSetting}
                        onChange={(event) => updateCharacter({ rpgSetting: event.target.value as RpgSettingId })}
                        className="input-field px-3 py-2 text-sm"
                        aria-label="Cenário do RPG"
                      >
                        {RPG_SETTINGS.map((setting) => (
                          <option key={setting.id} value={setting.id}>{setting.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Barras de PV, PE e SAN */}
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div className="flex items-center gap-1.5 rounded-lg border border-[#4d2916]/60 bg-[#0d0605]/70 px-2.5 py-2">
                        <Heart size={13} className="shrink-0 text-red-400" />
                        <button onClick={() => updateCharacter({ health: Math.max(0, campaign.character.health - 1) })} className="glass-btn p-1" aria-label="Diminuir vida"><Minus size={11} /></button>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-red-950">
                          <div className="h-full bg-gradient-to-r from-red-700 to-red-500 transition-all" style={{ width: `${(campaign.character.health / Math.max(1, campaign.character.maxHealth)) * 100}%` }} />
                        </div>
                        <button onClick={() => updateCharacter({ health: Math.min(campaign.character.maxHealth, campaign.character.health + 1) })} className="glass-btn p-1" aria-label="Aumentar vida"><Plus size={11} /></button>
                        <span className="w-14 text-right text-[11px] font-medium text-[#f5e7d3]">{campaign.character.health}/{campaign.character.maxHealth} PV</span>
                      </div>

                      <div className="flex items-center gap-1.5 rounded-lg border border-[#4d2916]/60 bg-[#0d0605]/70 px-2.5 py-2">
                        <Zap size={13} className="shrink-0 text-amber-400" />
                        <button onClick={() => updateCharacter({ energy: Math.max(0, energy - 1) })} className="glass-btn p-1" aria-label="Diminuir energia"><Minus size={11} /></button>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-950">
                          <div className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all" style={{ width: `${(energy / Math.max(1, maxEnergy)) * 100}%` }} />
                        </div>
                        <button onClick={() => updateCharacter({ energy: Math.min(maxEnergy, energy + 1) })} className="glass-btn p-1" aria-label="Aumentar energia"><Plus size={11} /></button>
                        <span className="w-14 text-right text-[11px] font-medium text-[#f5e7d3]">{energy}/{maxEnergy} PE</span>
                      </div>

                      <div className="flex items-center gap-1.5 rounded-lg border border-[#4d2916]/60 bg-[#0d0605]/70 px-2.5 py-2">
                        <Brain size={13} className="shrink-0 text-sky-400" />
                        <button onClick={() => updateCharacter({ sanity: Math.max(0, sanity - 1) })} className="glass-btn p-1" aria-label="Diminuir sanidade"><Minus size={11} /></button>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sky-950">
                          <div className="h-full bg-gradient-to-r from-sky-600 to-sky-400 transition-all" style={{ width: `${(sanity / Math.max(1, maxSanity)) * 100}%` }} />
                        </div>
                        <button onClick={() => updateCharacter({ sanity: Math.min(maxSanity, sanity + 1) })} className="glass-btn p-1" aria-label="Aumentar sanidade"><Plus size={11} /></button>
                        <span className="w-14 text-right text-[11px] font-medium text-[#f5e7d3]">{sanity}/{maxSanity} SAN</span>
                      </div>
                    </div>

                    {/* Atributos editáveis */}
                    <div className="grid grid-cols-5 gap-2">
                      {([
                        ['forca', 'FOR'],
                        ['agilidade', 'AGI'],
                        ['intelecto', 'INT'],
                        ['presenca', 'PRE'],
                        ['vigor', 'VIG'],
                      ] as [AttributeKey, string][]).map(([key, label]) => (
                        <div key={key} className="rounded-lg border border-[#542c17]/70 bg-[#0d0605]/70 p-2 text-center">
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
                  <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
                    {RPG_SKILLS.map((skill) => {
                      const bonus = skills[skill.id] ?? 0;
                      const attrVal = campaign.character.attributes[skill.attribute] ?? 0;
                      const totalMod = bonus + attrVal;
                      return (
                        <div key={skill.id} className="flex items-center justify-between gap-1 rounded-lg border border-[#4d2916]/70 bg-[#0d0605]/75 px-2.5 py-1.5 text-xs">
                          <div className="min-w-0">
                            <span className="block truncate font-medium text-[#f5e7d3]">{skill.label}</span>
                            <button
                              type="button"
                              onClick={() => cycleSkillTraining(skill.id)}
                              className="text-[10px] text-[#b09884] hover:text-accent-300"
                              title="Clique para alterar o treinamento (+0 / +2 / +5 / +10)"
                            >
                              Treino +{bonus} · Total +{totalMod}
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={isWorking}
                            onClick={() => void rollWith({ diceType: 'd20', quantity: 1, modifier: totalMod, reason: `Teste de ${skill.label}` })}
                            className="glass-btn shrink-0 px-2 py-1 text-[10px]"
                            title={`Rolar 1d20 + ${totalMod} (${skill.label})`}
                          >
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
                      <input
                        value={newItem}
                        onChange={(event) => setNewItem(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            addInventoryItem();
                          }
                        }}
                        className="input-field flex-1 px-3 py-1.5 text-xs"
                        placeholder="Adicionar item, arma, poção ou pista..."
                        aria-label="Novo item do inventário"
                      />
                      <button type="button" onClick={addInventoryItem} className="glass-btn-primary px-3 py-1.5 text-xs">
                        <Plus size={13} /> Adicionar
                      </button>
                    </div>
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                      {campaign.character.inventory.length ? campaign.character.inventory.map((item) => (
                        <span key={item} className="flex items-center gap-1.5 rounded-full border border-[#5c321b]/80 bg-[#1a0d08] px-2.5 py-1 text-[11px] text-[#f3eadc]">
                          <Package size={11} className="text-accent-300" />
                          {item}
                          <button onClick={() => updateCharacter({ inventory: campaign.character.inventory.filter((existing) => existing !== item) })} aria-label={`Remover ${item}`} className="text-[#8c6b53] hover:text-red-400"><X size={11} /></button>
                        </span>
                      )) : <span className="text-xs text-[#8c705b]">Inventário vazio.</span>}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center justify-center border-t border-[#4d2916]/50 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                <span className="mb-2 text-[10px] uppercase tracking-wider text-[#b09884]">Mover no mapa</span>
                <div className="grid grid-cols-3 gap-1">
                  <span />
                  <button onClick={() => movePlayer(0, -1)} className="glass-btn p-2" aria-label="Mover para frente"><ChevronUp size={15} /></button>
                  <span />
                  <button onClick={() => movePlayer(-1, 0)} className="glass-btn p-2" aria-label="Mover para esquerda"><ChevronLeft size={15} /></button>
                  <button onClick={() => movePlayer(0, 1)} className="glass-btn p-2" aria-label="Mover para trás"><ChevronDown size={15} /></button>
                  <button onClick={() => movePlayer(1, 0)} className="glass-btn p-2" aria-label="Mover para direita"><ChevronRight size={15} /></button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="glass-panel flex h-[78vh] min-h-[620px] flex-col overflow-hidden">
          <div className="border-b border-[#542c17]/65 px-4 py-3">
            <h2 className="font-serif text-lg font-semibold tracking-wide text-[#fbf0df]">Crônica da Aventura</h2>
            <p className="text-xs text-[#a3856d]">Ficha, perícias, inventário e cenário guiam cada turno.</p>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {campaign.messages.map((message) => (
              <article key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[90%]' : message.role === 'system' ? 'mx-auto max-w-[95%]' : 'mr-auto max-w-[92%]'}>
                {message.role !== 'system' && (
                  <p className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${message.role === 'user' ? 'text-right text-[#b09884]' : 'text-accent-300'}`}>
                    {message.role === 'user' ? campaign.character.name : 'Narrador'}
                  </p>
                )}
                <div className={`rounded-xl px-3.5 py-3 text-sm leading-6 ${
                  message.role === 'user'
                    ? 'border border-accent-400/35 bg-accent-500/15 text-[#f7ebd9]'
                    : message.role === 'system'
                      ? 'border border-amber-900/45 bg-amber-950/20 text-center text-xs leading-5 text-amber-200/90'
                      : 'border border-[#4d2916]/75 bg-[#0d0605]/80 text-[#eadbc7]'
                }`}>
                  {message.content.split('\n').map((line, index) => <div key={index} className="whitespace-pre-line">{line || '\u00a0'}</div>)}
                </div>
              </article>
            ))}
            {busy && <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#b09884]"><Loader2 size={14} className="animate-spin text-accent-300" /> Tecendo o próximo turno...</div>}
          </div>

          <footer className="border-t border-[#542c17]/65 p-3">
            {campaign.pendingRoll && (
              <div className="mb-3 rounded-lg border border-accent-300/45 bg-accent-500/15 p-3">
                <p className="text-xs text-accent-200">Teste solicitado: <b>{campaign.pendingRoll.reason}</b></p>
                <button onClick={() => void rollWith(campaign.pendingRoll!)} disabled={isWorking} className="glass-btn-primary mt-2 w-full text-xs disabled:opacity-50">
                  <Dice6 size={15} /> Rolar {campaign.pendingRoll.quantity}{campaign.pendingRoll.diceType}{campaign.pendingRoll.modifier ? ` ${campaign.pendingRoll.modifier > 0 ? '+' : ''}${campaign.pendingRoll.modifier}` : ''}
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
                placeholder="O que seu personagem faz? Ex.: sigo pela trilha até as ruínas com a espada em punho..."
                className="input-field flex-1 resize-none px-3 py-2 text-sm"
                aria-label="Ação do personagem"
              />
              <button onClick={sendMessage} disabled={isWorking || !input.trim()} className="glass-btn-primary self-end px-4 disabled:opacity-50" aria-label="Enviar ação">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              {!campaign.pendingRoll && (
                <div className="flex flex-wrap items-center gap-1">
                  <select value={freeRoll.diceType} onChange={(event) => setFreeRoll((current) => ({ ...current, diceType: event.target.value as SoloDiceType }))} className="input-field w-20 px-2 py-1 text-[11px]" aria-label="Tipo de dado livre">
                    {FREE_DICE_TYPES.map((type) => <option key={type} value={type}>{type.toUpperCase()}</option>)}
                  </select>
                  <input type="number" min={1} max={24} value={freeRoll.quantity} onChange={(event) => setFreeRoll((current) => ({ ...current, quantity: Math.min(24, Math.max(1, Number(event.target.value) || 1)) }))} className="input-field w-12 px-1 py-1 text-center text-[11px]" aria-label="Quantidade de dados" title="Quantidade" />
                  <input type="number" min={-20} max={20} value={freeRoll.modifier} onChange={(event) => setFreeRoll((current) => ({ ...current, modifier: Math.min(20, Math.max(-20, Number(event.target.value) || 0)) }))} className="input-field w-14 px-1 py-1 text-center text-[11px]" aria-label="Modificador do dado" title="Modificador" />
                  <button onClick={() => void rollWith(freeRoll)} disabled={isWorking} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50"><Dice6 size={12} /> Rolar {freeRoll.quantity}{freeRoll.diceType}</button>
                </div>
              )}
              {!campaign.pendingRoll && (
                <div className="flex min-w-0 items-center gap-1">
                  <input value={formula} onChange={(event) => setFormula(event.target.value)} className="input-field w-36 px-2 py-1 font-mono text-[11px]" aria-label="Fórmula de dados" placeholder="2d6+1d4+3" />
                  <button onClick={() => void rollFormula()} disabled={isWorking || !formula.trim()} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50">Fórmula</button>
                </div>
              )}
              <span className="hidden text-[10px] text-[#8c6b53] 2xl:inline">Enter envia · Shift + Enter quebra linha</span>
            </div>
          </footer>
        </section>
      </main>

      {(diceRolling || diceResult) && (
        <DiceTray3D
          rolling={diceRolling}
          result={diceResult}
          diceType={activeDice.diceType}
          quantity={activeDice.quantity}
          onClose={() => setDiceResult(null)}
        />
      )}
    </div>
  );
}
