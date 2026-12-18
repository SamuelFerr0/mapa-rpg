import { createLocalId } from '@/lib/localWorkspace';
import { aiClient } from '@/lib/ai-client';
import type { SceneObject, SceneObjectKind } from '@/types';
import {
  ALLOWED_MATERIALS,
  ALLOWED_VARIANTS,
  buildGeneratedScene,
  buildProceduralFallback as createProceduralFallback,
  MAX_SCENE_OBJECTS,
} from '@/lib/scene-builder';
import type { SceneEnvironment } from '@/lib/scene-builder';

export type { SceneEnvironment } from '@/lib/scene-builder';

export const REAL_ASSETS = [
  { id: 'ArmChair_01', name: 'Poltrona vitoriana', group: 'Móveis' },
  { id: 'GothicCabinet_01', name: 'Armário gótico', group: 'Móveis' },
  { id: 'WoodenTable_01', name: 'Mesa de madeira', group: 'Móveis' },
  { id: 'Lantern_01', name: 'Lanterna antiga', group: 'Iluminação' },
  { id: 'Chandelier_02', name: 'Lustre antigo', group: 'Iluminação' },
] as const;

export const PROCEDURAL_ASSETS: Array<{ variant: string; kind: SceneObjectKind; name: string; group: string }> = [
  { variant: 'table', kind: 'furniture', name: 'Mesa', group: 'Mobiliário' },
  { variant: 'chair', kind: 'furniture', name: 'Cadeira', group: 'Mobiliário' },
  { variant: 'sofa', kind: 'furniture', name: 'Sofá', group: 'Mobiliário' },
  { variant: 'bed', kind: 'furniture', name: 'Cama', group: 'Mobiliário' },
  { variant: 'desk', kind: 'furniture', name: 'Escrivaninha', group: 'Mobiliário' },
  { variant: 'bench', kind: 'furniture', name: 'Banco', group: 'Mobiliário' },
  { variant: 'bookshelf', kind: 'furniture', name: 'Estante de livros', group: 'Mobiliário' },
  { variant: 'shelf', kind: 'furniture', name: 'Prateleira', group: 'Mobiliário' },
  { variant: 'cabinet', kind: 'furniture', name: 'Armário', group: 'Mobiliário' },
  { variant: 'chest', kind: 'furniture', name: 'Baú', group: 'Mobiliário' },
  { variant: 'barrel', kind: 'furniture', name: 'Barril', group: 'Mobiliário' },
  { variant: 'crate', kind: 'furniture', name: 'Caixa', group: 'Mobiliário' },
  { variant: 'rug', kind: 'furniture', name: 'Tapete', group: 'Decoração' },
  { variant: 'altar', kind: 'furniture', name: 'Altar', group: 'Decoração' },
  { variant: 'statue', kind: 'furniture', name: 'Estátua', group: 'Decoração' },
  { variant: 'pillar', kind: 'furniture', name: 'Pilar', group: 'Arquitetura' },
  { variant: 'stairs', kind: 'furniture', name: 'Escada', group: 'Arquitetura' },
  { variant: 'fence', kind: 'furniture', name: 'Cerca', group: 'Arquitetura' },
  { variant: 'fountain', kind: 'furniture', name: 'Fonte', group: 'Arquitetura' },
  { variant: 'well', kind: 'furniture', name: 'Poço', group: 'Arquitetura' },
  { variant: 'gravestone', kind: 'furniture', name: 'Lápide', group: 'Decoração' },
  { variant: 'ruin', kind: 'furniture', name: 'Ruína', group: 'Arquitetura' },
  { variant: 'market_stall', kind: 'furniture', name: 'Barraca de mercado', group: 'Decoração' },
  { variant: 'anvil', kind: 'furniture', name: 'Bigorna', group: 'Oficina' },
  { variant: 'cauldron', kind: 'furniture', name: 'Caldeirão', group: 'Oficina' },
  { variant: 'tent', kind: 'furniture', name: 'Tenda', group: 'Acampamento' },
  { variant: 'sign', kind: 'furniture', name: 'Placa', group: 'Decoração' },
  { variant: 'debris', kind: 'furniture', name: 'Escombros', group: 'Decoração' },
  { variant: 'tree', kind: 'vegetation', name: 'Árvore', group: 'Natureza' },
  { variant: 'dead_tree', kind: 'vegetation', name: 'Árvore morta', group: 'Natureza' },
  { variant: 'bush', kind: 'vegetation', name: 'Arbusto', group: 'Natureza' },
  { variant: 'rock', kind: 'vegetation', name: 'Rocha', group: 'Natureza' },
  { variant: 'flower', kind: 'vegetation', name: 'Flores', group: 'Natureza' },
  { variant: 'mushroom', kind: 'vegetation', name: 'Cogumelos', group: 'Natureza' },
  { variant: 'candle', kind: 'light', name: 'Vela', group: 'Iluminação' },
  { variant: 'lamp', kind: 'light', name: 'Luminária', group: 'Iluminação' },
  { variant: 'lantern', kind: 'light', name: 'Lanterna', group: 'Iluminação' },
  { variant: 'torch', kind: 'light', name: 'Tocha', group: 'Iluminação' },
  { variant: 'campfire', kind: 'light', name: 'Fogueira', group: 'Iluminação' },
];

const REAL_ASSET_IDS = new Set<string>(REAL_ASSETS.map((asset) => asset.id));
const KINDS: SceneObjectKind[] = [
  'wall', 'door', 'window', 'floor', 'ceiling', 'furniture', 'light', 'vegetation', 'npc', 'asset',
  'wall_module', 'door_module', 'window_module', 'floor_module', 'ceiling_module',
];

const MAP_SYSTEM_PROMPT = `Você é um cenógrafo de dioramas 3D sombrios para RPG de mesa (estilo Ordem Paranormal / A Vigília), não um narrador. Retorne SOMENTE JSON válido, sem Markdown nem explicações. O resultado será convertido diretamente em geometria Three.js.

Prefira o formato de alto nível:
{
  "environment": {"backgroundColor":"#0e1117","fogColor":"#121620","ambientColor":"#9ab0c9","timeOfDay":"night|dusk|dawn|day","weather":"clear|rain|fog|snow|storm"},
  "rooms": [{"x":0,"z":0,"width":12,"depth":10,"height":3,"floorMaterial":"wood","wallMaterial":"stone","floorColor":"#4f3a29","wallColor":"#5e544a","openings":[{"side":"south","offset":0,"width":1.4,"type":"door|opening|window"}]}],
  "objects": [{"kind":"furniture","variant":"table","material":"wood","color":"#5a3e28","dimensions":{"x":1.8,"y":1,"z":1.1},"position":{"x":0,"y":0,"z":-1},"rotationY":0,"scale":{"x":1,"y":1,"z":1}}]
}

"rooms" descreve retângulos: x/z são o centro, width é o tamanho em x e depth em z. O construtor criará pisos e paredes automaticamente. Em openings, side é north/south/east/west, offset é a distância ao centro da parede, width é a largura e type door cria uma porta, opening deixa passagem livre e window cria uma janela. Também é possível usar "doors" com o mesmo formato das aberturas. Não duplique em objects os pisos e paredes das salas. Use objects para mobília, decoração, vegetação, NPCs, modelos e iluminação. Se não conseguir planejar rooms, retorne somente environment e uma lista plana objects completa, incluindo piso e limites.

Campos de objects: kind (${KINDS.join('|')}); variant (${ALLOWED_VARIANTS.join('|')}); material (${ALLOWED_MATERIALS.join('|')}); color hexadecimal #RRGGBB; dimensions/position/scale com x,y,z; rotationY em radianos. assetId é obrigatório apenas para kind asset e assetName é opcional (para kind npc, use assetName com o nome/papel do NPC, ex.: "Taverneiro", "Ocultista", "Vigia"). IDs de modelos permitidos: ${REAL_ASSETS.map((asset) => asset.id).join('|')}. NUNCA invente outro assetId. Use kind furniture para móveis e construções como sofa, desk, bench, rug, cabinet, shelf, stairs, fence, fountain, well, gravestone, ruin, market_stall, anvil, cauldron, tent, sign e debris; vegetation para tree, bush, rock, dead_tree, flower e mushroom; light para candle, lamp, campfire, torch e lantern; npc para personagens/criaturas presentes na cena (renderizados como standees 2D ilustrados).

Crie um diorama rico, sombrio e explorável (normalmente 22 a 55 peças bem agrupadas): combine tapetes sob mesas e cadeiras, estantes/armários/barris encostados às paredes, pilares ou detalhes externos quando fizer sentido, e várias luzes quentes pontuais (candle, torch, lantern, campfire) para contrastar com o fundo escuro. O limite final é ${MAX_SCENE_OBJECTS} objetos, incluindo a geometria derivada das salas. Use metros: posições x/z entre -11 e 11, y entre 0 e 4, dimensões positivas de no máximo 20 e escala entre 0.5 e 3. Deixe livres uma área de pelo menos 1 metro ao redor do ponto inicial x=0,z=3 e uma rota de circulação. Pisos podem ocupar essa área. Distribua salas sem sobreposições acidentais, conecte-as por aberturas e inclua iluminação quente sempre que houver ambiente interno ou noturno.`;

export function parseGeneratedObjects(response: string): SceneObject[] {
  return buildGeneratedScene(response, REAL_ASSET_IDS, createLocalId).objects;
}

export function buildProceduralFallback(description: string): { objects: SceneObject[]; environment: SceneEnvironment } {
  return createProceduralFallback(description);
}

export async function generateMapScene(description: string): Promise<{ objects: SceneObject[]; environment: SceneEnvironment }> {
  const trimmedDescription = description.trim();
  if (!trimmedDescription) throw new Error('Descreva o cenário antes de gerar o mapa 3D.');
  const response = await aiClient.narrate(
    `Crie a geometria 3D jogável para este cenário de RPG. Descrição: ${trimmedDescription.slice(0, 4000)}`,
    undefined,
    MAP_SYSTEM_PROMPT,
    true,
    'map'
  );
  return buildGeneratedScene(response, REAL_ASSET_IDS, createLocalId);
}

export async function generateMapObjects(description: string): Promise<SceneObject[]> {
  const scene = await generateMapScene(description);
  return scene.objects;
}
