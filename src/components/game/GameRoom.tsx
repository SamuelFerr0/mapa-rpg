import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { X, Dice6, MessageSquare, ShieldCheck, LogOut, Map } from 'lucide-react';
import { useRoomRealtime } from '@/hooks/useRoomRealtime';
import { useStore } from '@/store/gameStore';
import { getSupabase } from '@/lib/supabase';
import DicePanel from './DicePanel';
import ChatPanel from './ChatPanel';
import MasterTools from './MasterTools';
import OllamaTutorial from './OllamaTutorial';
import { GameScene } from './Scene3D';
import type { Character } from '@/types';

export default function GameRoom() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { room, setRoom, setToast, isMaster, setIsMaster, panelOpen, setPanelOpen, togglePanel } = useStore();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<'master' | 'player'>('player');
  const [roomName, setRoomName] = useState('Sala');
  const [ollamaTutorialOpen, setOllamaTutorialOpen] = useState(false);
  [room];

  const supabase = getSupabase();

  const { connected, memberCount, sendEvent, updatePresence } = useRoomRealtime(
    code || '',
    {
      user_id: 'local',
      user_name: 'Você',
      user_role: myRole,
      character_id: selectedCharacterId,
      position: { x: 0, y: 0, z: 0 },
      is_master_editing: false,
      joined_at: new Date().toISOString(),
    } as any,
    (event: any) => {
      if (event.type === 'character.move') {
        setCharacters((chars) =>
          chars.map((c) =>
            c.id === event.payload.characterId
              ? { ...c, position: event.payload.position, rotation: event.payload.rotation || c.rotation }
              : c
          )
        );
      }
      if (event.type === 'object.add') {
        setToast({ message: 'O mestre adicionou um objeto ao cenário', type: 'info' });
      }
      if (event.type === 'door.toggle') {
        setToast({ message: 'O mestre alterou uma porta', type: 'info' });
      }
    },
    (presences) => {
      const chars: Character[] = [];
      let me: 'master' | 'player' = 'player';
      Object.values(presences).flat().forEach((p: any) => {
        if (p.user_id === 'local') {
          me = (p.user_role as 'master' | 'player') || 'player';
        }
        if (p.character_id) {
          chars.push({
            id: p.character_id,
            name: p.user_name,
            owner_id: p.user_id,
            room_id: code || null,
            position: p.position || { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            attributes: {},
            inventory: [],
            is_npc: p.user_role === 'master',
            is_visible: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as Character);
        }
      });
      setCharacters(chars);
      setMyRole(me);
      setIsMaster((me as string) === 'master');
    }
  );

  useEffect(() => {
    if (!code) return;
    supabase
      .from('rooms')
      .select('*')
      .eq('code', code)
      .single()
      .then(({ data }) => {
        if (data) {
          setRoom(data as any);
          setRoomName(data.name);
          const role = (data.master_id === 'local' ? 'master' : 'player') as 'master' | 'player';
          setMyRole(role);
          setIsMaster(role === 'master');
        }
      });
    supabase
      .from('characters')
      .select('*')
      .then(({ data }) => {
        if (data) setCharacters(data as Character[]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const selectCharacter = useCallback((id: string | null) => {
    setSelectedCharacterId(id);
    updatePresence({ character_id: id });
  }, [updatePresence]);

  const leaveRoom = () => {
    navigate('/');
  };

  return (
    <div className="relative h-screen overflow-hidden bg-[#0b0c10]">
      <GameScene characters={characters} />

      <div className="absolute inset-0 z-10 pointer-events-none">
        <div className="absolute top-0 left-0 right-0 p-4 pointer-events-auto">
          <div className="max-w-6xl mx-auto flex justify-between items-start gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#1a1a1e] border border-[#1f232a] flex items-center justify-center">
                <Map size={22} className="text-accent-400" />
              </div>
              <div>
                <h1 className="text-lg font-serif font-bold text-slate-100">{roomName}</h1>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Código: {code}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2 py-1 rounded bg-[#1a1a1e] border border-[#1f232a] text-slate-300`}>
                {isMaster ? 'MESTRE' : 'JOGADOR'}
              </span>
              <span className={`text-xs ${connected ? 'text-green-400' : 'text-red-400'}`}>
                {connected ? '● Ao vivo' : '● Offline'}
              </span>
              <span className="text-xs text-slate-500 hidden sm:inline">{memberCount} presente(s)</span>
              <button
                onClick={leaveRoom}
                className="glass-btn text-xs px-3"
              >
                <LogOut size={16} /> Sair
              </button>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto absolute top-20 left-0 bottom-4 w-80 bg-[#0b0c10] border-r border-[#1f232a]/40 z-20 flex flex-col shadow-2xl transform transition-transform duration-300">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1f232a] bg-[#121214]/60">
            <h3 className="text-sm font-semibold text-slate-300">Painéis</h3>
            <button onClick={() => setPanelOpen(null)} aria-label="Fechar painel" className="text-slate-500 hover:text-white"><X size={18} /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Seu personagem</div>
            <div className="space-y-2">
              {characters.length > 0 ? (
                characters.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => selectCharacter(c.id)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all border ${
                      selectedCharacterId === c.id
                        ? 'bg-accent-500/10 border-accent-500/30 text-accent-300'
                        : 'bg-[#1a1a1e] border-[#1f232a] text-slate-400 hover:bg-[#24242a] hover:text-slate-200'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-[#24242a] flex items-center justify-center text-xs font-bold">
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate">{c.name}</span>
                    {c.is_npc && <span className="text-[10px] text-slate-500 bg-[#1a1a1e] px-1.5 py-0.5 rounded">NPC</span>}
                  </button>
                ))
              ) : (
                <p className="text-xs text-slate-500 text-center py-2">Nenhum personagem selecionado.</p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#1f232a]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-500 uppercase">Ferramentas</span>
              </div>
              <div className="space-y-1.5">
                <button
                  onClick={() => togglePanel('dice')}
                  aria-pressed={panelOpen === 'dice'}
                  className="w-full glass-btn text-xs justify-between"
                >
                  <span className="flex items-center gap-2"><Dice6 size={16} /> Dados</span>
                </button>
                <button
                  onClick={() => togglePanel('chat')}
                  aria-pressed={panelOpen === 'chat'}
                  className="w-full glass-btn text-xs justify-between"
                >
                  <span className="flex items-center gap-2"><MessageSquare size={16} /> Chat</span>
                </button>
                {isMaster && (
                  <button
                    onClick={() => togglePanel('master')}
                    aria-pressed={panelOpen === 'master'}
                    className="w-full glass-btn text-xs justify-between"
                  >
                    <span className="flex items-center gap-2"><ShieldCheck size={16} /> Mestre</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {panelOpen && (
          <div className="pointer-events-auto absolute top-20 right-0 bottom-4 w-[340px] bg-[#0b0c10] border-l border-[#1f232a]/40 z-20 flex flex-col shadow-2xl">
            <div className="flex-1 overflow-y-auto p-4">
              {panelOpen === 'dice' && <DicePanel roomId={code || ''} />}
              {panelOpen === 'chat' && <ChatPanel roomId={code || ''} isMaster={isMaster} />}
              {panelOpen === 'master' && isMaster && <MasterTools isMaster onOpenTutorial={() => setOllamaTutorialOpen(true)} />}
            </div>
          </div>
        )}
      </div>

      <OllamaTutorial isOpen={ollamaTutorialOpen} onClose={() => setOllamaTutorialOpen(false)} />
    </div>
  );
}
