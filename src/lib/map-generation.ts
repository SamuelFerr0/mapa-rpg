import { createLocalId } from '@/lib/localWorkspace';
import type { SceneObject, SceneObjectKind } from '@/types';
import {
  ALLOWED_MATERIALS,
  ALLOWED_VARIANTS,
  buildGeneratedScene,
  buildProceduralFallback as createProceduralFallback,
  MAX_SCENE_OBJECTS,
} from '@/lib/scene-builder';
import type { SceneEnvironment } from '@/lib/scene-builder';
import { buildArchitecturalScene, classifySceneArchetype } from '@/lib/architectural-blueprints';
import { AIClient } from '@/lib/ai-client';
import { ASSET_CATEGORIES, POLYHAVEN_MODELS } from '@/lib/asset-library';

export type { SceneEnvironment } from '@/lib/scene-builder';

const CATEGORY_LABEL_MAP = new Map(ASSET_CATEGORIES.map((c) => [c.id, c.label]));

export const REAL_ASSETS = POLYHAVEN_MODELS.map((asset) => ({
  id: asset.id,
  name: asset.name,
  group: CATEGORY_LABEL_MAP.get(asset.category) ?? 'Objetos de Cenário',
}));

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
  { variant: 'car', kind: 'furniture', name: 'Carro urbano', group: 'Cidade Moderna' },
  { variant: 'police_car', kind: 'furniture', name: 'Viatura policial', group: 'Cidade Moderna' },
  { variant: 'building_modern', kind: 'furniture', name: 'Prédio comercial', group: 'Cidade Moderna' },
  { variant: 'barricade', kind: 'furniture', name: 'Barricada policial', group: 'Cidade Moderna' },
  { variant: 'dumpster', kind: 'furniture', name: 'Caçamba de lixo', group: 'Cidade Moderna' },
  { variant: 'vending_machine', kind: 'furniture', name: 'Máquina de bebidas', group: 'Cidade Moderna' },
  { variant: 'road_marking', kind: 'furniture', name: 'Faixa de asfalto', group: 'Cidade Moderna' },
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
  { variant: 'streetlight', kind: 'light', name: 'Poste urbano', group: 'Iluminação' },
  { variant: 'ceiling_light', kind: 'light', name: 'Luz de teto', group: 'Iluminação' },
];

const REAL_ASSET_IDS = new Set<string>(REAL_ASSETS.map((asset) => asset.id));
const KINDS: SceneObjectKind[] = [
  'wall', 'door', 'window', 'floor', 'ceiling', 'furniture', 'light', 'vegetation', 'npc', 'asset',
  'wall_module', 'door_module', 'window_module', 'floor_module', 'ceiling_module',
];

export const MAP_SYSTEM_PROMPT = `Você é um arquiteto de dioramas isométricos 3D em corte (estilo Enigma do Medo / Ordem Paranormal / Dungeon Alchemist), não um narrador. Retorne SOMENTE JSON válido, sem Markdown.

Formato:
{
  "environment": {"backgroundColor":"#090c12","fogColor":"#0d1119","ambientColor":"#9ab0c9","timeOfDay":"night|dusk|dawn|day","weather":"clear|rain|fog|snow|storm"},
  "rooms": [
    {"x":0,"z":0,"width":14,"depth":12,"height":3.2,"floorMaterial":"tile","wallMaterial":"plaster","floorColor":"#3b434a","wallColor":"#687178","openings":[{"side":"south","offset":0,"width":1.6,"type":"door"},{"side":"north","offset":-3,"width":2.2,"type":"window"}]},
    {"x":-11,"z":0,"width":8,"depth":12,"height":3.2,"floorMaterial":"tile","wallMaterial":"plaster","floorColor":"#323940","wallColor":"#687178","openings":[{"side":"east","offset":0,"width":1.6,"type":"door"}]}
  ],
  "objects": [{"kind":"furniture","variant":"workbench","material":"metal","color":"#4b555e","position":{"x":0,"y":0,"z":-3},"rotationY":0}]
}

ARQUITETURA E PLANTA BAIXA (ESTILO ORDEM PARANORMAL / ENIGMA DO MEDO):
1. PLANTA MULTI-CÔMODOS ORGANIZADA (INTERIORES):
   - Em vez de jogar objetos soltos num galpão gigante vazio, divida interiores em 2 a 4 cômodos retangulares encostados borda-com-borda (ex.: Sala Principal central em x=0,z=0 width=14 depth=12 + Sala Anexa oeste em x=-11,z=0 width=8 depth=12 + Sala Norte em x=0,z=-10 width=14 depth=8), conectados por portas ("door").
   - As paredes NORTE (z negativo) e OESTE (x negativo) são as paredes altas de fundo do diorama 3/4; encoste nelas estantes, armários, racks, painéis, lareiras, pias e janelas. As paredes SUL e LESTE ficam em corte arquitetônico baixo para visão limpa da câmera.
   - Alinhe TODOS os móveis ortogonalmente (rotationY = 0, 1.5708, 3.1416 ou -1.5708) em zonas funcionais claras:
     * Laboratório/Hospital/Bunker: floorMaterial "tile"|"metal", wallMaterial "plaster"|"metal", luz fria ("lamp" color "#b8e2ff"). Zona de pesquisa (workbench + stool + sink), zona de contenção (lab_tank alinhados em par), zona técnica encostada na parede norte/oeste (server_rack, control_panel, computer + chair, filing_cabinet, locker), enfermaria (stretcher). NUNCA use casa medieval, fogueira, tocha ou barril num laboratório!
     * Mansão/Castelo/Delegacia/Escritório/Biblioteca: floorMaterial "wood"|"marble", wallMaterial "plaster"|"stone". Para mansões e prédios grandes, crie 3 a 5 cômodos conectados por portas (ex.: Hall de Entrada, Biblioteca, Sala de Estar/Jantar, Corredor) — nunca apenas 1 sala isolada. Recepção/estudo (rug central + desk + chair + sofa), paredes norte/oeste forradas de bookshelf, cabinet, filing_cabinet, fireplace, luzes quentes (lamp, candle, lantern).
     * Taverna/Igreja/Cripta: counter + stool + table + chair em grupos simétricos; igreja com fileiras de bench (step z=2.2) voltadas para altar + cross + pillar; cripta com pillar simétricos, coffin, altar e torch nas paredes.
2. CENÁRIOS AO AR LIVRE (VILA, FLORESTA, RUA, CEMITÉRIO, SAÍDA DE CONSTRUÇÃO):
   - NÃO use "rooms" fechadas para a área externa. NUNCA gere um vazio escuro com apenas uma porta!
   - Crie uma base ampla {"kind":"floor","variant":"terrain","material":"grass|dirt|stone","dimensions":{"x":36,"y":0.1,"z":36},"position":{"x":0,"y":0,"z":0}} E uma estrada/caminho central {"kind":"floor","variant":"terrain","material":"dirt|stone","dimensions":{"x":5,"y":0.1,"z":34},"position":{"x":0,"y":0,"z":0}}.
   - Ao sair de uma mansão/casa, inclua a fachada ("house" ou "building_modern") atrás do ponto de saída, árvores ("tree"/"dead_tree"), arbustos ("bush"), rochas ("rock") e postes/lanternas margeando o caminho.
   - Em vilas/ruas: posicione "house" alinhadas nos lados da estrada (ex.: x=-9 e x=9, viradas para a rua com rotationY=1.5708 e -1.5708), cercas ("fence") em linha ("step"), poço/fonte na praça, postes/lanternas margeando o caminho e árvores ("tree"/"dead_tree") apenas na borda externa (|x|>12 ou |z|>12), nunca bloqueando a rua!

REGRAS DE COORDENADAS E GRUPOS:
- Área jogável: x e z entre -28 e 28. SEMPRE use "position.y": 0.
- Deixe x=0, z=3 livre (spawn do jogador) e corredores de 2m entre zonas.
- Use "count" com "step" (fileiras perfeitas de bancos, pilares, racks, cercas, tanques) ou "radius" (cadeiras ao redor de mesa). Evite espalhar móveis internos aleatoriamente.

CAMPOS PERMITIDOS:
- kind: ${KINDS.join('|')}
- variant: ${ALLOWED_VARIANTS.join('|')}
- material: ${ALLOWED_MATERIALS.join('|')}
- color: #RRGGBB; rotationY em radianos; scale entre 0.7 e 2.2.
- Para kind "npc", informe assetName com o nome/papel (ex.: "Cientista-Chefe", "Investigador", "Ocultista", "Vigia").
- assetId apenas para kind "asset": ${REAL_ASSETS.map((asset) => asset.id).join('|')}. NUNCA invente outro assetId.`;

export function parseGeneratedObjects(response: string): SceneObject[] {
  return buildGeneratedScene(response, REAL_ASSET_IDS, createLocalId).objects;
}

export function buildProceduralFallback(description: string, variation = 0): { objects: SceneObject[]; environment: SceneEnvironment } {
  try {
    return buildArchitecturalScene(description, createLocalId, variation);
  } catch {
    return createProceduralFallback(description);
  }
}

const SEMANTIC_PLAN_PROMPT = `Você é um arquiteto de RPG. NÃO calcule coordenadas (x, z).
Responda APENAS um JSON válido descrevendo o plano semântico da cena:
{
  "type": "indoor" | "outdoor",
  "theme": "mansion" | "tavern" | "dungeon" | "forest" | "lab" | "city" | "village",
  "groundMaterial": "grass" | "dirt" | "stone" | "wood" | "tile",
  "rooms": [{"name": "Nome", "role": "hall|library|dining|study|bedroom|corridor|tavern_main|crypt|lab", "width": 10, "depth": 10}],
  "elements": ["house", "tree", "campfire", "well", "barrel"]
}`;

export async function generateMapScene(
  description: string,
  variation = 0,
  mode: 'auto' | 'diorama' | 'continuous_world' = 'auto',
): Promise<{ objects: SceneObject[]; environment: SceneEnvironment }> {
  const trimmedDescription = description.trim();
  if (!trimmedDescription) throw new Error('Descreva o cenário antes de gerar o mapa 3D.');

  const lower = trimmedDescription.toLowerCase();
  const isContinuousWorld =
    mode === 'continuous_world' ||
    (mode === 'auto' && /mundo aberto|mundo cont[ií]nuo|regi[aã]o|vale|treb ciach|prot[oó]tipo/.test(lower));

  if (isContinuousWorld) {
    const { createPilotVillageBlueprint, generateWorldFromBlueprint } = await import('@/lib/world-builder');
    const bp = createPilotVillageBlueprint(2026 + variation);
    const built = generateWorldFromBlueprint(bp);
    return { objects: built.objects, environment: built.environment };
  }

  if (/mans[aã]o.*(g[oó]tica|dois pavimentos|2 pavimentos|por[aã]o|abandonada)/i.test(lower)) {
    const { buildGothicMansionComplex } = await import('@/lib/architecture-archetypes');
    const mansion = buildGothicMansionComplex({
      abandoned: /abandonada/i.test(lower),
      includeBasement: /por[aã]o/i.test(lower) || true,
      floors: 2,
    });
    return {
      objects: mansion.objects,
      environment: { backgroundColor: '#0e1117', fogColor: '#151a24', ambientColor: '#9ab0c9', timeOfDay: 'night', weather: 'fog' },
    };
  }

  if (/casa rural|ch[aá]cara|s[ií]tio|cabana.*varanda/i.test(lower)) {
    const { buildRuralHouseComplex } = await import('@/lib/architecture-archetypes');
    const rural = buildRuralHouseComplex();
    return {
      objects: rural.objects,
      environment: { backgroundColor: '#141d26', fogColor: '#1b2630', ambientColor: '#b5c9d6', timeOfDay: 'day', weather: 'clear' },
    };
  }

  if (/ferraria|casa de ferreiro/i.test(lower)) {
    const { buildSmithyComplex } = await import('@/lib/architecture-archetypes');
    const smithy = buildSmithyComplex();
    return {
      objects: smithy.objects,
      environment: { backgroundColor: '#14100d', fogColor: '#1f1712', ambientColor: '#c9a682', timeOfDay: 'dusk', weather: 'clear' },
    };
  }

  try {
    const { pickRelevantMapExamples } = await import('@/lib/map-examples-catalog');
    const examples = pickRelevantMapExamples(trimmedDescription, 2);
    const aiResponse = await new AIClient().narrate(
      `Crie o plano semântico do mapa para:\n${trimmedDescription}\n\nReferências de estrutura:\n${examples}`,
      undefined,
      SEMANTIC_PLAN_PROMPT,
      true,
      'map',
    );
    const cleaned = aiResponse.replace(/```json|```/gi, '').trim();
    const parsed = JSON.parse(cleaned) as import('@/lib/procedural-layout').SemanticMapPlan;
    if (parsed && (parsed.theme || parsed.type || parsed.rooms?.length)) {
      const { buildSceneFromSemanticPlan } = await import('@/lib/procedural-layout');
      return buildSceneFromSemanticPlan(parsed);
    }
  } catch {
    // Fallback estruturado semântico caso a IA falhe ou esteja offline
  }

  if (/vila|vilarejo|aldeia|viking|n[oó]rdic/.test(lower)) {
    const { buildSemanticGridScene } = await import('@/lib/procedural-layout');
    return buildSemanticGridScene({ theme: 'village', outdoor: true });
  }
  if (/sai|lado de fora|exterior|jardim|floresta|bosque/.test(lower)) {
    const { buildSemanticGridScene } = await import('@/lib/procedural-layout');
    return buildSemanticGridScene({ theme: /floresta|bosque/.test(lower) ? 'forest' : 'mansion', outdoor: true });
  }
  if (/mans[aã]o|casar[aã]o|pal[aá]cio/.test(lower)) {
    const { buildSemanticGridScene } = await import('@/lib/procedural-layout');
    return buildSemanticGridScene({ theme: 'mansion' });
  }

  return buildArchitecturalScene(trimmedDescription, createLocalId, variation);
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
  const roomSize = 10;
  const centerX = Math.max(-23, Math.min(23, Math.round(door.position.x + dirX * (roomSize / 2))));
  const centerZ = Math.max(-23, Math.min(23, Math.round(door.position.z + dirZ * (roomSize / 2))));
  const entrySide = alongX ? (dirX > 0 ? 'west' : 'east') : (dirZ > 0 ? 'north' : 'south');

  const archetype = classifySceneArchetype(contextDescription);
  const isLab = archetype === 'modern_laboratory' || archetype === 'hospital_clinic';
  const isPolice = archetype === 'police_station' || archetype === 'modern_city';
  const isCrypt = archetype === 'crypt_dungeon';

  const annexRoom = {
    x: centerX,
    z: centerZ,
    width: roomSize,
    depth: roomSize,
    height: 3.3,
    floorMaterial: isLab || isPolice ? 'tile' : isCrypt ? 'stone' : 'wood',
    wallMaterial: isLab ? 'metal' : isCrypt ? 'brick' : 'plaster',
    floorColor: isLab ? '#55636d' : isPolice ? '#5c6269' : isCrypt ? '#525456' : '#664c38',
    wallColor: isLab ? '#727e88' : '#78726a',
    openings: [{ side: entrySide, offset: 0, width: 1.6, type: 'opening' }],
  };

  const annexProps = isLab
    ? [
        { kind: 'furniture', variant: 'workbench', material: 'metal', position: { x: centerX, y: 0, z: centerZ - 1.5 }, rotationY: 0 },
        { kind: 'furniture', variant: 'stool', material: 'metal', position: { x: centerX, y: 0, z: centerZ - 0.3 } },
        { kind: 'furniture', variant: 'lab_tank', material: 'glass', color: '#3ce0b5', position: { x: centerX - 3, y: 0, z: centerZ - 3.6 } },
        { kind: 'furniture', variant: 'server_rack', material: 'metal', position: { x: centerX + 3.2, y: 0, z: centerZ - 3.8 } },
        { kind: 'light', variant: 'ceiling_light', color: '#cde8ff', position: { x: centerX, y: 0, z: centerZ } },
      ]
    : isPolice
      ? [
          { kind: 'furniture', variant: 'desk', material: 'wood', position: { x: centerX - 1.8, y: 0, z: centerZ - 1.2 }, rotationY: 0 },
          { kind: 'furniture', variant: 'chair', material: 'metal', position: { x: centerX - 1.8, y: 0, z: centerZ + 0.1 } },
          { kind: 'furniture', variant: 'filing_cabinet', material: 'metal', position: { x: centerX + 3.4, y: 0, z: centerZ - 3.8 } },
          { kind: 'furniture', variant: 'locker', material: 'metal', position: { x: centerX - 3.4, y: 0, z: centerZ - 3.8 } },
          { kind: 'light', variant: 'ceiling_light', color: '#ffe5bf', position: { x: centerX, y: 0, z: centerZ } },
        ]
      : [
          { kind: 'furniture', variant: 'bookshelf', material: 'wood', position: { x: centerX - 3.2, y: 0, z: centerZ - 3.8 } },
          { kind: 'furniture', variant: 'table', material: 'wood', position: { x: centerX, y: 0, z: centerZ - 0.8 } },
          { kind: 'furniture', variant: 'chair', material: 'wood', position: { x: centerX - 1.4, y: 0, z: centerZ - 0.8 } },
          { kind: 'light', variant: 'candle', color: '#ffc97a', position: { x: centerX, y: 0, z: centerZ - 0.8 } },
          { kind: 'light', variant: 'ceiling_light', color: '#ffcb8a', position: { x: centerX, y: 0, z: centerZ } },
        ];

  const addition = buildGeneratedScene(
    JSON.stringify({ rooms: [annexRoom], objects: annexProps }),
    REAL_ASSET_IDS,
    createLocalId,
  ).objects;

  // Remove paredes da nova sala que fechariam a passagem exatamente na porta clicada.
  const filtered = addition.filter((item) => {
    if (item.kind !== 'wall' && item.kind !== 'door') return true;
    const distSq = (item.position.x - door.position.x) ** 2 + (item.position.z - door.position.z) ** 2;
    return distSq > 1.3;
  });

  const merged = [...existingObjects, ...filtered].slice(0, MAX_SCENE_OBJECTS);
  const nextPlayerPosition = {
    x: Math.max(-30, Math.min(30, door.position.x + dirX * 2.2)),
    y: 0,
    z: Math.max(-30, Math.min(30, door.position.z + dirZ * 2.2)),
  };
  return { objects: merged, nextPlayerPosition };
}
