import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Save, ArrowLeft, Box, TreePine, Building2, Lightbulb, Trash2, RotateCw, ChevronLeft, ChevronRight, Bot, Sparkles } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { GameScene } from '@/components/game/Scene3D';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { ollamaClient } from '@/lib/ollama-client';
import type { SceneObject, SceneObjectKind } from '@/types';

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

const REAL_ASSETS = [
  { id: 'ArmChair_01', name: 'Poltrona vitoriana', group: 'Móveis' },
  { id: 'GothicCabinet_01', name: 'Armário gótico', group: 'Móveis' },
  { id: 'WoodenTable_01', name: 'Mesa de madeira', group: 'Móveis' },
  { id: 'Lantern_01', name: 'Lanterna antiga', group: 'Iluminação' },
  { id: 'Chandelier_02', name: 'Lustre antigo', group: 'Iluminação' },
] as const;

const ALLOWED_KINDS = new Set<SceneObjectKind>(['wall', 'door', 'window', 'floor', 'furniture', 'light', 'vegetation', 'npc', 'asset']);
const AI_SYSTEM_PROMPT = `Você é um assistente de layout para mapas de RPG 3D. Retorne somente JSON válido, sem Markdown, no formato {"objects":[{"kind":"wall|door|window|floor|furniture|light|vegetation|npc|asset","assetId":"ArmChair_01|GothicCabinet_01|WoodenTable_01|Lantern_01|Chandelier_02","position":{"x":0,"y":0,"z":0},"rotationY":0}]}. Planeje uma sala jogável de até 24 objetos, mantenha corredores livres, use metros, x e z entre -10 e 10, y entre 0 e 4. Use modelos da biblioteca sempre que apropriado. Não invente nomes de modelos.`;

export default function MapEditor() {
  const navigate = useNavigate();
  const { mapId } = useParams();
  const { setToast, quality } = useStore();
  const [activeTool, setActiveTool] = useState<SceneObjectKind>('wall');
  const [objects, setObjects] = useState<SceneObject[]>([]);
  const [mapName, setMapName] = useState('Salão da Mansão');
  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);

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

  const addAsset = (assetId: string) => {
    const column = objects.length % 4;
    const row = Math.floor(objects.length / 4);
    const asset: SceneObject = {
      id: createLocalId(),
      kind: 'asset',
      assetId,
      position: { x: (column - 1.5) * 2.4, y: 0, z: 1 + row * 2.4 },
      rotationY: 0,
    };
    setObjects((current) => [...current, asset]);
    const label = REAL_ASSETS.find((item) => item.id === assetId)?.name || 'Modelo';
    setToast({ message: `${label} adicionado da biblioteca CC0.`, type: 'success' });
  };

  const generateLayout = async () => {
    if (!aiPrompt.trim()) {
      setToast({ message: 'Descreva o espaço para a IA primeiro.', type: 'error' });
      return;
    }

    setGenerating(true);
    try {
      const response = await ollamaClient.narrate(
        `Crie o layout 3D para este pedido: ${aiPrompt.trim()}`,
        undefined,
        AI_SYSTEM_PROMPT
      );
      const firstBrace = response.indexOf('{');
      const lastBrace = response.lastIndexOf('}');
      if (firstBrace < 0 || lastBrace < firstBrace) throw new Error('A resposta não veio em JSON. Tente descrever o espaço com mais simplicidade.');
      const jsonText = response.slice(firstBrace, lastBrace + 1);

      const parsed = JSON.parse(jsonText) as { objects?: unknown[] };
      if (!Array.isArray(parsed.objects)) throw new Error('A IA não retornou uma lista de objetos. Tente novamente.');

      const imported = parsed.objects.slice(0, 24).flatMap((raw): SceneObject[] => {
        if (!raw || typeof raw !== 'object') return [];
        const item = raw as Record<string, unknown>;
        const kind = item.kind;
        if (typeof kind !== 'string' || !ALLOWED_KINDS.has(kind as SceneObjectKind)) return [];
        const pos = item.position && typeof item.position === 'object' ? item.position as Record<string, unknown> : {};
        const numberOr = (value: unknown, fallback: number, min: number, max: number) => {
          const parsedNumber = Number(value);
          return Number.isFinite(parsedNumber) ? Math.min(max, Math.max(min, parsedNumber)) : fallback;
        };
        const assetId = typeof item.assetId === 'string' && REAL_ASSETS.some((asset) => asset.id === item.assetId)
          ? item.assetId
          : undefined;
        if (kind === 'asset' && !assetId) return [];
        return [{
          id: createLocalId(),
          kind: kind as SceneObjectKind,
          ...(assetId ? { assetId } : {}),
          position: {
            x: numberOr(pos.x, 0, -11, 11),
            y: numberOr(pos.y, 0, 0, 4),
            z: numberOr(pos.z, 0, -11, 11),
          },
          rotationY: numberOr(item.rotationY, 0, -Math.PI * 4, Math.PI * 4),
        }];
      });

      if (!imported.length) throw new Error('Não encontrei peças válidas na resposta da IA. Tente outro pedido.');
      setObjects((current) => [...current, ...imported]);
      setToast({ message: `A IA montou um rascunho com ${imported.length} peças. Revise e ajuste antes de salvar.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      setToast({ message: `Não consegui gerar o mapa: ${message}. Verifique o Ollama e o proxy local.`, type: 'error' });
    } finally {
      setGenerating(false);
    }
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


  return (
    <div className="relative h-screen overflow-hidden bg-[#0b0c10]">
      <GameScene characters={[]} objects={objects} quality={quality} />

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

          <section className="mt-5 border-t border-[#1f232a] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Biblioteca 3D real</h3>
              <span className="rounded border border-emerald-900/50 px-1.5 py-0.5 text-[9px] text-emerald-300">CC0</span>
            </div>
            <p className="mb-3 text-[11px] leading-4 text-slate-500">Modelos GLB com materiais PBR, incluídos no projeto.</p>
            <div className="space-y-1.5">
              {REAL_ASSETS.map((asset) => (
                <button key={asset.id} onClick={() => addAsset(asset.id)} className="flex w-full items-center justify-between rounded-lg border border-[#1f232a] bg-[#0b0c10]/60 px-3 py-2 text-left text-xs text-slate-300 hover:border-accent-500/40 hover:bg-[#1a1a1e]">
                  <span>{asset.name}</span><Plus size={14} className="text-accent-300" />
                </button>
              ))}
            </div>
          </section>

          <section className="mt-5 border-t border-[#1f232a] pt-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles size={15} className="text-accent-300" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Gerar layout com IA</h3>
            </div>
            <p className="mb-2 text-[11px] leading-4 text-slate-500">O Ollama organiza as peças e modelos existentes. Ele não cria malhas 3D novas.</p>
            <textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} rows={3} className="input-field text-xs" placeholder="Ex.: salão de mansão abandonada, poltronas ao redor de uma mesa, armário antigo na parede..." />
            <button onClick={generateLayout} disabled={generating || !aiPrompt.trim()} className="glass-btn-primary mt-2 w-full text-xs disabled:cursor-not-allowed disabled:opacity-50">
              <Bot size={15} /> {generating ? 'IA montando layout...' : 'Gerar rascunho'}
            </button>
          </section>

          <div className="mt-5 border-t border-[#1f232a] pt-4">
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
                      <span className="text-xs text-slate-300">{index + 1}. {object.kind === 'asset' ? REAL_ASSETS.find((asset) => asset.id === object.assetId)?.name : TOOLS.find((tool) => tool.id === object.kind)?.label}</span>
                      <button
                        aria-label={`Remover ${object.kind === 'asset' ? REAL_ASSETS.find((asset) => asset.id === object.assetId)?.name : TOOLS.find((tool) => tool.id === object.kind)?.label}`}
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
          WASD move · Shift acelera · Arraste para orbitar · Scroll para zoom
        </div>
      </div>
    </div>
  );
}
