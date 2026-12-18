import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Save, ArrowLeft, Box, TreePine, Building2, Lightbulb, Trash2, RotateCw, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ArrowUp, ArrowDown, Bot, Sparkles, Download, Upload, Search, Layers, ImagePlus } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { GameScene } from '@/components/game/Scene3D';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { getLocalModelUrl, saveLocalModel } from '@/lib/localAssets';
import { getCampaignModelUrl, uploadCampaignModel } from '@/lib/supabaseAssets';
import { generateMapObjects, REAL_ASSETS } from '@/lib/map-generation';
import {
  ASSET_CATEGORIES,
  type AssetCatalogEntry,
  type AssetCategoryId,
  createSceneObjectFromCatalogEntry,
  searchAssetCatalog,
} from '@/lib/asset-library';
import { compileFloorplanIRToScene, type FloorplanCutawayMode, type FloorplanIR } from '@/lib/floorplan-ir';
import {
  buildReferenceSketchPresets,
  extractFloorplanFromImageData,
  extractFloorplanFromImageFile,
  renderFloorplanPreviewDataUrl,
} from '@/lib/sketch-analyzer';
import { aiClient } from '@/lib/ai-client';
import { supabaseMaps } from '@/lib/supabaseMaps';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { SceneObject, SceneObjectKind } from '@/types';

type SceneTemplate = 'none' | 'mansao' | 'porao' | 'igreja' | 'escritorio';
type EditorSidebarTab = 'library' | 'sketch' | 'ai' | 'scene';
const SKETCH_PRESETS = buildReferenceSketchPresets();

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

export default function MapEditor() {
  const navigate = useNavigate();
  const { mapId } = useParams();
  const { setToast, quality } = useStore();
  const [activeTool, setActiveTool] = useState<SceneObjectKind>('wall');
  const [sidebarTab, setSidebarTab] = useState<EditorSidebarTab>('library');
  const [assetCategory, setAssetCategory] = useState<AssetCategoryId | 'all'>('all');
  const [assetSearch, setAssetSearch] = useState('');
  const [sketchIr, setSketchIr] = useState<FloorplanIR | null>(null);
  const [sketchPreviewUrl, setSketchPreviewUrl] = useState<string | null>(null);
  const [sketchScaleMeters, setSketchScaleMeters] = useState(22);
  const [sketchWallMat, setSketchWallMat] = useState<'stone' | 'plaster' | 'wood' | 'brick' | 'metal'>('plaster');
  const [sketchFloorMat, setSketchFloorMat] = useState<'wood' | 'stone' | 'tile' | 'marble' | 'dirt' | 'grass'>('wood');
  const [sketchCutaway, setSketchCutaway] = useState<FloorplanCutawayMode>('diorama');
  const [sketchBusy, setSketchBusy] = useState(false);
  const [sketchError, setSketchError] = useState<string | null>(null);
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

      if (isSupabaseConfigured) {
        try {
          const { map, objects } = await supabaseMaps.get(mapId);
          if (cancelled) return;
          saved = { id: map.id, name: map.name, objects, updatedAt: map.updated_at } as any;
          setCloudMode('supabase');
        } catch (err) {
          if (!saved) {
            if (!cancelled) setToast({ message: 'Não foi possível carregar o mapa da nuvem.', type: 'error' });
            return;
          }
        }
      }

      if (!saved) {
        if (!cancelled) setToast({ message: 'Esse mapa não foi encontrado.', type: 'error' });
        return;
      }

      const restored = await Promise.all((saved.objects || []).map(async (object) => {
        if (object.assetId?.startsWith('local:')) {
          const url = await getLocalModelUrl(object.assetId.slice('local:'.length));
          if (url) modelUrlsRef.current.push(url);
          return { ...object, assetUrl: url || undefined };
        }
        if (object.assetId?.startsWith('storage:')) {
          try {
            const url = await getCampaignModelUrl(object.assetId.slice('storage:'.length));
            return { ...object, assetUrl: url };
          } catch {
            return { ...object, assetUrl: undefined };
          }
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
    };

    void loadMap();
    return () => {
      cancelled = true;
      modelUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      modelUrlsRef.current = [];
    };
  }, [mapId, setToast]);

  useEffect(() => {
    if (!mapId || cloudMode !== 'supabase' || !isSupabaseConfigured) return;

    return supabaseMaps.subscribeToMap(
      mapId,
      (remoteObjects) => {
        setObjects((local) => remoteObjects.map((remote) => {
          const current = local.find((object) => object.id === remote.id);
          return current ? { ...remote, assetUrl: current.assetUrl } : remote;
        }));
      },
      (objectId, position) => {
        setObjects((local) =>
          local.map((object) => (object.id === objectId ? { ...object, position } : object))
        );
      }
    );
  }, [mapId, cloudMode]);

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

  const addCatalogEntry = (entry: AssetCatalogEntry) => {
    const column = objects.length % 5;
    const row = Math.floor(objects.length / 5);
    const created = createSceneObjectFromCatalogEntry(
      entry,
      { x: (column - 2) * 2.2, z: 1.5 + row * 2.2 },
      createLocalId,
      0,
    );
    setObjects((current) => [...current, created]);
    setPreventClosing(true);
    setToast({ message: `${entry.name} adicionado ao mapa.`, type: 'success' });
  };

  const handleSketchUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setSketchBusy(true);
    setSketchError(null);
    try {
      const ir = await extractFloorplanFromImageFile(file, {
        maxGridSize: 60,
        targetLongestMeters: sketchScaleMeters,
      });
      setSketchIr(ir);
      setSketchPreviewUrl(renderFloorplanPreviewDataUrl(ir));
      if (!mapName || mapName === 'Meu cenário') {
        setMapName(file.name.replace(/\.[^.]+$/, '') || 'Planta importada');
      }
      setToast({ message: `Rascunho analisado: ${ir.metrics.roomCount} cômodo(s), ${ir.metrics.doorCount} porta(s).`, type: 'success' });
    } catch (error) {
      setSketchError(error instanceof Error ? error.message : 'Falha ao analisar rascunho.');
    } finally {
      setSketchBusy(false);
    }
  };

  const loadSketchPreset = (presetId: string) => {
    const preset = SKETCH_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSketchError(null);
    const ir = extractFloorplanFromImageData(preset.image, {
      maxGridSize: 60,
      targetLongestMeters: sketchScaleMeters,
    });
    setSketchIr(ir);
    setSketchPreviewUrl(renderFloorplanPreviewDataUrl(ir));
    if (!mapName || mapName === 'Meu cenário') setMapName(preset.name);
  };

  const applySketchToScene = () => {
    if (!sketchIr) return;
    const compiled = compileFloorplanIRToScene(sketchIr, {
      wallMaterial: sketchWallMat,
      floorMaterial: sketchFloorMat,
      cutawayMode: sketchCutaway,
      createId: createLocalId,
    });
    setObjects(compiled.objects);
    setPreventClosing(true);
    setSidebarTab('scene');
    setToast({
      message: `Mapa 3D fiel construído: ${sketchIr.metrics.roomCount} cômodo(s), ${sketchIr.metrics.corridorCount} corredor(es), ${sketchIr.metrics.doorCount} porta(s), ${sketchIr.metrics.objectCount} objeto(s).`,
      type: 'success',
    });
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
      // Mantém uma cópia de emergência para edição offline e envia a versão
      // permanente para o bucket privado da conta.
      await saveLocalModel(id, file);
      const url = URL.createObjectURL(file);
      modelUrlsRef.current.push(url);
      let assetId = `local:${id}`;
      let savedToCloud = false;
      if (isSupabaseConfigured) {
        try {
          const path = await uploadCampaignModel(id, file);
          assetId = `storage:${path}`;
          savedToCloud = true;
        } catch {
          // O objeto continua utilizável localmente e o mapa indicará o modo local.
        }
      }
      const object: SceneObject = {
        id: createLocalId(),
        kind: 'asset',
        assetId,
        assetName: file.name.replace(/\.glb$/i, ''),
        assetUrl: url,
        position: { x: 0, y: 0, z: 2 },
        rotationY: 0,
        scale: { x: 1, y: 1, z: 1 },
      };
      setObjects((current) => [...current, object]);
      setPreventClosing(true);
      setToast({ message: savedToCloud ? `${file.name} importado e salvo no armazenamento privado da sua conta.` : `${file.name} importado apenas neste navegador; o envio à nuvem falhou.`, type: savedToCloud ? 'success' : 'error' });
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
      const imported = await generateMapObjects(aiPrompt.trim());
      setObjects((current) => [...current, ...imported]);
      setPreventClosing(true);
      setToast({ message: `A IA montou um rascunho com ${imported.length} peças. Revise e ajuste antes de salvar.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro inesperado';
      const cloudDetail = aiClient.getLastCloudError();
      const detail = cloudDetail && !message.includes(cloudDetail) ? `${message} (${cloudDetail})` : message;
      setToast({ message: `Não consegui gerar o mapa: ${detail}.`, type: 'error' });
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
        id: createLocalId(),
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
    const current = objects.find((object) => object.id === id);
    if (!current) return;
    const position = { ...current.position, [axis]: snap(current.position[axis] + delta) };
    updateObject(id, (object) => ({ ...object, position }));
    broadcastMove(id, position);
  };

  const resizeObject = (id: string, axis: 'x' | 'y' | 'z', value: number) => {
    updateObject(id, (object) => ({
      ...object,
      scale: { x: 1, y: 1, z: 1, ...object.scale, [axis]: value },
    }));
  };

  const broadcastMove = (id: string, position: { x: number; y: number; z: number }) => {
    if (cloudMode === 'supabase' && isSupabaseConfigured && mapId) {
      void supabaseMaps.broadcastObjectMove(mapId, id, position).catch((error) => {
        console.error('Falha ao sincronizar movimento do objeto:', error);
      });
    }
  };

  const saveMap = async () => {
    const existing = mapId ? localWorkspace.maps.list().find((map) => map.id === mapId) : undefined;
    const mapIdToSave = mapId || existing?.id || createLocalId();

    const saved = localWorkspace.maps.save({
      id: mapIdToSave,
      name: mapName.trim() || 'Meu cenário',
      objects: objects.map(({ assetUrl, ...object }) => object),
      updatedAt: new Date().toISOString(),
    });

    if (isSupabaseConfigured || cloudMode === 'supabase') {
      try {
        await supabaseMaps.save({
          map: {
            id: mapIdToSave,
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
        const message = err instanceof Error
          ? err.message
          : (err as { message?: string } | null)?.message || 'erro desconhecido';
        setToast({
          message: `Salvo no navegador. Nuvem indisponível: ${message}`,
          type: 'error',
        });
      }
    } else {
      setToast({ message: `Mapa salvo neste navegador (${objects.length} objetos).`, type: 'success' });
    }

    if (mapId !== saved[0].id) navigate(`/editor/${saved[0].id}`, { replace: true });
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
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Editor 3D · salvo na sua conta</p>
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
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Editor 3D · salvo na sua conta</p>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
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

        <aside className="pointer-events-auto absolute top-24 left-4 bottom-20 flex w-80 flex-col overflow-hidden rounded-xl border border-[#1f232a]/80 bg-[#121214]/92 shadow-2xl backdrop-blur">
          <div className="grid grid-cols-4 border-b border-[#1f232a] bg-[#0b0c10]/80 p-1 text-[11px] font-medium">
            {([
              ['library', 'Biblioteca'],
              ['sketch', 'Rascunho'],
              ['ai', 'IA / Base'],
              ['scene', `Cena (${objects.length})`],
            ] as const).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSidebarTab(tab)}
                className={`rounded-lg px-1.5 py-2 transition-colors ${
                  sidebarTab === tab
                    ? 'bg-accent-500/20 text-accent-200 ring-1 ring-accent-400/40'
                    : 'text-slate-400 hover:bg-[#1a1a1e] hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {sidebarTab === 'library' && (
              <>
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-slate-500" />
                  <input
                    value={assetSearch}
                    onChange={(event) => setAssetSearch(event.target.value)}
                    placeholder="Buscar móvel, piso, parede, planta..."
                    aria-label="Buscar na biblioteca de elementos"
                    className="input-field w-full py-1.5 pl-8 pr-2.5 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setAssetCategory('all')}
                    className={`rounded px-2 py-1 text-[10px] ${assetCategory === 'all' ? 'bg-accent-500/25 text-accent-200' : 'bg-[#0b0c10] text-slate-400 hover:text-white'}`}
                  >
                    Todos
                  </button>
                  {ASSET_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setAssetCategory(cat.id)}
                      title={cat.description}
                      className={`rounded px-2 py-1 text-[10px] ${assetCategory === cat.id ? 'bg-accent-500/25 text-accent-200' : 'bg-[#0b0c10] text-slate-400 hover:text-white'}`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                  {searchAssetCatalog(assetCategory, assetSearch).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => addCatalogEntry(entry)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#1f232a] bg-[#0b0c10]/65 px-2.5 py-2 text-left text-xs text-slate-300 hover:border-accent-500/40 hover:bg-[#1a1a1e]"
                    >
                      <span className="truncate">{entry.name.replace(/\s*\(3D CC0\)$/, '')}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className={`rounded border px-1 py-0.5 text-[9px] ${
                          entry.source === 'polyhaven_cc0'
                            ? 'border-emerald-800/70 text-emerald-300'
                            : entry.source === 'pbr_surface'
                              ? 'border-sky-800/70 text-sky-300'
                              : 'border-slate-700 text-slate-400'
                        }`}>
                          {entry.source === 'polyhaven_cc0' ? 'CC0' : entry.source === 'pbr_surface' ? 'PBR' : 'Proc'}
                        </span>
                        <Plus size={13} className="text-accent-300" />
                      </span>
                    </button>
                  ))}
                </div>

                <section className="border-t border-[#1f232a] pt-3">
                  <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Peça rápida / Modular</h3>
                  <div className="flex gap-1.5">
                    <select
                      value={activeTool}
                      onChange={(e) => setActiveTool(e.target.value as SceneObjectKind)}
                      className="input-field min-w-0 flex-1 px-2 py-1.5 text-xs"
                      aria-label="Primitiva rápida"
                    >
                      {TOOLS.map((tool) => (
                        <option key={tool.id} value={tool.id}>{tool.label}</option>
                      ))}
                    </select>
                    <button type="button" onClick={addObject} className="glass-btn-primary px-2.5" aria-label="Adicionar peça rápida">
                      <Plus size={14} />
                    </button>
                  </div>
                </section>

                <section className="border-t border-[#1f232a] pt-3">
                  <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Modelo 3D próprio (.glb)</h3>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-emerald-500/35 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/10">
                    <input type="file" accept=".glb,model/gltf-binary" className="sr-only" onChange={handleModelImport} />
                    <Plus size={14} className="text-emerald-400" /> Importar arquivo .glb (até 30 MB)
                  </label>
                </section>
              </>
            )}

            {sidebarTab === 'sketch' && (
              <div className="space-y-3">
                <div className="rounded-lg border border-[#1f232a] bg-[#0b0c10]/70 p-2.5 text-[11px] leading-4 text-slate-400">
                  <p className="font-semibold text-slate-200">Rascunho → IR Espacial → Mapa 3D Fiel</p>
                  <p className="mt-1">Preserva proporções, paredes, divisórias, portas, janelas e objetos marcados sem inventar móveis extras.</p>
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-accent-500/45 bg-accent-500/10 px-3 py-2.5 text-xs text-accent-200 hover:bg-accent-500/15">
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => void handleSketchUpload(e)} />
                  <ImagePlus size={15} /> {sketchBusy ? 'Analisando planta...' : 'Enviar rascunho de planta (PNG/JPG)'}
                </label>

                <div className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Plantas de referência (teste rápido)</p>
                  <div className="grid gap-1">
                    {SKETCH_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => loadSketchPreset(preset.id)}
                        className="rounded-lg border border-[#1f232a] bg-[#0b0c10]/60 px-2.5 py-1.5 text-left text-[11px] text-slate-300 hover:border-accent-500/40"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {sketchError && <p className="text-[11px] text-red-300">{sketchError}</p>}

                {sketchIr && (
                  <div className="space-y-2.5 rounded-lg border border-[#1f232a] bg-[#0b0c10]/80 p-2.5">
                    {sketchPreviewUrl && (
                      <img src={sketchPreviewUrl} alt="Prévia da planta analisada" className="mx-auto max-h-40 rounded border border-[#1f232a] object-contain" />
                    )}
                    <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.roomCount}</b><span className="block text-slate-500">Cômodos</span></div>
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.corridorCount}</b><span className="block text-slate-500">Corredor</span></div>
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.partitionWallCount}</b><span className="block text-slate-500">Divisórias</span></div>
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.doorCount}</b><span className="block text-slate-500">Portas</span></div>
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.windowCount}</b><span className="block text-slate-500">Janelas</span></div>
                      <div className="rounded bg-[#16181e] p-1"><b>{sketchIr.metrics.objectCount}</b><span className="block text-slate-500">Objetos</span></div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <label className="text-slate-400">
                        Escala ({sketchScaleMeters}m)
                        <input type="range" min="14" max="36" step="2" value={sketchScaleMeters} onChange={(e) => setSketchScaleMeters(Number(e.target.value))} className="mt-1 w-full accent-amber-500" />
                      </label>
                      <label className="text-slate-400">
                        Corte
                        <select value={sketchCutaway} onChange={(e) => setSketchCutaway(e.target.value as FloorplanCutawayMode)} className="input-field mt-1 px-1.5 py-1 text-[10px]">
                          <option value="diorama">Diorama 3/4</option>
                          <option value="full">Paredes altas</option>
                          <option value="low">Corte baixo</option>
                        </select>
                      </label>
                      <label className="text-slate-400">
                        Paredes
                        <select value={sketchWallMat} onChange={(e) => setSketchWallMat(e.target.value as typeof sketchWallMat)} className="input-field mt-1 px-1.5 py-1 text-[10px]">
                          <option value="plaster">Alvenaria / Reboco</option>
                          <option value="stone">Pedra</option>
                          <option value="brick">Tijolos</option>
                          <option value="wood">Madeira</option>
                          <option value="metal">Metal</option>
                        </select>
                      </label>
                      <label className="text-slate-400">
                        Piso
                        <select value={sketchFloorMat} onChange={(e) => setSketchFloorMat(e.target.value as typeof sketchFloorMat)} className="input-field mt-1 px-1.5 py-1 text-[10px]">
                          <option value="wood">Madeira</option>
                          <option value="stone">Pedra</option>
                          <option value="tile">Concreto / Azulejo</option>
                          <option value="marble">Mármore / Asfalto</option>
                          <option value="dirt">Terra</option>
                          <option value="grass">Grama</option>
                        </select>
                      </label>
                    </div>

                    <button type="button" onClick={applySketchToScene} className="glass-btn-primary w-full py-2 text-xs">
                      <Layers size={14} /> Construir Mapa 3D Fiel
                    </button>
                  </div>
                )}
              </div>
            )}

            {sidebarTab === 'ai' && (
              <div className="space-y-4">
                <section>
                  <div className="mb-2 flex items-center gap-2">
                    <Sparkles size={15} className="text-accent-300" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Gerar layout por texto</h3>
                  </div>
                  <p className="mb-2 text-[11px] leading-4 text-slate-500">Descreva o ambiente para o motor arquitetônico adicionar salas, paredes e mobiliário organizado.</p>
                  <textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} rows={3} className="input-field text-xs" placeholder="Ex.: salão de mansão abandonada, poltronas ao redor de uma mesa..." />
                  <button onClick={generateLayout} disabled={generating || !aiPrompt.trim()} className="glass-btn-primary mt-2 w-full text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    <Bot size={15} /> {generating ? 'Montando layout...' : 'Gerar cenário'}
                  </button>
                </section>

                <section className="border-t border-[#1f232a] pt-3">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Modelos base</h3>
                  <select
                    value={template}
                    onChange={(e) => {
                      const nextId = e.target.value as SceneTemplate;
                      const found = TEMPLATES.find((t) => t.id === nextId)!;
                      setTemplate(nextId);
                      setObjects(found.objects.map((o) => ({ ...o, id: createLocalId() })));
                      setMapName(found.name);
                      setPreventClosing(true);
                    }}
                    className="input-field w-full text-xs"
                  >
                    {TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </section>

                <section className="space-y-2 border-t border-[#1f232a] pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Grade</h3>
                  <label className="flex items-center justify-between text-xs text-slate-300">
                    <span>Encaixe em grade</span>
                    <input type="checkbox" checked={snapToGrid} onChange={() => setSnapToGrid(!snapToGrid)} className="h-4 w-4 accent-amber-500" />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Passo</span>
                    <select value={gridSize} onChange={(e) => setGridSize(parseFloat(e.target.value))} className="rounded border border-[#1f232a] bg-[#0b0c10] px-2 py-1 text-xs text-slate-200">
                      <option value="0.25">0.25 m</option>
                      <option value="0.5">0.5 m</option>
                      <option value="1">1 m</option>
                    </select>
                  </label>
                </section>
              </div>
            )}

            {sidebarTab === 'scene' && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Objetos na cena</h3>
                  <span className="text-xs text-slate-500">{objects.length}</span>
                </div>
                {objects.length === 0 ? (
                  <p className="text-xs leading-relaxed text-slate-500">Nenhum objeto ainda. Use a aba Biblioteca ou Rascunho para começar.</p>
                ) : (
                  <div className="space-y-2">
                    {objects.map((object, index) => {
                      const label = object.kind === 'asset'
                        ? object.assetName || REAL_ASSETS.find((asset) => asset.id === object.assetId)?.name || 'Modelo GLB'
                        : object.assetName || object.variant || TOOLS.find((tool) => tool.id === object.kind)?.label || object.kind;
                      const scale = object.scale || { x: 1, y: 1, z: 1 };
                      const isSelected = selectedObjectId === object.id;
                      return (
                        <div
                          key={object.id}
                          onClick={() => setSelectedObjectId(object.id)}
                          className={`cursor-pointer rounded-lg border p-2 transition-colors ${
                            isSelected
                              ? 'border-accent-500 bg-accent-500/10'
                              : 'border-[#1f232a] bg-[#0b0c10]/70 hover:border-accent-500/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate text-xs ${isSelected ? 'font-medium text-accent-300' : 'text-slate-300'}`}>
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
