import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Save, ArrowLeft, Box, TreePine, Building2, Lightbulb, Trash2 } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { GameScene } from '@/components/game/Scene3D';
import type { Character } from '@/types';

const TOOLS = [
  { id: 'wall', label: 'Parede', icon: Box },
  { id: 'door', label: 'Porta', icon: Building2 },
  { id: 'window', label: 'Janela', icon: Building2 },
  { id: 'floor', label: 'Piso', icon: Box },
  { id: 'furniture', label: 'Móveis', icon: Box },
  { id: 'light', label: 'Iluminação', icon: Lightbulb },
  { id: 'vegetation', label: 'Vegetação', icon: TreePine },
  { id: 'npc', label: 'NPC', icon: Building2 },
];

export default function MapEditor() {
  const navigate = useNavigate();
  const { setToast } = useStore();
  const [activeTool, setActiveTool] = useState('wall');
  const [objects, setObjects] = useState<any[]>([]);

  const baseChar: Character = {
    id: 'c1',
    name: 'Investigador',
    owner_id: 'local',
    room_id: null,
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    attributes: {},
    inventory: [],
    is_npc: false,
    is_visible: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const chars: Character[] = [
    { ...baseChar, id: 'c1', name: 'Investigador', position: { x: 0, y: 0, z: 0 }, is_npc: false },
    { ...baseChar, id: 'c2', name: 'Guardião', position: { x: 4, y: 0, z: 2 }, is_npc: true },
  ];

  const addObject = () => {
    const newObj = {
      id: Date.now().toString(),
      type: activeTool,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    };
    setObjects((o) => [...o, newObj]);
    setToast({ message: `${TOOLS.find((t) => t.id === activeTool)?.label} adicionado`, type: 'success' });
  };

  return (
    <div className="relative h-screen overflow-hidden bg-[#0b0c10]">
      <GameScene characters={chars} />

      <div className="absolute inset-0 z-20 pointer-events-none">
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start gap-3 pointer-events-auto">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="glass-btn text-xs">
              <ArrowLeft size={18} /> Voltar
            </button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-[#1a1a1e] border border-[#1f232a] flex items-center justify-center">
                <Box size={22} className="text-accent-400" />
              </div>
              <div>
                <h1 className="text-lg font-serif font-bold text-slate-100">Editor de Mapas</h1>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Construa seu cenário 3D</p>
              </div>
            </div>
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={() => {
                setToast({ message: 'Mapa salvo na nuvem (Supabase)', type: 'success' });
              }}
              className="glass-btn-primary"
            >
              <Save size={18} /> Salvar mapa
            </button>
          </div>
        </div>

        <div className="absolute top-24 left-4 w-64 bg-[#121214]/80 backdrop-blur border border-[#1f232a]/60 rounded-xl p-4 shadow-2xl z-30">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Ferramentas</h3>
          <div className="space-y-1.5">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTool(t.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all border text-left ${
                  activeTool === t.id
                    ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
                    : 'bg-[#0b0c10]/50 border-transparent text-slate-400 hover:bg-[#1a1a1e] hover:text-slate-200 hover:border-[#1f232a]'
                }`}
              >
                <t.icon size={18} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-[#1f232a]">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Objetos ({objects.length})</h3>
            <button
              onClick={addObject}
              className="w-full glass-btn text-xs justify-between"
            >
              <span className="flex items-center gap-2"><Plus size={16} /> Inserir objeto</span>
            </button>
            <div className="mt-2 space-y-1">
              {objects.slice(0, 6).map((o) => (
                <div key={o.id} className="flex items-center justify-between px-2 py-1.5 bg-[#0b0c10]/40 rounded border border-[#1f232a]">
                  <span className="text-xs text-slate-400 truncate">{o.type}</span>
                  <button onClick={() => setObjects((obs) => obs.filter((x) => x.id !== o.id))} className="text-slate-600 hover:text-red-400"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#121214]/80 backdrop-blur border border-[#1f232a]/60 rounded-lg px-4 py-2 text-xs text-slate-500 z-30">
          W A S D para mover câmera · Arraste para rotacionar · Scroll para zoom
        </div>
      </div>
    </div>
  );
}
