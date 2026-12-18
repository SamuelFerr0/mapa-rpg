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
  { variant: 'counter', kind: 'furniture', name: 'Balcão', group: 'Mobiliário' },
  { variant: 'fireplace', kind: 'furniture', name: 'Lareira', group: 'Arquitetura' },
  { variant: 'coffin', kind: 'furniture', name: 'Caixão', group: 'Decoração' },
  { variant: 'cart', kind: 'furniture', name: 'Carroça', group: 'Acampamento' },
  { variant: 'house', kind: 'furniture', name: 'Casa medieval', group: 'Arquitetura' },
  { variant: 'cross', kind: 'furniture', name: 'Cruz celta', group: 'Decoração' },
  { variant: 'lab_tank', kind: 'furniture', name: 'Tanque de contenção', group: 'Laboratório' },
  { variant: 'workbench', kind: 'furniture', name: 'Bancada de laboratório', group: 'Laboratório' },
  { variant: 'computer', kind: 'furniture', name: 'Estação de computador', group: 'Laboratório' },
  { variant: 'server_rack', kind: 'furniture', name: 'Rack de servidores', group: 'Laboratório' },
  { variant: 'stretcher', kind: 'furniture', name: 'Maca médica', group: 'Laboratório' },
  { variant: 'filing_cabinet', kind: 'furniture', name: 'Arquivo de aço', group: 'Investigação' },
  { variant: 'locker', kind: 'furniture', name: 'Armário metálico', group: 'Investigação' },
  { variant: 'control_panel', kind: 'furniture', name: 'Painel de controle', group: 'Laboratório' },
  { variant: 'stool', kind: 'furniture', name: 'Banqueta', group: 'Mobiliário' },
  { variant: 'sink', kind: 'furniture', name: 'Pia metálica', group: 'Laboratório' },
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

const MAP_SYSTEM_PROMPT = `Você é um cenógrafo fiel de dioramas 3D para RPG de mesa (estilo Ordem Paranormal / A Vigília), não um narrador. Retorne SOMENTE JSON válido, sem Markdown nem explicações.

Formato:
{
  "environment": {"backgroundColor":"#0e1117","fogColor":"#121620","ambientColor":"#9ab0c9","timeOfDay":"night|dusk|dawn|day","weather":"clear|rain|fog|snow|storm"},
  "rooms": [{"x":0,"z":0,"width":18,"depth":16,"height":3.4,"floorMaterial":"wood","wallMaterial":"stone","floorColor":"#4f3a29","wallColor":"#5e544a","openings":[{"side":"south","offset":0,"width":1.6,"type":"door|opening|window"}]}],
  "objects": [{"kind":"furniture","variant":"table","material":"wood","color":"#5a3e28","position":{"x":0,"y":0,"z":-2},"rotationY":0}]
}

REGRAS DE FIDELIDADE (OBRIGATÓRIO):
1. Construa EXATAMENTE o local e todos os elementos pedidos na descrição, respeitando a época e o gênero do cenário:
   - Cenário moderno/científico/investigação (laboratório, hospital, clínica, bunker, escritório, delegacia): use "rooms" com floorMaterial "tile"|"metal", wallMaterial "plaster"|"metal"|"tile", luz fria ("lamp" com color "#b8e2ff") e objetos compatíveis (lab_tank, workbench, computer, server_rack, stretcher, filing_cabinet, locker, control_panel, sink, stool, desk, chair, shelf). NUNCA coloque fogueira, tocha, barril de madeira ou casa medieval dentro de um laboratório!
   - Cenário ao ar livre (floresta, vila, rua, cemitério, praça): NÃO feche o cenário com paredes de sala; use piso amplo (ex.: {"kind":"floor","variant":"terrain","material":"grass|dirt|stone","dimensions":{"x":38,"y":0.1,"z":38},"position":{"x":0,"y":0,"z":0}}) e distribua house, tree, dead_tree, fence, cart, well, gravestone, cross, campfire, lantern, torch.
   - Interior medieval/gótico (taverna, igreja, mansão, biblioteca, cripta): use "rooms" amplas (16x14 até 26x22) conectadas por openings com mobília fiel ao tema (counter + barrel + fireplace na taverna; altar + bench + cross + candle na igreja; bookshelf + desk + sofa + rug na biblioteca/mansão; coffin + altar + pillar + torch na cripta).
2. NUNCA invente objetos que contradigam o pedido e NUNCA deixe elementos importantes descritos pelo usuário de fora.

TAMANHO, ALINHAMENTO E GRUPOS:
- Área jogável: x e z entre -30 e 30 (até 60m x 60m). Salas podem ter width/depth até 50.
- SEMPRE use "position.y": 0 (todos os objetos têm origem no chão; velas colocadas sobre uma mesa, altar ou balcão são apoiadas automaticamente no tampo).
- ORGANIZAÇÃO ESPACIAL: Encoste armários/estantes/bancadas/racks/arquivos nas paredes (deixando 1m livre de portas), centralize tapetes/mesas/fogueiras no meio com pelo menos 1.5m entre móveis, alinhe cadeiras ao redor de mesas e posicione luzes nos cantos ou sobre mesas. Nunca empilhe objetos no mesmo ponto.
- Mantenha livre um raio de 1m ao redor de x=0,z=3 (onde o jogador nasce) e deixe corredores de circulação.
- Para preencher áreas grandes sem gastar muitos objetos no JSON, você pode usar "count" (2 a 40) em qualquer item de objects:
  * Floresta/cemitério/vila: {"kind":"vegetation","variant":"tree","material":"wood","count":20,"area":{"x":0,"z":0,"width":36,"depth":36}}
  * Fileiras (bancos de igreja, pilares, cercas): {"kind":"furniture","variant":"bench","material":"wood","count":5,"position":{"x":-3.5,"y":0,"z":-7},"step":{"x":0,"z":2.2}}
  * Círculo (cadeiras ao redor de mesa/fogueira): {"kind":"furniture","variant":"chair","material":"wood","count":6,"position":{"x":0,"y":0,"z":-2},"radius":1.9}

CAMPOS PERMITIDOS:
- kind: ${KINDS.join('|')}
- variant: ${ALLOWED_VARIANTS.join('|')}
- material: ${ALLOWED_MATERIALS.join('|')}
- color: #RRGGBB; rotationY em radianos; scale entre 0.5 e 3.
- Para kind "npc", informe assetName com o nome/papel (ex.: "Taverneiro", "Druida", "Cultista", "Vigia").
- assetId apenas para kind "asset": ${REAL_ASSETS.map((asset) => asset.id).join('|')}. NUNCA invente outro assetId.
- Inclua várias luzes quentes pontuais (candle, torch, lantern, campfire) para criar o clima sombrio de diorama, com até ${MAX_SCENE_OBJECTS} objetos finais após expansão de grupos.`;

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
    `Crie um diorama 3D amplo, realista e fiel a esta descrição. Construa apenas o que faz sentido com o pedido, com x/z entre -30 e 30 e position.y=0.\n\nDescrição da cena:\n${trimmedDescription.slice(0, 4000)}`,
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

/**
 * Estende um mapa existente criando um novo cômodo conectado além de uma porta clicada.
 */
export async function extendMapFromDoor(
  existingObjects: SceneObject[],
  door: SceneObject,
  playerPosition: { x: number; y: number; z: number },
  contextDescription: string,
): Promise<{ objects: SceneObject[]; nextPlayerPosition: { x: number; y: number; z: number } }> {
  const alongX = Math.abs(Math.sin(door.rotationY)) > 0.5;
  const dirX = alongX ? (door.position.x >= playerPosition.x ? 1 : -1) : 0;
  const dirZ = alongX ? 0 : (door.position.z >= playerPosition.z ? 1 : -1);
  const roomSize = 12;
  const centerX = Math.max(-22, Math.min(22, Math.round(door.position.x + dirX * (roomSize / 2))));
  const centerZ = Math.max(-22, Math.min(22, Math.round(door.position.z + dirZ * (roomSize / 2))));
  const entrySide = alongX ? (dirX > 0 ? 'west' : 'east') : (dirZ > 0 ? 'north' : 'south');

  let addition: SceneObject[] = [];
  try {
    const response = await aiClient.narrate(
      `Crie APENAS um novo cômodo conectado além da porta em (${door.position.x.toFixed(1)}, ${door.position.z.toFixed(1)}). ` +
      `Use 1 sala em "rooms" centrada em x=${centerX}, z=${centerZ}, width=${roomSize}, depth=${roomSize}, com uma abertura type "opening" no lado "${entrySide}" para conectar à porta existente, e 6 a 14 objetos temáticos dentro dessa área (x entre ${centerX - 5} e ${centerX + 5}, z entre ${centerZ - 5} e ${centerZ + 5}, position.y=0).\n\nContexto:\n${contextDescription.slice(0, 1500)}`,
      undefined,
      MAP_SYSTEM_PROMPT,
      true,
      'map',
    );
    addition = buildGeneratedScene(response, REAL_ASSET_IDS, createLocalId).objects;
  } catch {
    const fallback = createProceduralFallback(contextDescription);
    addition = fallback.objects
      .filter((item) => item.kind !== 'door')
      .slice(0, 14)
      .map((item) => ({
        ...item,
        id: createLocalId(),
        position: {
          x: Math.max(-30, Math.min(30, item.position.x * 0.5 + centerX)),
          y: item.position.y,
          z: Math.max(-30, Math.min(30, item.position.z * 0.5 + centerZ)),
        },
      }));
  }

  // Remove paredes da nova sala que fechariam a passagem exatamente na porta clicada.
  const filtered = addition.filter((item) => {
    if (item.kind !== 'wall' && item.kind !== 'door') return true;
    const distSq = (item.position.x - door.position.x) ** 2 + (item.position.z - door.position.z) ** 2;
    return distSq > 1.2;
  });

  const merged = [...existingObjects, ...filtered].slice(0, MAX_SCENE_OBJECTS);
  const nextPlayerPosition = {
    x: Math.max(-30, Math.min(30, door.position.x + dirX * 2.2)),
    y: 0,
    z: Math.max(-30, Math.min(30, door.position.z + dirZ * 2.2)),
  };
  return { objects: merged, nextPlayerPosition };
}
