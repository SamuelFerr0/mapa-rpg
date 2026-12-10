import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Dice6,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Map as MapIcon,
  Minus,
  Package,
  Play,
  Plus,
  RotateCw,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { GameScene } from '@/components/game/Scene3D';
import { rollDice } from '@/lib/dice';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { generateMapObjects } from '@/lib/map-generation';
import { ollamaClient } from '@/lib/ollama-client';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseMaps } from '@/lib/supabaseMaps';
import {
  buildMasterPrompt,
  createSoloCampaign,
  createSoloMessage,
  loadSoloCampaign,
  parseMasterTurn,
  saveSoloCampaign,
  SOLO_MASTER_PROMPT,
} from '@/lib/solo-engine';
import type { SoloCampaign, SoloCharacter, SoloMap, SoloRollRequest } from '@/lib/solo-engine';
import type { Character } from '@/types';

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message || 'Erro desconhecido');
  }
  return 'Erro desconhecido';
}

const DEFAULT_ROLL: SoloRollRequest = {
  diceType: 'd20',
  quantity: 1,
  modifier: 0,
  reason: 'Teste livre do jogador',
};

export default function SoloPage() {
  const [campaign, setCampaign] = useState<SoloCampaign>(() => loadSoloCampaign());
  const campaignRef = useRef(campaign);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [generatingMap, setGeneratingMap] = useState(false);
  const [model, setModel] = useState(() => ollamaClient.getConfig().model);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [storageWarning, setStorageWarning] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isWorking = busy || generatingMap;

  const commit = useCallback((update: (current: SoloCampaign) => SoloCampaign) => {
    const next = { ...update(campaignRef.current), updatedAt: new Date().toISOString() };
    campaignRef.current = next;
    setCampaign(next);
  }, []);

  useEffect(() => {
    campaignRef.current = campaign;
    if (!saveSoloCampaign(campaign)) setStorageWarning(true);
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [campaign]);

  useEffect(() => {
    ollamaClient.setConfig({ model });
  }, [model]);

  useEffect(() => {
    void ollamaClient.testConnection().then(setOllamaOnline);
  }, []);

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
    } catch {
      setCloudStatus('error');
    }
  }, []);

  const generateMap = useCallback(async (description: string, name: string) => {
    setGeneratingMap(true);
    try {
      const objects = await generateMapObjects(description);
      const map: SoloMap = {
        id: createLocalId(),
        name: name.trim() || 'Cena da campanha',
        description: description.trim(),
        objects,
        updatedAt: new Date().toISOString(),
      };
      commit((current) => ({
        ...current,
        map,
        playerPosition: { x: 0, y: 0, z: 3 },
        messages: [
          ...current.messages,
          createSoloMessage('system', `🗺️ Mapa criado: ${map.name} (${objects.length} objetos). Você pode movimentar o personagem ou abrir o mapa no editor.`),
        ],
      }));
      void persistGeneratedMap(map);
      return map;
    } catch (error) {
      commit((current) => ({
        ...current,
        messages: [
          ...current.messages,
          createSoloMessage('system', `Não consegui gerar o mapa desta cena: ${errorMessage(error)}. A história continua disponível e você pode tentar gerar novamente.`),
        ],
      }));
      return null;
    } finally {
      setGeneratingMap(false);
    }
  }, [commit, persistGeneratedMap]);

  const runMasterTurn = useCallback(async (action: string, base: SoloCampaign) => {
    setBusy(true);
    try {
      const response = await ollamaClient.narrate(
        buildMasterPrompt(base, action),
        undefined,
        SOLO_MASTER_PROMPT,
        true
      );
      const turn = parseMasterTurn(response);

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

        return {
          ...current,
          summary: turn.summary || current.summary,
          character: { ...current.character, health, inventory },
          pendingRoll: turn.roll,
          playerPosition: turn.playerPosition || current.playerPosition,
          messages: [...current.messages, createSoloMessage('master', turn.narrative)],
        };
      });

      if (turn.map.action === 'create') {
        if (turn.map.description) {
          await generateMap(turn.map.description, turn.map.name || 'Novo local');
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
    } catch (error) {
      commit((current) => ({
        ...current,
        messages: [
          ...current.messages,
          createSoloMessage(
            'system',
            `Erro ao conversar com o Ollama: ${errorMessage(error)}. Verifique se o Ollama e o proxy local estão rodando e tente novamente.`
          ),
        ],
      }));
    } finally {
      setBusy(false);
    }
  }, [commit, generateMap]);

  const sendMessage = useCallback(async () => {
    const action = input.trim();
    if (!action || isWorking) return;
    const base = campaignRef.current;
    commit((current) => ({
      ...current,
      messages: [...current.messages, createSoloMessage('user', action)],
    }));
    setInput('');
    await runMasterTurn(action, base);
  }, [input, isWorking, commit, runMasterTurn]);

  const handleRoll = useCallback(async () => {
    if (isWorking) return;
    const request = campaignRef.current.pendingRoll || DEFAULT_ROLL;
    const result = rollDice(request.diceType, {
      quantity: request.quantity,
      modifier: request.modifier,
    });
    const action = `Rolagem para “${request.reason}”: ${result.formula}; dados [${result.rolls.join(', ')}]; total ${result.total}. Continue a narrativa aplicando esse resultado.`;
    const base = { ...campaignRef.current, pendingRoll: null };
    commit((current) => ({
      ...current,
      pendingRoll: null,
      messages: [...current.messages, createSoloMessage('user', `🎲 ${action}`)],
    }));
    await runMasterTurn(action, base);
  }, [isWorking, commit, runMasterTurn]);

  const generateCurrentScene = useCallback(async () => {
    if (isWorking) return;
    const current = campaignRef.current;
    const latestMaster = [...current.messages].reverse().find((message) => message.role === 'master');
    const description = [current.map?.description, latestMaster?.content, current.summary]
      .filter(Boolean)
      .join('\n\n');
    await generateMap(description, current.map?.name || 'Cena da campanha');
  }, [isWorking, generateMap]);

  const startNewCampaign = () => {
    if (isWorking) return;
    if (!window.confirm('Começar uma nova campanha? A campanha atual será substituída; os mapas já salvos continuarão disponíveis no editor.')) return;
    commit(() => createSoloCampaign());
    setInput('');
    setCloudStatus('idle');
  };

  const updateCharacter = (patch: Partial<SoloCharacter>) => {
    commit((current) => ({
      ...current,
      character: { ...current.character, ...patch },
    }));
  };

  const movePlayer = (x: number, z: number) => {
    commit((current) => ({
      ...current,
      playerPosition: {
        x: Math.min(10, Math.max(-10, current.playerPosition.x + x)),
        y: current.playerPosition.y,
        z: Math.min(10, Math.max(-10, current.playerPosition.z + z)),
      },
    }));
  };

  const playerCharacter = useMemo<Character>(() => ({
    id: `solo-${campaign.id}`,
    owner_id: 'solo',
    name: campaign.character.name,
    description: campaign.character.archetype,
    position: campaign.playerPosition,
    rotation: { x: 0, y: 0, z: 0 },
    attributes: { ...campaign.character.attributes },
    inventory: [...campaign.character.inventory],
    health: campaign.character.health,
    max_health: campaign.character.maxHealth,
    is_npc: false,
    is_visible: true,
    created_at: campaign.createdAt,
    updated_at: campaign.updatedAt,
  }), [campaign]);

  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-200">
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#1f232a] bg-[#0b0c10]/95 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="glass-btn px-3" aria-label="Voltar para o início"><ArrowLeft size={17} /></Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-900/50 bg-emerald-900/30">
            <Heart className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="font-serif text-lg font-bold text-slate-100">RPG Solo — Campanha com Mestre IA</h1>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Narrativa com memória · mapas gerados pela história</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs ${ollamaOnline ? 'text-emerald-400' : ollamaOnline === false ? 'text-red-400' : 'text-slate-500'}`}>
            {ollamaOnline ? '● Ollama conectado' : ollamaOnline === false ? '● Ollama offline' : '● Verificando Ollama'}
          </span>
          <select value={model} onChange={(event) => setModel(event.target.value)} className="input-field w-32 px-3 py-2 text-sm" aria-label="Modelo do Ollama">
            <option value="forja-mestre">Forja Mestre (recomendado)</option>
            <option value="qwen2.5:7b">Qwen 2.5 · 7B</option>
            <option value="qwen2.5:3b">Qwen 2.5 · 3B (leve)</option>
            <option value="qwen2.5:14b">Qwen 2.5 · 14B (avançado)</option>
            <option value="llama3.1">Llama 3.1</option>
            <option value="mistral">Mistral</option>
            <option value="phi3">Phi 3</option>
          </select>
          <a href="/forja-mestre-offline.zip" download className="glass-btn px-3 text-xs" title="Baixar aplicativo e IA para jogar offline"><Download size={15} /><span className="hidden sm:inline">Offline</span></a>
          <Link to="/guia-ollama" className="glass-btn px-3 text-xs" title="Guia do Ollama"><BookOpen size={15} /></Link>
          <button onClick={startNewCampaign} disabled={isWorking} className="glass-btn text-xs disabled:opacity-50"><RotateCw size={15} /> Nova campanha</button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1800px] gap-4 p-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(390px,0.65fr)]">
        {storageWarning && (
          <div className="rounded-lg border border-amber-900/50 bg-amber-950/20 px-4 py-3 text-sm text-amber-200 xl:col-span-2">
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
                quality="medium"
                embedded
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,#1c1824_0,#0b0c10_65%)] p-8 text-center">
                <MapIcon className="mb-4 text-accent-400" size={42} />
                <h2 className="font-serif text-xl font-semibold">O mapa nasce com a história</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">Descreva no chat quem você é e onde a aventura começa. A IA criará o local e colocará seu personagem nele.</p>
                <button onClick={generateCurrentScene} disabled={isWorking} className="glass-btn-primary mt-5 text-xs disabled:opacity-50">
                  <Sparkles size={15} /> Gerar mapa da cena atual
                </button>
              </div>
            )}

            <div className="pointer-events-none absolute left-4 right-4 top-4 z-20 flex items-start justify-between gap-3">
              <div className="rounded-lg border border-[#1f232a]/80 bg-[#0b0c10]/85 px-3 py-2 backdrop-blur">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Local atual</p>
                <h2 className="font-serif text-lg font-semibold text-slate-100">{campaign.map?.name || 'Cena ainda não criada'}</h2>
                {isSupabaseConfigured && cloudStatus !== 'idle' && (
                  <p className={`mt-1 flex items-center gap-1 text-[10px] ${cloudStatus === 'error' ? 'text-amber-400' : 'text-emerald-400'}`}>
                    <Cloud size={11} /> {cloudStatus === 'saving' ? 'Salvando mapa...' : cloudStatus === 'saved' ? 'Mapa salvo na nuvem' : 'Salvo localmente; nuvem indisponível'}
                  </p>
                )}
              </div>
              <div className="pointer-events-auto flex gap-2">
                <button onClick={generateCurrentScene} disabled={isWorking} className="glass-btn-primary bg-[#0b0c10]/85 text-xs backdrop-blur disabled:opacity-50">
                  {generatingMap ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  {generatingMap ? 'Criando mapa...' : campaign.map ? 'Recriar cena' : 'Gerar mapa'}
                </button>
                {campaign.map && (
                  <Link to={`/editor/${campaign.map.id}`} className="glass-btn bg-[#0b0c10]/85 px-3 text-xs backdrop-blur" title="Abrir este mapa no editor">
                    <ExternalLink size={15} />
                  </Link>
                )}
              </div>
            </div>

            {generatingMap && (
              <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center">
                <span className="rounded-full border border-accent-500/30 bg-[#0b0c10]/90 px-4 py-2 text-xs text-accent-200 shadow-xl">
                  A IA está desenhando o cenário e posicionando os objetos...
                </span>
              </div>
            )}
          </section>

          <section className="glass-panel p-4">
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400"><UserRound size={15} /> Seu personagem</h3>
                <div className="grid grid-cols-2 gap-2">
                  <input value={campaign.character.name} onChange={(event) => updateCharacter({ name: event.target.value })} className="input-field px-3 py-2 text-sm" aria-label="Nome do personagem" />
                  <select value={campaign.character.archetype} onChange={(event) => updateCharacter({ archetype: event.target.value })} className="input-field px-3 py-2 text-sm" aria-label="Arquétipo do personagem">
                    <option>Investigador</option>
                    <option>Ocultista</option>
                    <option>Sobrevivente</option>
                    <option>Combatente</option>
                    <option>Médico</option>
                    <option>Outro</option>
                  </select>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button onClick={() => updateCharacter({ health: Math.max(0, campaign.character.health - 1) })} className="glass-btn p-1.5" aria-label="Diminuir vida"><Minus size={13} /></button>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-red-950">
                    <div className="h-full bg-red-500 transition-all" style={{ width: `${(campaign.character.health / campaign.character.maxHealth) * 100}%` }} />
                  </div>
                  <button onClick={() => updateCharacter({ health: Math.min(campaign.character.maxHealth, campaign.character.health + 1) })} className="glass-btn p-1.5" aria-label="Aumentar vida"><Plus size={13} /></button>
                  <span className="w-12 text-right text-xs text-slate-300">{campaign.character.health}/{campaign.character.maxHealth} PV</span>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1 text-center text-[10px] text-slate-400">
                  {Object.entries({ FOR: campaign.character.attributes.forca, AGI: campaign.character.attributes.agilidade, INT: campaign.character.attributes.intelecto, PRE: campaign.character.attributes.presenca, VIG: campaign.character.attributes.vigor }).map(([label, value]) => (
                    <div key={label} className="rounded border border-[#1f232a] bg-[#0b0c10]/60 py-1.5"><b className="block text-slate-200">{value}</b>{label}</div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400"><Package size={15} /> Inventário</h3>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {campaign.character.inventory.length ? campaign.character.inventory.map((item) => (
                    <span key={item} className="flex items-center gap-1 rounded-full border border-[#1f232a] bg-[#0b0c10]/70 px-2 py-1 text-[11px] text-slate-300">
                      {item}
                      <button onClick={() => updateCharacter({ inventory: campaign.character.inventory.filter((existing) => existing !== item) })} aria-label={`Remover ${item}`} className="text-slate-500 hover:text-red-400"><X size={11} /></button>
                    </span>
                  )) : <span className="text-xs text-slate-500">Inventário vazio.</span>}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center">
                <span className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Mover no mapa</span>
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
          <div className="border-b border-[#1f232a] px-4 py-3">
            <h2 className="font-serif text-lg font-semibold">Mestre IA</h2>
            <p className="text-xs text-slate-500">O histórico, a ficha e o local atual fazem parte do próximo turno.</p>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {campaign.messages.map((message) => (
              <article key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[90%]' : message.role === 'system' ? 'mx-auto max-w-[95%]' : 'mr-auto max-w-[92%]'}>
                {message.role !== 'system' && (
                  <p className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${message.role === 'user' ? 'text-right text-slate-400' : 'text-emerald-400'}`}>
                    {message.role === 'user' ? campaign.character.name : 'Mestre IA'}
                  </p>
                )}
                <div className={`rounded-xl px-3.5 py-3 text-sm leading-6 ${
                  message.role === 'user'
                    ? 'border border-accent-500/20 bg-accent-500/10 text-slate-200'
                    : message.role === 'system'
                      ? 'border border-amber-900/30 bg-amber-950/10 text-center text-xs leading-5 text-amber-200/80'
                      : 'border border-[#1f232a] bg-[#0b0c10]/60 text-slate-300'
                }`}>
                  {message.content.split('\n').map((line, index) => <div key={index} className="whitespace-pre-line">{line || '\u00a0'}</div>)}
                </div>
              </article>
            ))}
            {busy && <div className="flex items-center justify-center gap-2 py-3 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Mestre pensando e atualizando a campanha...</div>}
          </div>

          <footer className="border-t border-[#1f232a] p-3">
            {campaign.pendingRoll && (
              <div className="mb-3 rounded-lg border border-accent-500/30 bg-accent-500/10 p-3">
                <p className="text-xs text-accent-200">O mestre pediu um teste: <b>{campaign.pendingRoll.reason}</b></p>
                <button onClick={handleRoll} disabled={isWorking} className="glass-btn-primary mt-2 w-full text-xs disabled:opacity-50">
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
                placeholder="O que seu personagem faz? Ex.: examino a porta e entro no porão..."
                className="input-field flex-1 resize-none px-3 py-2 text-sm"
                aria-label="Ação do personagem"
              />
              <button onClick={sendMessage} disabled={isWorking || !input.trim()} className="glass-btn-primary self-end px-4 disabled:opacity-50" aria-label="Enviar ação">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              {!campaign.pendingRoll && (
                <button onClick={handleRoll} disabled={isWorking} className="glass-btn px-2 py-1 text-[11px] disabled:opacity-50"><Dice6 size={12} /> Rolar d20 livre</button>
              )}
              <span className="text-[10px] text-slate-600">Enter envia · Shift + Enter quebra linha</span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
