import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Save, ArrowLeft, Box, TreePine, Building2, Lightbulb, Trash2, RotateCw, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ArrowUp, ArrowDown, Bot, Sparkles, Download, Upload, BookOpen } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { GameScene } from '@/components/game/Scene3D';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { getLocalModelUrl, saveLocalModel } from '@/lib/localAssets';
import { ollamaClient } from '@/lib/ollama-client';
import { supabaseMaps } from '@/lib/supabaseMaps';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { SceneObject, SceneObjectKind } from '@/types';

type SceneTemplate = 'none' | 'mansao' | 'porao' | 'igreja' | 'escritorio';

const TOOLS: { id: SceneObjectKind; label: string; icon: React.ElementType }[] = [
  { id: 'wall', label: 'Parede', icon: Box },
  { id: 'door', label: 'Porta', icon: Building2 },
  { id: 'window', label: 'Janela', icon: Building2 },
  { id: 'floor', label: 'Piso', icon: Box },
  { id: 'ceiling', label: 'Teto', icon: Box },
  { id: 'furniture', label: 'Móveis', icon: Box },
  { id: 'light', label: 'Iluminação', icon: Lightbulb },
  { id: 'vegetation', label: 'Vegetação', icon: TreePine },
  { id: 'npc', label: 'NPC', icon: Building2 },
  { id: 'wall_module', label: 'Parede modular', icon: Building2 },
  { id: 'door_module', label: 'Porta embutida', icon: Building2 },
  { id: 'window_module', label: 'Janela embutida', icon: Building2 },
  { id: 'floor_module', label: 'Piso modular', icon: Box },
  { id: 'ceiling_module', label: 'Teto modular', icon: Box },
];

const REAL_ASSETS = [
  { id: 'ArmChair_01', name: 'Poltrona vitoriana', group: 'Móveis' },
  { id: 'GothicCabinet_01', name: 'Armário gótico', group: 'Móveis' },
  { id: 'WoodenTable_01', name: 'Mesa de madeira', group: 'Móveis' },
  { id: 'Lantern_01', name: 'Lanterna antiga', group: 'Iluminação' },
  { id: 'Chandelier_02', name: 'Lustre antigo', group: 'Iluminação' },
] as const;

const TEMPLATES: { id: SceneTemplate; name: string; description: string; objects: SceneObject[] }[] = [
  {
    id: 'none',
    name: 'Vazio (do zero)',
    description: 'Comece com um espaço em branco e crie tudo do seu jeito.',
    objects: [],
  },
  {
    id: 'mansao',
    name: 'Salão da Mansão',
    description: 'Salão mobiliado pronto para usar (estilo Cellbit).',
    objects: [
      { id: 'm-1', kind: 'floor', position: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: { x: 2, y: 2, z: 2 } },
      { id: 'm-2', kind: 'wall', position: { x: 0, y: 1.5, z: -13 }, rotationY: 0 },
      { id: 'm-3', kind: 'wall', position: { x: -14, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'm-4', kind: 'wall', position: { x: 14, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'm-5', kind: 'door', position: { x: 0, y: 1.1, z: -13 }, rotationY: 0 },
      { id: 'm-6', kind: 'furniture', position: { x: 0, y: 0.55, z: -1 }, rotationY: 0 },
      { id: 'm-7', kind: 'furniture', position: { x: -3, y: 0.55, z: -3 }, rotationY: 0 },
      { id: 'm-8', kind: 'furniture', position: { x: 3, y: 0.55, z: -3 }, rotationY: 0 },
      { id: 'm-9', kind: 'light', position: { x: 0, y: 2, z: -4 }, rotationY: 0 },
      { id: 'm-10', kind: 'light', position: { x: -9, y: 2, z: -8 }, rotationY: 0 },
      { id: 'm-11', kind: 'light', position: { x: 9, y: 2, z: -8 }, rotationY: 0 },
    ],
  },
  {
    id: 'porao',
    name: 'Porão úmido',
    description: 'Espaço fechado, portas trancadas e pontos de luz fraca.',
    objects: [
      { id: 'p-1', kind: 'floor', position: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: { x: 1.6, y: 1.6, z: 1.6 } },
      { id: 'p-2', kind: 'wall', position: { x: 0, y: 1.5, z: -12 }, rotationY: 0 },
      { id: 'p-3', kind: 'wall', position: { x: -13, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'p-4', kind: 'wall', position: { x: 13, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'p-5', kind: 'door', position: { x: 0, y: 1.1, z: -12 }, rotationY: 0 },
      { id: 'p-6', kind: 'furniture', position: { x: 0, y: 0.55, z: -2 }, rotationY: 0 },
      { id: 'p-7', kind: 'light', position: { x: 0, y: 2, z: -3 }, rotationY: 0 },
      { id: 'p-8', kind: 'vegetation', position: { x: -9, y: 0, z: -8 }, rotationY: 0 },
    ],
  },
  {
    id: 'igreja',
    name: 'Igreja abandonada',
    description: 'Corredor largo, bancos e luzes tênues.',
    objects: [
      { id: 'i-1', kind: 'floor', position: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: { x: 2.2, y: 2.2, z: 2.2 } },
      { id: 'i-2', kind: 'wall', position: { x: 0, y: 1.5, z: -13 }, rotationY: 0 },
      { id: 'i-3', kind: 'wall', position: { x: -14, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'i-4', kind: 'wall', position: { x: 14, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'i-5', kind: 'door', position: { x: 0, y: 1.1, z: -13 }, rotationY: 0 },
      { id: 'i-6', kind: 'furniture', position: { x: -4, y: 0.55, z: -4 }, rotationY: 0 },
      { id: 'i-7', kind: 'furniture', position: { x: 0, y: 0.55, z: -4 }, rotationY: 0 },
      { id: 'i-8', kind: 'furniture', position: { x: 4, y: 0.55, z: -4 }, rotationY: 0 },
      { id: 'i-9', kind: 'light', position: { x: 0, y: 2, z: -5 }, rotationY: 0 },
      { id: 'i-10', kind: 'light', position: { x: -9, y: 2, z: -8 }, rotationY: 0 },
      { id: 'i-11', kind: 'light', position: { x: 9, y: 2, z: -8 }, rotationY: 0 },
    ],
  },
  {
    id: 'escritorio',
    name: 'Escritório do Detetive',
    description: 'Mesa, arquivos, luminária e uma janela.',
    objects: [
      { id: 'e-1', kind: 'floor', position: { x: 0, y: 0, z: 0 }, rotationY: 0, scale: { x: 1.6, y: 1.6, z: 1.6 } },
      { id: 'e-2', kind: 'wall', position: { x: 0, y: 1.5, z: -11 }, rotationY: 0 },
      { id: 'e-3', kind: 'wall', position: { x: -12, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'e-4', kind: 'wall', position: { x: 12, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'e-5', kind: 'door', position: { x: 0, y: 1.1, z: -11 }, rotationY: 0 },
      { id: 'e-6', kind: 'window', position: { x: 8, y: 1.5, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'e-7', kind: 'furniture', position: { x: 0, y: 0.55, z: -2 }, rotationY: 0 },
      { id: 'e-8', kind: 'light', position: { x: 0, y: 2, z: -3 }, rotationY: 0 },
      { id: 'e-9', kind: 'light', position: { x: 9, y: 2, z: -6 }, rotationY: 0 },
    ],
  },
];

const ALLOWED_KINDS = new Set<SceneObjectKind>(['wall', 'door', 'window', 'floor', 'ceiling', 'furniture', 'light', 'vegetation', 'npc', 'asset', 'wall_module', 'door_module', 'window_module', 'floor_module', 'ceiling_module']);
const AI_SYSTEM_PROMPT = `Você é um assistente de layout para mapas de RPG 3D. Retorne somente JSON válido, sem Markdown, no formato {"objects":[{"kind":"wall|door|window|floor|ceiling|furniture|light|vegetation|npc|asset|wall_module|door_module|window_module|floor_module|ceiling_module","assetId":"ArmChair_01|GothicCabinet_01|WoodenTable_01|Lantern_01|Chandelier_02","position":{"x":0,"y":0,"z":0},"rotationY":0,"scale":{"x":1,"y":1,"z":1}}]}. Planeje uma sala jogável de até 24 objetos, mantenha corredores livres, use metros, x e z entre -10 e 10, y entre 0 e 4, escala entre 0.5 e 3. Use modelos da biblioteca sempre que apropriado. Não invente nomes de modelos. Não gere malhas 3D novas; organize apenas peças e modelos existentes.`;

export default function MapEditor() {
  const navigate = useNavigate();
  const { mapId } = useParams();
  const { setToast, quality } = useStore();
  const [activeTool, setActiveTool] = useState<SceneObjectKind>('wall');
  const [objects, setObjects] = useState<SceneObject[]>([]);
  const [mapName, setMapName] = useState('Meu cenário');
  const [template, setTemplate] = useState<SceneTemplate>('none');
  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [preventClosing, setPreventClosing] = useState(false);
  const [cloudMode, setCloudMode] = useState<'local' | 'supabase' | null>(null);
  const [gridSize, setGridSize] = useState(0.5);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const modelUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribeMapRef = useRef<(() => void) | undefined>(undefined);
    modelUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    modelUrlsRef.current = [];

    const loadFromLocal = () => {
      const savedMap = localWorkspace.maps.list().find((map) => map.id === mapId);
      if (!savedMap) return null;
      return savedMap;
    };

    const loadMap = async () => {
      if (!mapId) {
        const chosen = TEMPLATES.find((t) => t.id === template) ?? TEMPLATES[0];
        setObjects(chosen.objects.map((o) => ({ ...o, id: createLocalId() })));
        setMapName(chosen.name);
        setCloudMode('local');
        return;
      }

      setCloudMode('local');
      let saved = loadFromLocal();

      if (!saved && isSupabaseConfigured) {
        setCloudMode('supabase');
        try {
          const { map, objects } = await supabaseMaps.get(mapId);
          saved = { id: map.id, name: map.name, objects, updatedAt: map.updated_at } as any;
        } catch (err) {
          setToast({ message: 'Não foi possível carregar o mapa da nuvem.', type: 'error' });
          return;
        }
      }

      if (!saved) {
        setToast({ message: 'Esse mapa não foi encontrado.', type: 'error' });
        return;
      }

      const restored = await Promise.all((saved.objects || []).map(async (object) => {
        if (object.assetId?.startsWith('local:')) {
          const url = await getLocalModelUrl(object.assetId.slice('local:'.length));
          if (url) modelUrlsRef.current.push(url);
          return { ...object, assetUrl: url || undefined };
        }
        return object;
      }));
      if (cancelled) {
        modelUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        modelUrlsRef.current = [];
        return;
      }
      setMapName(saved.name);
      setObjects(restored);

      if (cloudMode === 'supabase' && isSupabaseConfigured) {
        unsubscribeMapRef.current = supabaseMaps.subscribeToMap(mapId, (remoteObjects) => {
          setObjects((local) => {
            const next = local.map((o) => {
              const remote = remoteObjects.find((r) => r.id === o.id);
              if (remote) {
                return { ...o, position: remote.position, rotationY: remote.rotationY };
              }
              return o;
            });
            return next;
          });
        });

        const unsubscribeMove = supabaseMaps.subscribeObjectMove(mapId, (objectId, position) => {
          setObjects((local) =>
            local.map((o) => (o.id === objectId ? { ...o, position } : o))
          );
        });
        const originalUnsubscribe = unsubscribeMapRef.current;
        unsubscribeMapRef.current = () => {
          originalUnsubscribe?.();
          unsubscribeMove();
        };
      }
    };

    void loadMap();
    return () => {
      cancelled = true;
      if (unsubscribeMapRef.current) unsubscribeMapRef.current();
      modelUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      modelUrlsRef.current = [];
    };
  }, [mapId, setToast, template, cloudMode]);

  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (!preventClosing || objects.length === 0) return;
    event.preventDefault();
    event.returnValue = 'Você tem alterações não salvas. Tem certeza que deseja sair?';
    return event.returnValue;
  };

  useEffect(() => {
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [preventClosing, objects.length]);

  const addObject = () => {
    const column = objects.length % 5;
    const row = Math.floor(objects.length / 5);
    const object: SceneObject = {
      id: createLocalId(),
      kind: activeTool,
      position: { x: (column - 2) * 2.2, y: 0, z: 2 + row * 2.2 },
      rotationY: 0,
      scale: { x: 1, y: 1, z: 1 },
    };
    setObjects((current) => [...current, object]);
    setPreventClosing(true);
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
      scale: { x: 1, y: 1, z: 1 },
    };
    setObjects((current) => [...current, asset]);
    setPreventClosing(true);
    const label = REAL_ASSETS.find((item) => item.id === assetId)?.name || 'Modelo';
    setToast({ message: `${label} adicionado da biblioteca CC0.`, type: 'success' });
  };

  const handleModelImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setToast({ message: 'Importe um .glb autocontido. Arquivos .gltf com dependências externas não são aceitos nesta versão.', type: 'error' });
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setToast({ message: 'O modelo precisa ter até 30 MB para manter o editor leve.', type: 'error' });
      return;
    }

    try {
      const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const isGlb = bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46;
      const version = new DataView(bytes.buffer).getUint32(4, true);
      if (!isGlb || version !== 2) throw new Error('O arquivo não parece ser um GLB 2.0 válido.');

      const id = createLocalId();
      await saveLocalModel(id, file);
      const url = URL.createObjectURL(file);
      modelUrlsRef.current.push(url);
      const object: SceneObject = {
        id: createLocalId(),
        kind: 'asset',
        assetId: `local:${id}`,
        assetName: file.name.replace(/\.glb$/i, ''),
        assetUrl: url,
        position: { x: 0, y: 0, z: 2 },
        rotationY: 0,
        scale: { x: 1, y: 1, z: 1 },
      };
      setObjects((current) => [...current, object]);
      setPreventClosing(true);
      setToast({ message: `${file.name} importado. Ele fica guardado neste navegador.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      setToast({ message: `Não consegui importar o modelo: ${message}`, type: 'error' });
    }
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
          scale: (() => {
            const requestedScale = item.scale && typeof item.scale === 'object' ? item.scale as Record<string, unknown> : {};
            return {
              x: numberOr(requestedScale.x, 1, 0.5, 3),
              y: numberOr(requestedScale.y, 1, 0.5, 3),
              z: numberOr(requestedScale.z, 1, 0.5, 3),
            };
          })(),
        }];
      });

      if (!imported.length) throw new Error('Não encontrei peças válidas na resposta da IA. Tente outro pedido.');
      setObjects((current) => [...current, ...imported]);
      setPreventClosing(true);
      setToast({ message: `A IA montou um rascunho com ${imported.length} peças. Revise e ajuste antes de salvar.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      setToast({ message: `Não consegui gerar o mapa: ${message}. Verifique o Ollama e o proxy local.`, type: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const exportMap = () => {
    const payload = {
      name: mapName.trim() || 'Meu cenário',
      template,
      objects: objects.map((o) => ({ ...o, assetUrl: undefined })),
      exportedAt: new Date().toISOString(),
      version: 1,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mapName.trim().replace(/\s+/g, '_') || 'mapa'}.forjamapa.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setToast({ message: 'Mapa exportado como arquivo .forjamapa.json', type: 'success' });
  };

  const importMapFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.objects)) throw new Error('Arquivo não contém uma lista de objetos válida.');
      const next: SceneObject[] = parsed.objects.map((o: any) => ({
        ...o,
        id: o.id || createLocalId(),
        assetUrl: undefined,
      }));
      setObjects(next);
      setMapName(parsed.name || file.name.replace(/\.json$/i, ''));
      setTemplate(parsed.template || 'none');
      setPreventClosing(true);
      setToast({ message: `Mapa importado com ${next.length} objetos.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      setToast({ message: `Não consegui importar o mapa: ${message}`, type: 'error' });
    }
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void importMapFile(file);
  };

  const updateObject = (id: string, update: (object: SceneObject) => SceneObject) => {
    setObjects((current) => current.map((object) => object.id === id ? update(object) : object));
    setPreventClosing(true);
  };

  const snap = (value: number) => {
    if (!snapToGrid) return value;
    return Math.round(value / gridSize) * gridSize;
  };

  const moveObject = (id: string, axis: 'x' | 'y' | 'z', delta: number) => {
    updateObject(id, (object) => ({
      ...object,
      position: { ...object.position, [axis]: snap(object.position[axis] + delta) },
    }));
    const updated = objects.find((o) => o.id === id);
    if (updated) broadcastMove(id, updated.position);
  };

  const resizeObject = (id: string, axis: 'x' | 'y' | 'z', value: number) => {
    updateObject(id, (object) => ({
      ...object,
      scale: { x: 1, y: 1, z: 1, ...object.scale, [axis]: value },
    }));
  };

  const broadcastMove = (id: string, position: { x: number; y: number; z: number }) => {
    if (cloudMode === 'supabase' && isSupabaseConfigured && mapId) {
      supabaseMaps.broadcastObjectMove(mapId, id, position);
    }
  };

  const saveMap = async () => {
    const existing = mapId ? localWorkspace.maps.list().find((map) => map.id === mapId) : undefined;
    const mapIdToSave = existing?.id || createLocalId();

    const saved = localWorkspace.maps.save({
      id: mapIdToSave,
      name: mapName.trim() || 'Meu cenário',
      objects: objects.map(({ assetUrl, ...object }) => object),
      updatedAt: new Date().toISOString(),
    });
    setCloudMode('local');

    if (isSupabaseConfigured || cloudMode === 'supabase') {
      try {
        await supabaseMaps.save({
          map: {
            id: mapIdToSave,
            owner_id: 'local',
            room_id: undefined,
            name: mapName.trim() || 'Meu cenário',
            version: 1,
          },
          objects: objects.map(({ assetUrl, ...object }) => object),
        });
        setCloudMode('supabase');
        setToast({
          message: `Mapa salvo na nuvem e neste navegador (${objects.length} objetos).`,
          type: 'success',
        });
      } catch (err) {
        setToast({
          message: `Salvo no navegador. Nuvem indisponível: ${err instanceof Error ? err.message : 'erro desconhecido'}`,
          type: 'error',
        });
      }
    } else {
      setToast({ message: `Mapa salvo neste navegador (${objects.length} objetos).`, type: 'success' });
    }

    if (!mapId) navigate(`/editor/${saved[0].id}`, { replace: true });
  };

  return (
    <div className="relative h-screen overflow-hidden bg-[#0b0c10]">
      <GameScene
        characters={[]}
        objects={objects}
        quality={quality}
        template={template}
        selectedObjectId={selectedObjectId}
        onObjectSelect={setSelectedObjectId}
        onObjectMove={(id, position) => {
          updateObject(id, (object) => ({ ...object, position }));
          broadcastMove(id, position);
          setPreventClosing(true);
        }}
      />

      <div className="absolute inset-0 z-20 pointer-events-none">
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start gap-3 pointer-events-auto">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="glass-btn text-xs">
              <ArrowLeft size={18} /> Voltar
            </button>
            {!mapId && (
              <>
                <div className="flex items-center gap-2">
                  <label className="text-[10px] uppercase text-slate-500 font-medium mb-1 block">Cenário inicial</label>
                  <select
                    value={template}
                    onChange={(e) => {
                      setTemplate(e.target.value as SceneTemplate);
                      setObjects(TEMPLATES.find((t) => t.id === e.target.value)!.objects.map((o) => ({ ...o, id: createLocalId() })));
                      setMapName(TEMPLATES.find((t) => t.id === e.target.value)!.name);
                      setPreventClosing(true);
                    }}
                    className="input-field text-xs w-40"
                  >
                    {TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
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
              </>
            )}
            {mapId && (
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
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/guia-ollama')}
              className="glass-btn text-xs"
              title="Guia de como usar a IA com Ollama"
            >
              <BookOpen size={15} className="mr-1" /> Guia Ollama
            </button>
            <div className="flex items-center gap-1 border-l border-[#1f232a]/40 pl-2">
              <label className="glass-btn text-xs cursor-pointer" title="Importar mapa salvo (.json)">
                <Download size={15} />
                <input type="file" accept=".json,.forjamapa.json" className="sr-only" onChange={handleImportFile} />
              </label>
              <button onClick={exportMap} className="glass-btn text-xs" title="Exportar mapa como arquivo">
                <Upload size={15} />
              </button>
            </div>
            <button onClick={saveMap} className="glass-btn-primary">
              <Save size={18} /> Salvar mapa
            </button>
          </div>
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Grade</h3>
            </div>
            <div className="space-y-2">
              <label className="flex items-center justify-between text-xs text-slate-300">
                <span>Encaixe em grade</span>
                <input
                  type="checkbox"
                  checked={snapToGrid}
                  onChange={() => setSnapToGrid(!snapToGrid)}
                  className="w-4 h-4 rounded bg-[#1a1a1e] border-[#1f232a] text-accent-500 focus:ring-accent-500"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <span>Tamanho</span>
                <select
                  value={gridSize}
                  onChange={(e) => setGridSize(parseFloat(e.target.value))}
                  className="text-xs bg-[#0b0c10] border border-[#1f232a] rounded px-2 py-1 text-slate-200"
                >
                  <option value="0.25">0.25 m</option>
                  <option value="0.5">0.5 m</option>
                  <option value="1">1 m</option>
                </select>
              </label>
            </div>
          </section>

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
            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-accent-500/35 bg-accent-500/5 px-3 py-2.5 text-xs text-accent-200 hover:bg-accent-500/10">
              <input type="file" accept=".glb,model/gltf-binary" className="sr-only" onChange={handleModelImport} />
              <Plus size={14} /> Importar modelo próprio (.glb)
            </label>
            <p className="mt-1 text-[10px] leading-4 text-slate-600">Máximo 30 MB. O arquivo fica neste navegador e pode ser reaberto neste mapa.</p>
          </section>

          <section className="mt-5 border-t border-[#1f232a] pt-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles size={15} className="text-accent-300" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Gerar layout com IA</h3>
            </div>
            <p className="mb-2 text-[11px] leading-4 text-slate-500">O Ollama monta um rascunho com as peças e modelos existentes. Ele <b>não cria malhas 3D novas</b> (é uma IA de texto). Para modelos 3D próprios, importe arquivos .glb abaixo.</p>
            <textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} rows={3} className="input-field text-xs" placeholder="Ex.: salão de mansão abandonada, poltronas ao redor de uma mesa, armário antigo na parede..." />
            <button onClick={generateLayout} disabled={generating || !aiPrompt.trim()} className="glass-btn-primary mt-2 w-full text-xs disabled:cursor-not-allowed disabled:opacity-50">
              <Bot size={15} /> {generating ? 'IA montando layout...' : 'Gerar rascunho'}
            </button>
          </section>

          <section className="mt-5 border-t border-[#1f232a] pt-4">
            <div className="mb-2 flex items-center gap-2">
              <Plus size={15} className="text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Modelos 3D próprios (.glb)</h3>
            </div>
            <p className="mb-2 text-[11px] leading-4 text-slate-500">Para trazer coisas 3D novas ao seu mapa, crie ou baixe modelos .glb (ex: no Blender, Sketchfab, Poly Haven) e importe aqui. Eles ficam salvos neste navegador.</p>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-emerald-500/35 bg-emerald-500/5 px-3 py-2.5 text-xs text-emerald-200 hover:bg-emerald-500/10">
              <input type="file" accept=".glb,model/gltf-binary" className="sr-only" onChange={handleModelImport} />
              <Plus size={14} className="text-emerald-400" /> Importar modelo 3D (.glb)
            </label>
            <p className="mt-1 text-[10px] leading-4 text-slate-600">Máximo 30 MB. Arquivo fica neste navegador e pode ser reaberto neste mapa.</p>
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
                {objects.map((object, index) => {
                  const label = object.kind === 'asset'
                    ? object.assetName || REAL_ASSETS.find((asset) => asset.id === object.assetId)?.name || 'Modelo GLB'
                    : TOOLS.find((tool) => tool.id === object.kind)?.label || object.kind;
                  const scale = object.scale || { x: 1, y: 1, z: 1 };
                  const isSelected = selectedObjectId === object.id;
                  return (
                    <div
                      key={object.id}
                      onClick={() => setSelectedObjectId(object.id)}
                      className={`rounded-lg border p-2 cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-accent-500 bg-accent-500/10'
                          : 'border-[#1f232a] bg-[#0b0c10]/70 hover:border-accent-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-xs ${isSelected ? 'text-accent-300 font-medium' : 'text-slate-300'}`}>
                          {index + 1}. {label}
                        </span>
                        <button aria-label={`Remover ${label}`} onClick={(e) => { e.stopPropagation(); setObjects((current) => current.filter((item) => item.id !== object.id)); if (selectedObjectId === object.id) setSelectedObjectId(null); }} className="p-1 text-slate-500 hover:text-red-400">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1">
                        <button aria-label="Mover X menos" onClick={() => moveObject(object.id, 'x', -0.5)} className="glass-btn p-1"><ChevronLeft size={13} /><span className="text-[9px]">X</span></button>
                        <button aria-label="Mover X mais" onClick={() => moveObject(object.id, 'x', 0.5)} className="glass-btn p-1"><ChevronRight size={13} /><span className="text-[9px]">X</span></button>
                        <button aria-label="Mover Z menos" onClick={() => moveObject(object.id, 'z', -0.5)} className="glass-btn p-1"><ChevronUp size={13} /><span className="text-[9px]">Z</span></button>
                        <button aria-label="Mover Z mais" onClick={() => moveObject(object.id, 'z', 0.5)} className="glass-btn p-1"><ChevronDown size={13} /><span className="text-[9px]">Z</span></button>
                        <button aria-label="Baixar" onClick={() => moveObject(object.id, 'y', -0.25)} className="glass-btn p-1"><ArrowDown size={13} /></button>
                        <button aria-label="Elevar" onClick={() => moveObject(object.id, 'y', 0.25)} className="glass-btn p-1"><ArrowUp size={13} /></button>
                        <button aria-label="Rotacionar 45 graus" onClick={() => updateObject(object.id, (item) => ({ ...item, rotationY: item.rotationY + Math.PI / 4 }))} className="glass-btn col-span-2 p-1"><RotateCw size={13} /><span className="text-[9px]">45°</span></button>
                      </div>
                      <div className="mt-2 space-y-1">
                        {(['x', 'y', 'z'] as const).map((axis) => (
                          <label key={axis} className="grid grid-cols-[12px_1fr_28px] items-center gap-1 text-[9px] uppercase text-slate-500">
                            <span>{axis}</span>
                            <input aria-label={`Escala ${axis.toUpperCase()} de ${label}`} type="range" min="0.25" max="4" step="0.25" value={scale[axis]} onChange={(event) => resizeObject(object.id, axis, Number(event.target.value))} className="h-1 w-full accent-violet-500" />
                            <span className="text-right">{scale[axis].toFixed(2)}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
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
