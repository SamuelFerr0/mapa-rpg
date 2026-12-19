import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, MapPin, Plus, Send, Users } from 'lucide-react';
import { GameScene } from '@/components/game/Scene3D';
import { AIClient } from '@/lib/ai-client';
import {
  buildCoopMasterPrompt,
  createCoopCampaignState,
  getPlayersAtLocation,
  getVisibleMessagesForPlayer,
  moveCoopPlayerToLocation,
  type CoopCampaignState,
} from '@/lib/coop-engine';
import { generateMapScene } from '@/lib/map-generation';

const STORAGE_KEY = 'forja_coop_campaign_v1';

function createInitialCoop(): CoopCampaignState {
  const base = createCoopCampaignState('coop-local', 'Crônica Co-op', 'medieval_fantasy');
  base.players = {
    p1: { userId: 'p1', characterName: 'Elena', locationId: 'vila', position: { x: -1, y: 0, z: 3 }, rotationY: 0, health: 20, maxHealth: 20 },
    p2: { userId: 'p2', characterName: 'Marcus', locationId: 'vila', position: { x: 1, y: 0, z: 3 }, rotationY: 0, health: 20, maxHealth: 20 },
  };
  return base;
}

export default function CoopPage() {
  const [state, setState] = useState<CoopCampaignState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CoopCampaignState;
    } catch {
      // ignore
    }
    return createInitialCoop();
  });
  const [activeUserId, setActiveUserId] = useState<string>('p1');
  const [input, setInput] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const activePlayer = state.players[activeUserId] || Object.values(state.players)[0];
  const currentLocationId = activePlayer?.locationId || 'vila';
  const currentMap = state.locationMaps[currentLocationId];
  const playersHere = useMemo(() => getPlayersAtLocation(state, currentLocationId), [state, currentLocationId]);
  const visibleMessages = useMemo(() => getVisibleMessagesForPlayer(state, activeUserId), [state, activeUserId]);

  const ensureLocationMap = useCallback(async (locId: string) => {
    if (state.locationMaps[locId]) return;
    setBusy(true);
    try {
      const scene = await generateMapScene(locId);
      setState((prev) => ({
        ...prev,
        locationMaps: {
          ...prev.locationMaps,
          [locId]: {
            locationId: locId,
            name: locId,
            objects: scene.objects,
            environment: scene.environment,
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    } finally {
      setBusy(false);
    }
  }, [state.locationMaps]);

  useEffect(() => {
    if (!currentMap) {
      void ensureLocationMap(currentLocationId);
    }
  }, [currentLocationId, currentMap, ensureLocationMap]);

  const handleMoveToLocation = async () => {
    const target = newLocation.trim().toLowerCase();
    if (!target || !activePlayer) return;
    setState((prev) => moveCoopPlayerToLocation(prev, activePlayer.userId, target));
    setNewLocation('');
    await ensureLocationMap(target);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activePlayer || busy) return;
    const actionText = input.trim();
    setInput('');
    setBusy(true);

    const userMsg = {
      id: `msg-${Date.now()}`,
      senderId: activePlayer.userId,
      senderName: activePlayer.characterName,
      role: 'user' as const,
      channel: 'ic' as const,
      locationId: currentLocationId,
      content: actionText,
      createdAt: new Date().toISOString(),
    };

    const nextState: CoopCampaignState = {
      ...state,
      messages: [...state.messages, userMsg],
    };
    setState(nextState);

    try {
      const prompt = buildCoopMasterPrompt(nextState, currentLocationId, [
        { characterName: activePlayer.characterName, action: actionText },
      ]);
      const reply = await new AIClient().narrate(prompt, undefined, undefined, false, 'master');
      setState((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `gm-${Date.now()}`,
            senderId: 'gm',
            senderName: 'Narrador (Co-op)',
            role: 'assistant',
            channel: 'ic',
            locationId: currentLocationId,
            content: reply,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `sys-${Date.now()}`,
            senderId: 'system',
            senderName: 'Sistema',
            role: 'system',
            channel: 'ic',
            locationId: currentLocationId,
            content: 'Não foi possível contatar o Mestre IA agora.',
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-[#0b0605] text-[#f3eadc]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#542c17]/70 bg-[#120907] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link to="/" className="glass-btn px-2.5 py-1.5 text-xs"><ArrowLeft size={14} /> Início</Link>
          <span className="flex items-center gap-1.5 font-serif text-sm font-bold text-accent-200">
            <Users size={15} /> Campanha Co-op (Mestre IA)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span>Jogador ativo:</span>
          {Object.values(state.players).map((p) => (
            <button
              key={p.userId}
              type="button"
              onClick={() => setActiveUserId(p.userId)}
              className={`px-2.5 py-1 border ${activeUserId === p.userId ? 'border-accent-300 bg-accent-500/20 text-accent-200' : 'border-[#542c17] text-[#b09884]'}`}
            >
              {p.characterName} ({p.locationId})
            </button>
          ))}
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        <div className="relative h-[45vh] lg:col-span-8 lg:h-auto">
          {currentMap ? (
            <GameScene
              objects={currentMap.objects}
              characters={playersHere.map((p) => ({
                id: p.userId,
                owner_id: p.userId,
                name: p.characterName,
                position: p.position,
                rotation: { x: 0, y: p.rotationY, z: 0 },
                attributes: {},
                inventory: [],
                is_npc: false,
                is_visible: true,
                created_at: '',
                updated_at: '',
              }))}
              environment={currentMap.environment}
              embedded
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#b09884]">
              <Loader2 className="mr-2 animate-spin" size={16} /> Gerando local 3D...
            </div>
          )}
          <div className="absolute left-3 top-3 flex items-center gap-2 border border-[#542c17]/80 bg-[#120907]/90 px-3 py-1.5 text-xs">
            <MapPin size={13} className="text-accent-300" />
            <span>Local: <b>{currentLocationId}</b> · {playersHere.length} personagem(ns) aqui</span>
          </div>
        </div>

        <aside className="flex flex-col border-l border-[#542c17]/70 bg-[#120907] lg:col-span-4">
          <div className="flex gap-1.5 border-b border-[#542c17]/60 p-2.5">
            <input
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Mover jogador para outro local (ex: mansao)"
              className="input-field flex-1 px-2.5 py-1.5 text-xs"
            />
            <button type="button" onClick={() => void handleMoveToLocation()} className="glass-btn px-2.5 py-1.5 text-xs">
              <Plus size={13} /> Ir
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-sm">
            {visibleMessages.map((m) => (
              <div key={m.id} className={`border-l-2 px-3 py-2 ${m.role === 'user' ? 'border-accent-400 bg-accent-500/10' : 'border-[#7a4425] bg-[#1a0d0a]'}`}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-accent-300">{m.senderName} · {m.locationId}</p>
                <p className="mt-1 whitespace-pre-line leading-6 text-[#eadbc7]">{m.content}</p>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs text-[#b09884]"><Loader2 size={13} className="animate-spin" /> Narrando para {currentLocationId}...</div>}
          </div>

          <form onSubmit={(e) => void handleSend(e)} className="flex gap-2 border-t border-[#542c17]/70 p-2.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ação de ${activePlayer?.characterName || 'Jogador'} em ${currentLocationId}...`}
              className="input-field flex-1 px-3 py-2 text-xs"
            />
            <button type="submit" disabled={busy} className="glass-btn-primary px-3 py-2 text-xs">
              <Send size={13} />
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
