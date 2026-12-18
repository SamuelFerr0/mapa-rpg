import type { SceneObject, SceneObjectKind } from '@/types';

export type AssetCategoryId =
  | 'furniture'
  | 'floors'
  | 'walls'
  | 'openings'
  | 'lighting'
  | 'decoration'
  | 'vegetation'
  | 'scenario_props';

export interface AssetCategoryMeta {
  id: AssetCategoryId;
  label: string;
  description: string;
}

export type BiomeType = 'forest' | 'tavern' | 'dungeon' | 'urban' | 'mansion' | 'ruins' | 'lab';

export interface AssetCatalogEntry {
  id: string;
  name: string;
  category: AssetCategoryId;
  source: 'polyhaven_cc0' | 'pbr_surface' | 'procedural';
  license: 'CC0-1.0' | 'Interno';
  kind: SceneObjectKind;
  variant?: string;
  assetId?: string;
  material?: string;
  defaultColor?: string;
  dimensions?: { x: number; y: number; z: number };
  fitHeight?: number;
  maxFootprint?: number;
  recommendedScale?: number;
  pivot?: 'bottom_center' | 'center';
  orientation?: 'front_z' | 'omni';
  collider?: 'box' | 'cylinder' | 'none';
  biomes?: BiomeType[];
  usage?: string;
  interactive?: boolean;
  defaultY?: number;
  tags: string[];
}

export const ASSET_CATEGORIES: AssetCategoryMeta[] = [
  { id: 'furniture', label: 'Mobília', description: 'Mesas, cadeiras, poltronas, camas, armários, sofás e estantes.' },
  { id: 'floors', label: 'Pisos', description: 'Madeira, pedra, asfalto/concreto, terra, grama, azulejo e mármore.' },
  { id: 'walls', label: 'Paredes', description: 'Alvenaria, pedra, reboco, madeira, metal e divisórias internas.' },
  { id: 'openings', label: 'Portas e Janelas', description: 'Portas interativas, batentes e janelas translúcidas.' },
  { id: 'lighting', label: 'Iluminação', description: 'Lustres, lanternas, postes urbanos, velas e luminárias.' },
  { id: 'decoration', label: 'Decoração', description: 'Tapetes, altares, estátuas, lápides, placas e quadros.' },
  { id: 'vegetation', label: 'Vegetação', description: 'Árvores, troncos secos, samambaias, arbustos, rochas e musgo.' },
  { id: 'scenario_props', label: 'Objetos de Cenário', description: 'Barris, caixotes, lixeiras, equipamentos de laboratório e veículos.' },
];

export interface PolyHavenModelMeta {
  id: string;
  name: string;
  category: AssetCategoryId;
  fitHeight: number;
  defaultY?: number;
  dimensions: { x: number; y: number; z: number };
  tags: string[];
}

/** Todos os 20 modelos 3D CC0 locais em /public/assets/polyhaven/models/<id>/<id>_1k.gltf */
export const POLYHAVEN_MODELS: PolyHavenModelMeta[] = [
  { id: 'ArmChair_01', name: 'Poltrona vitoriana', category: 'furniture', fitHeight: 0.98, dimensions: { x: 0.95, y: 0.98, z: 0.9 }, tags: ['poltrona', 'sala', 'mansao', 'tecido'] },
  { id: 'bar_chair_round_01', name: 'Banqueta de bar redonda', category: 'furniture', fitHeight: 0.78, dimensions: { x: 0.5, y: 0.78, z: 0.5 }, tags: ['banqueta', 'taverna', 'bar', 'cadeira'] },
  { id: 'GothicBed_01', name: 'Cama gótica', category: 'furniture', fitHeight: 1.05, dimensions: { x: 1.6, y: 1.05, z: 2.2 }, tags: ['cama', 'quarto', 'gotico', 'mansao'] },
  { id: 'GothicCabinet_01', name: 'Armário gótico', category: 'furniture', fitHeight: 2.15, dimensions: { x: 1.2, y: 2.15, z: 0.65 }, tags: ['armario', 'guarda-roupa', 'gotico'] },
  { id: 'metal_office_desk', name: 'Escrivaninha metálica', category: 'furniture', fitHeight: 0.78, dimensions: { x: 1.6, y: 0.78, z: 0.8 }, tags: ['escrivaninha', 'escritorio', 'laboratorio', 'delegacia'] },
  { id: 'Shelf_01', name: 'Prateleira alta', category: 'furniture', fitHeight: 1.85, dimensions: { x: 1.2, y: 1.85, z: 0.45 }, tags: ['prateleira', 'deposito', 'estante'] },
  { id: 'Sofa_01', name: 'Sofá estofado', category: 'furniture', fitHeight: 0.88, dimensions: { x: 2.1, y: 0.88, z: 0.95 }, tags: ['sofa', 'sala', 'recepcao', 'tecido'] },
  { id: 'wooden_bookshelf_worn', name: 'Estante desgastada', category: 'furniture', fitHeight: 2.05, dimensions: { x: 1.3, y: 2.05, z: 0.45 }, tags: ['estante', 'biblioteca', 'livros', 'madeira'] },
  { id: 'WoodenChair_01', name: 'Cadeira de madeira', category: 'furniture', fitHeight: 0.92, dimensions: { x: 0.55, y: 0.92, z: 0.55 }, tags: ['cadeira', 'madeira', 'taverna'] },
  { id: 'WoodenTable_01', name: 'Mesa de madeira', category: 'furniture', fitHeight: 0.82, dimensions: { x: 1.8, y: 0.82, z: 1.0 }, tags: ['mesa', 'madeira', 'taverna', 'sala'] },

  { id: 'Lantern_01', name: 'Lanterna antiga', category: 'lighting', fitHeight: 0.42, dimensions: { x: 0.3, y: 0.42, z: 0.3 }, tags: ['lanterna', 'luz', 'medieval'] },
  { id: 'Chandelier_02', name: 'Lustre antigo', category: 'lighting', fitHeight: 1.05, defaultY: 2.2, dimensions: { x: 1.1, y: 1.05, z: 1.1 }, tags: ['lustre', 'teto', 'mansao', 'luz'] },
  { id: 'street_lamp_01', name: 'Poste urbano', category: 'lighting', fitHeight: 3.3, dimensions: { x: 0.65, y: 3.3, z: 0.65 }, tags: ['poste', 'rua', 'cidade', 'iluminacao'] },

  { id: 'dead_tree_trunk', name: 'Tronco seco', category: 'vegetation', fitHeight: 2.1, dimensions: { x: 1.3, y: 2.1, z: 1.3 }, tags: ['tronco', 'arvore morta', 'floresta', 'pantano'] },
  { id: 'fern_02', name: 'Samambaia silvestre', category: 'vegetation', fitHeight: 0.65, dimensions: { x: 0.8, y: 0.65, z: 0.8 }, tags: ['planta', 'samambaia', 'vegetacao', 'floresta'] },
  { id: 'rock_moss_set_01', name: 'Rochas com musgo', category: 'vegetation', fitHeight: 0.85, dimensions: { x: 1.4, y: 0.85, z: 1.2 }, tags: ['rocha', 'pedra', 'musgo', 'natureza'] },

  { id: 'Barrel_01', name: 'Barril de madeira', category: 'scenario_props', fitHeight: 0.95, dimensions: { x: 0.72, y: 0.95, z: 0.72 }, tags: ['barril', 'taverna', 'porao', 'carga'] },
  { id: 'wine_barrel_01', name: 'Barril de vinho', category: 'scenario_props', fitHeight: 0.98, dimensions: { x: 0.78, y: 0.98, z: 0.78 }, tags: ['barril', 'vinho', 'adega', 'taverna'] },
  { id: 'wooden_crate_01', name: 'Caixote de madeira', category: 'scenario_props', fitHeight: 0.78, dimensions: { x: 0.85, y: 0.78, z: 0.85 }, tags: ['caixote', 'caixa', 'armazem', 'carga'] },
  { id: 'metal_trash_can', name: 'Lixeira metálica', category: 'scenario_props', fitHeight: 0.68, dimensions: { x: 0.45, y: 0.68, z: 0.45 }, tags: ['lixeira', 'metal', 'rua', 'escritorio'] },
];

export const POLYHAVEN_FIT_HEIGHTS: Record<string, number> = Object.fromEntries(
  POLYHAVEN_MODELS.map((m) => [m.id, m.fitHeight]),
);

const POLYHAVEN_ENTRIES: AssetCatalogEntry[] = POLYHAVEN_MODELS.map((m) => ({
  id: `cc0:${m.id}`,
  name: `${m.name} (3D CC0)`,
  category: m.category,
  source: 'polyhaven_cc0',
  license: 'CC0-1.0',
  kind: 'asset',
  assetId: m.id,
  dimensions: m.dimensions,
  fitHeight: m.fitHeight,
  maxFootprint: Math.max(m.dimensions.x, m.dimensions.z) * 1.15,
  recommendedScale: 1,
  pivot: 'bottom_center',
  orientation: 'front_z',
  collider: m.category === 'lighting' && m.defaultY ? 'none' : 'box',
  biomes: m.category === 'vegetation' ? ['forest', 'ruins'] : ['tavern', 'mansion', 'dungeon', 'urban'],
  usage: m.tags.slice(0, 3).join(', '),
  interactive: m.category === 'furniture' || m.category === 'scenario_props',
  defaultY: m.defaultY ?? 0,
  tags: [...m.tags, '3d', 'cc0', 'polyhaven'],
}));

export const FLOOR_CATALOG: AssetCatalogEntry[] = [
  { id: 'floor:wood', name: 'Piso de Madeira PBR', category: 'floors', source: 'pbr_surface', license: 'CC0-1.0', kind: 'floor', material: 'wood', defaultColor: '#8d755a', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'madeira', 'assoalho'] },
  { id: 'floor:stone', name: 'Piso de Pedra', category: 'floors', source: 'pbr_surface', license: 'CC0-1.0', kind: 'floor', material: 'stone', defaultColor: '#6f7378', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'pedra', 'masmorra'] },
  { id: 'floor:tile', name: 'Piso Concreto / Lab', category: 'floors', source: 'pbr_surface', license: 'CC0-1.0', kind: 'floor', material: 'tile', defaultColor: '#505962', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'concreto', 'azulejo', 'laboratorio'] },
  { id: 'floor:marble', name: 'Piso Mármore / Asfalto', category: 'floors', source: 'pbr_surface', license: 'CC0-1.0', kind: 'floor', material: 'marble', defaultColor: '#3d4248', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'marmore', 'asfalto', 'rua'] },
  { id: 'floor:dirt', name: 'Piso de Terra', category: 'floors', source: 'pbr_surface', license: 'CC0-1.0', kind: 'floor', material: 'dirt', defaultColor: '#6a523c', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'terra', 'estrada'] },
  { id: 'floor:grass', name: 'Terreno de Grama', category: 'floors', source: 'procedural', license: 'Interno', kind: 'floor', material: 'grass', defaultColor: '#3f5d38', dimensions: { x: 4, y: 0.1, z: 4 }, tags: ['piso', 'grama', 'floresta', 'campo'] },
];

export const WALL_CATALOG: AssetCatalogEntry[] = [
  { id: 'wall:stone', name: 'Parede de Pedra PBR', category: 'walls', source: 'pbr_surface', license: 'CC0-1.0', kind: 'wall', material: 'stone', defaultColor: '#8c8882', dimensions: { x: 3, y: 3, z: 0.34 }, tags: ['parede', 'pedra', 'muralha'] },
  { id: 'wall:plaster', name: 'Parede de Alvenaria/Reboco PBR', category: 'walls', source: 'pbr_surface', license: 'CC0-1.0', kind: 'wall', material: 'plaster', defaultColor: '#9c958b', dimensions: { x: 3, y: 3, z: 0.28 }, tags: ['parede', 'alvenaria', 'reboco', 'mansao'] },
  { id: 'wall:brick', name: 'Parede de Tijolos', category: 'walls', source: 'pbr_surface', license: 'CC0-1.0', kind: 'wall', material: 'brick', defaultColor: '#7a4b41', dimensions: { x: 3, y: 3, z: 0.32 }, tags: ['parede', 'tijolo', 'alvenaria'] },
  { id: 'wall:wood', name: 'Parede de Madeira', category: 'walls', source: 'procedural', license: 'Interno', kind: 'wall', material: 'wood', defaultColor: '#664a35', dimensions: { x: 3, y: 3, z: 0.22 }, tags: ['parede', 'madeira', 'cabana'] },
  { id: 'wall:metal', name: 'Divisória Metálica Fina', category: 'walls', source: 'procedural', license: 'Interno', kind: 'wall', material: 'metal', defaultColor: '#56626e', dimensions: { x: 3, y: 2.8, z: 0.16 }, tags: ['divisoria', 'metal', 'laboratorio', 'bunker'] },
  { id: 'wall:partition', name: 'Divisória Interna em Corte (1.55m)', category: 'walls', source: 'pbr_surface', license: 'CC0-1.0', kind: 'wall', material: 'plaster', defaultColor: '#787e85', dimensions: { x: 2.6, y: 1.55, z: 0.2 }, tags: ['divisoria', 'corte', 'parede interna'] },
];

export const OPENINGS_CATALOG: AssetCatalogEntry[] = [
  { id: 'open:door_wood', name: 'Porta de Madeira Interativa', category: 'openings', source: 'procedural', license: 'Interno', kind: 'door', variant: 'door', material: 'wood', dimensions: { x: 1.2, y: 2.2, z: 0.22 }, tags: ['porta', 'madeira', 'entrada'] },
  { id: 'open:door_metal', name: 'Porta Metálica Moderna', category: 'openings', source: 'procedural', license: 'Interno', kind: 'door', variant: 'door', material: 'metal', dimensions: { x: 1.2, y: 2.2, z: 0.22 }, tags: ['porta', 'metal', 'seguranca', 'laboratorio'] },
  { id: 'open:window_glass', name: 'Janela de Vidro com Moldura', category: 'openings', source: 'procedural', license: 'Interno', kind: 'window', variant: 'window', material: 'glass', dimensions: { x: 1.45, y: 1.15, z: 0.14 }, tags: ['janela', 'vidro', 'abertura'] },
  { id: 'open:door_module', name: 'Módulo Batente de Porta', category: 'openings', source: 'procedural', license: 'Interno', kind: 'door_module', material: 'wood', dimensions: { x: 1.4, y: 2.5, z: 0.2 }, tags: ['modulo', 'porta', 'batente'] },
  { id: 'open:window_module', name: 'Módulo Vão de Janela', category: 'openings', source: 'procedural', license: 'Interno', kind: 'window_module', material: 'glass', dimensions: { x: 1.8, y: 1.4, z: 0.16 }, tags: ['modulo', 'janela'] },
];

export const PROCEDURAL_CATEGORIZED_ENTRIES: AssetCatalogEntry[] = [
  // Mobília
  { id: 'proc:table', name: 'Mesa Clássica', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'table', material: 'wood', tags: ['mesa'] },
  { id: 'proc:chair', name: 'Cadeira Simples', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'chair', material: 'wood', tags: ['cadeira'] },
  { id: 'proc:sofa', name: 'Sofá Clássico', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'sofa', material: 'fabric', tags: ['sofa'] },
  { id: 'proc:bed', name: 'Cama de Solteiro', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'bed', material: 'wood', tags: ['cama'] },
  { id: 'proc:desk', name: 'Escrivaninha', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'desk', material: 'wood', tags: ['escrivaninha'] },
  { id: 'proc:bench', name: 'Banco Longo', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'bench', material: 'wood', tags: ['banco', 'igreja'] },
  { id: 'proc:bookshelf', name: 'Estante de Livros', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'bookshelf', material: 'wood', tags: ['estante', 'livros'] },
  { id: 'proc:shelf', name: 'Prateleira', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'shelf', material: 'wood', tags: ['prateleira'] },
  { id: 'proc:cabinet', name: 'Armário Fechado', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'cabinet', material: 'wood', tags: ['armario'] },
  { id: 'proc:counter', name: 'Balcão', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'counter', material: 'wood', tags: ['balcao', 'taverna'] },
  { id: 'proc:stool', name: 'Banqueta', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'stool', material: 'metal', tags: ['banqueta'] },
  { id: 'proc:filing_cabinet', name: 'Arquivo de Aço', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'filing_cabinet', material: 'metal', tags: ['arquivo', 'investigacao'] },
  { id: 'proc:locker', name: 'Armário Metálico', category: 'furniture', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'locker', material: 'metal', tags: ['armario', 'metal'] },

  // Iluminação
  { id: 'proc:candle', name: 'Vela', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'candle', material: 'metal', tags: ['vela', 'luz'] },
  { id: 'proc:lamp', name: 'Luminária', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'lamp', material: 'metal', tags: ['luminaria', 'luz'] },
  { id: 'proc:lantern', name: 'Lanterna de Mesa', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'lantern', material: 'metal', tags: ['lanterna'] },
  { id: 'proc:torch', name: 'Tocha de Parede', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'torch', material: 'wood', tags: ['tocha', 'fogo'] },
  { id: 'proc:campfire', name: 'Fogueira', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'campfire', material: 'wood', tags: ['fogueira', 'acampamento'] },
  { id: 'proc:streetlight', name: 'Poste de Rua', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'streetlight', material: 'metal', tags: ['poste', 'urbano'] },
  { id: 'proc:ceiling_light', name: 'Luz de Teto', category: 'lighting', source: 'procedural', license: 'Interno', kind: 'light', variant: 'ceiling_light', material: 'glass', defaultY: 2.3, tags: ['teto', 'luz'] },

  // Decoração
  { id: 'proc:rug', name: 'Tapete Ornamentado', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'rug', material: 'fabric', tags: ['tapete', 'decoracao'] },
  { id: 'proc:altar', name: 'Altar Cerimonial', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'altar', material: 'stone', tags: ['altar', 'templo'] },
  { id: 'proc:statue', name: 'Estátua de Pedra', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'statue', material: 'marble', tags: ['estatua', 'monumento'] },
  { id: 'proc:gravestone', name: 'Lápide', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'gravestone', material: 'stone', tags: ['lapide', 'cemiterio'] },
  { id: 'proc:coffin', name: 'Caixão', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'coffin', material: 'wood', tags: ['caixao', 'cripta'] },
  { id: 'proc:cross', name: 'Cruz Celta', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'cross', material: 'stone', tags: ['cruz', 'igreja'] },
  { id: 'proc:sign', name: 'Placa Sinalizadora', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'sign', material: 'wood', tags: ['placa'] },
  { id: 'proc:fireplace', name: 'Lareira', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'fireplace', material: 'stone', tags: ['lareira', 'mansao'] },
  { id: 'proc:pillar', name: 'Pilar Estrutural', category: 'decoration', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'pillar', material: 'stone', tags: ['pilar', 'coluna'] },

  // Vegetação
  { id: 'proc:tree', name: 'Árvore Copada', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'tree', material: 'leaves', tags: ['arvore', 'floresta'] },
  { id: 'proc:dead_tree', name: 'Árvore Morta', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'dead_tree', material: 'wood', tags: ['arvore morta'] },
  { id: 'proc:bush', name: 'Arbusto', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'bush', material: 'leaves', tags: ['arbusto'] },
  { id: 'proc:rock', name: 'Rocha de Campo', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'rock', material: 'stone', tags: ['rocha', 'pedra'] },
  { id: 'proc:flower', name: 'Canteiro de Flores', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'flower', material: 'leaves', tags: ['flores', 'jardim'] },
  { id: 'proc:mushroom', name: 'Cogumelos', category: 'vegetation', source: 'procedural', license: 'Interno', kind: 'vegetation', variant: 'mushroom', material: 'leaves', tags: ['cogumelo', 'caverna'] },

  // Objetos de Cenário
  { id: 'proc:chest', name: 'Baú de Tesouro', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'chest', material: 'wood', tags: ['bau', 'tesouro'] },
  { id: 'proc:barrel', name: 'Barril Procedural', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'barrel', material: 'wood', tags: ['barril'] },
  { id: 'proc:crate', name: 'Caixa de Suprimentos', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'crate', material: 'wood', tags: ['caixa', 'suprimentos'] },
  { id: 'proc:workbench', name: 'Bancada de Laboratório', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'workbench', material: 'metal', tags: ['bancada', 'laboratorio'] },
  { id: 'proc:lab_tank', name: 'Tanque de Contenção', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'lab_tank', material: 'glass', tags: ['tanque', 'laboratorio'] },
  { id: 'proc:server_rack', name: 'Rack de Servidores', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'server_rack', material: 'metal', tags: ['servidor', 'tecnologia'] },
  { id: 'proc:computer', name: 'Estação de Computador', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'computer', material: 'metal', tags: ['computador', 'terminal'] },
  { id: 'proc:control_panel', name: 'Painel de Controle', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'control_panel', material: 'metal', tags: ['painel'] },
  { id: 'proc:stretcher', name: 'Maca Médica', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'stretcher', material: 'metal', tags: ['maca', 'hospital'] },
  { id: 'proc:sink', name: 'Pia Metálica', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'sink', material: 'metal', tags: ['pia', 'laboratorio'] },
  { id: 'proc:anvil', name: 'Bigorna de Forja', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'anvil', material: 'metal', tags: ['bigorna', 'ferreiro'] },
  { id: 'proc:cauldron', name: 'Caldeirão', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'cauldron', material: 'metal', tags: ['caldeirao'] },
  { id: 'proc:tent', name: 'Tenda de Acampamento', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'tent', material: 'fabric', tags: ['tenda', 'acampamento'] },
  { id: 'proc:well', name: 'Poço de Pedra', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'well', material: 'stone', tags: ['poco', 'vila'] },
  { id: 'proc:fountain', name: 'Fonte', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'fountain', material: 'stone', tags: ['fonte', 'praca'] },
  { id: 'proc:stairs', name: 'Escada', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'stairs', material: 'stone', tags: ['escada'] },
  { id: 'proc:fence', name: 'Cerca de Madeira', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'fence', material: 'wood', tags: ['cerca'] },
  { id: 'proc:car', name: 'Carro Urbano', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'car', material: 'metal', tags: ['carro', 'cidade'] },
  { id: 'proc:police_car', name: 'Viatura Policial', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'police_car', material: 'metal', tags: ['viatura', 'policia'] },
  { id: 'proc:barricade', name: 'Barricada Policial', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'barricade', material: 'wood', tags: ['barricada'] },
  { id: 'proc:dumpster', name: 'Caçamba de Lixo', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'dumpster', material: 'metal', tags: ['cacamba'] },
  { id: 'proc:vending_machine', name: 'Máquina de Bebidas', category: 'scenario_props', source: 'procedural', license: 'Interno', kind: 'furniture', variant: 'vending_machine', material: 'metal', tags: ['maquina'] },
];

export const UNIFIED_ASSET_CATALOG: AssetCatalogEntry[] = [
  ...POLYHAVEN_ENTRIES,
  ...FLOOR_CATALOG,
  ...WALL_CATALOG,
  ...OPENINGS_CATALOG,
  ...PROCEDURAL_CATEGORIZED_ENTRIES,
];

export function searchAssetCatalog(
  category: AssetCategoryId | 'all' = 'all',
  query = '',
): AssetCatalogEntry[] {
  const q = query.trim().toLowerCase();
  return UNIFIED_ASSET_CATALOG.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!q) return true;
    return (
      entry.name.toLowerCase().includes(q) ||
      entry.id.toLowerCase().includes(q) ||
      entry.tags.some((t) => t.toLowerCase().includes(q))
    );
  });
}

export function createSceneObjectFromCatalogEntry(
  entry: AssetCatalogEntry,
  position: { x: number; y?: number; z: number },
  createId: () => string,
  rotationY = 0,
): SceneObject {
  return {
    id: createId(),
    kind: entry.kind,
    ...(entry.variant ? { variant: entry.variant } : {}),
    ...(entry.assetId ? { assetId: entry.assetId } : {}),
    assetName: entry.name.replace(/\s*\(3D CC0\)$/, ''),
    ...(entry.material ? { material: entry.material } : {}),
    ...(entry.defaultColor ? { color: entry.defaultColor } : {}),
    ...(entry.dimensions ? { dimensions: { ...entry.dimensions } } : {}),
    position: {
      x: Number(position.x.toFixed(2)),
      y: position.y ?? entry.defaultY ?? 0,
      z: Number(position.z.toFixed(2)),
    },
    rotationY,
    scale: { x: 1, y: 1, z: 1 },
  };
}
