import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Save, ArrowLeft, Box, TreePine, Building2, Lightbulb, Trash2, RotateCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { GameScene } from '@/components/game/Scene3D';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import type { Character, SceneObject, SceneObjectKind } from '@/types';

const TOOLS: { id: SceneObjectKind; label: string; icon: React.ElementType }[] = [
  { id: 'wall', label: 'Parede', icon: Box },
  { id: 'door', label: 'Porta', icon: Building2 },
  { id: 'window', label: 'Janela', icon: Building2 },
  { id: 'floor', label: 'Piso', icon: Box },
  { id: 'furniture', label: 'Móveis', icon: Box },
  { id: 'light', label: 'Iluminação', icon: Lightbulb },
  { id: 'vegetation', label: 'Vegetação', icon: TreePine },
  { id: 'npc', label: 'NPC', icon: Building2 },
];

const baseChar: Character = {
  id: 'investigator',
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

export default function MapEditor() {
  const navigate = useNavigate();
  const { mapId } = useParams();
  const { setToast, quality } = useStore();
  const [activeTool, setActiveTool] = useState<SceneObjectKind>('wall');
  const [objects, setObjects] = useState<SceneObject[]>([]);
  const [mapName, setMapName] = useState('Meu cenário');

  useEffect(() => {
    if (!mapId) return;
    const savedMap = localWorkspace.maps.list().find((map) => map.id === mapId);
    if (savedMap) {
      setMapName(savedMap.name);
      setObjects(savedMap.objects || []);
    } else {
      setToast({ message: 'Esse mapa não foi encontrado neste navegador.', type: 'error' });
    }
  }, [mapId, setToast]);

  const addObject = () => {
    const column = objects.length % 5;
    const row = Math.floor(objects.length / 5);
    const object: SceneObject = {
      id: createLocalId(),
      kind: activeTool,
      position: { x: (column - 2) * 2.2, y: 0, z: 2 + row * 2.2 },
      rotationY: 0,
    };
    setObjects((current) => [...current, object]);
    setToast({ message: `${TOOLS.find((tool) => tool.id === activeTool)?.label} adicionado ao mapa`, type: 'success' });
  };

  const updateObject = (id: string, update: (object: SceneObject) => SceneObject) => {
    setObjects((current) => current.map((object) => object.id === id ? update(object) : object));
  };

  const saveMap = () => {
    const existing = mapId ? localWorkspace.maps.list().find((map) => map.id === mapId) : undefined;
    const saved = localWorkspace.maps.save({
      id: existing?.id || createLocalId(),
      name: mapName.trim() || 'Meu cenário',
      objects,
      updatedAt: new Date().toISOString(),
    });
    setToast({ message: `Mapa salvo neste navegador (${objects.length} objetos).`, type: 'success' });
    if (!mapId) navigate(`/editor/${saved[0].id}`, { replace: true });
  };

  const characters = [baseChar];

  return (
    <div className="relative h-screen overflow-hidden bg-[#0b0c10]">
      <GameScene characters={characters} objects={objects} quality={quality} />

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
                <input
                  aria-label="Nome do mapa"
                  value={mapName}
                  onChange={(event) => setMapName(event.target.value)}
                  className="w-52 bg-transparent text-lg font-serif font-bold text-slate-100 outline-none focus:border-b focus:border-accent-500"
                />
                <p className="text-xs text-slate-500 uppercase tracking-wider">Editor local · salvos neste navegador</p>
              </div>
            </div>
          </div>
          <button onClick={saveMap} className="glass-btn-primary">
            <Save size={18} /> Salvar mapa
          </button>
        </div>

        <aside className="pointer-events-auto absolute top-24 left-4 bottom-20 w-72 overflow-y-auto bg-[#121214]/90 backdrop-blur border border-[#1f232a]/70 rounded-xl p-4 shadow-2xl">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Escolha uma ferramenta</h3>
          <div className="grid grid-cols-2 gap-2">
            {TOOLS.map((tool) => (
              <button
                key={tool.id}
                onClick={() => setActiveTool(tool.id)}
                aria-pressed={activeTool === tool.id}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-all border ${
                  activeTool === tool.id
                    ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
                    : 'bg-[#0b0c10]/50 border-[#1f232a] text-slate-400 hover:bg-[#1a1a1e] hover:text-slate-200'
                }`}
              >
                <tool.icon size={17} />
                <span>{tool.label}</span>
              </button>
            ))}
          </div>

          <button onClick={addObject} className="w-full mt-3 glass-btn-primary text-sm">
            <Plus size={16} /> Adicionar {TOOLS.find((tool) => tool.id === activeTool)?.label.toLowerCase()}
          </button>

          <div className="mt-5 pt-4 border-t border-[#1f232a]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Objetos</h3>
              <span className="text-xs text-slate-500">{objects.length}</span>
            </div>
            {objects.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">Escolha um tipo acima e adicione itens. Eles aparecem no cenário e podem ser movidos ou rotacionados aqui.</p>
            ) : (
              <div className="space-y-2">
                {objects.map((object, index) => (
                  <div key={object.id} className="rounded-lg border border-[#1f232a] bg-[#0b0c10]/70 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-300">{index + 1}. {TOOLS.find((tool) => tool.id === object.kind)?.label}</span>
                      <button
                        aria-label={`Remover ${TOOLS.find((tool) => tool.id === object.kind)?.label}`}
                        onClick={() => setObjects((current) => current.filter((item) => item.id !== object.id))}
                        className="p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button aria-label="Mover para esquerda" onClick={() => updateObject(object.id, (item) => ({ ...item, position: { ...item.position, x: item.position.x - 0.5 } }))} className="glass-btn p-1.5"><ChevronLeft size={14} /></button>
                      <span className="text-[10px] text-slate-500">X {object.position.x.toFixed(1)} · Z {object.position.z.toFixed(1)}</span>
                      <button aria-label="Mover para direita" onClick={() => updateObject(object.id, (item) => ({ ...item, position: { ...item.position, x: item.position.x + 0.5 } }))} className="glass-btn p-1.5"><ChevronRight size={14} /></button>
                      <button aria-label="Rotacionar" onClick={() => updateObject(object.id, (item) => ({ ...item, rotationY: item.rotationY + Math.PI / 4 }))} className="glass-btn p-1.5"><RotateCw size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#121214]/90 backdrop-blur border border-[#1f232a]/60 rounded-lg px-4 py-2 text-xs text-slate-400">
          Arraste para orbitar · Scroll para zoom · WASD não está habilitado nesta versão
        </div>
      </div>
    </div>
  );
}
