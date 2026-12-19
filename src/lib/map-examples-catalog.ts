import type { SemanticMapPlan } from './procedural-layout';

export interface MapExampleEntry {
  id: string;
  title: string;
  keywords: string[];
  plan: SemanticMapPlan;
  notes: string;
}

export const MAP_EXAMPLES_CATALOG: MapExampleEntry[] = [
  {
    id: 'village-blacksmith-square',
    title: 'Vila Medieval com Ferraria e Mercado',
    keywords: ['vila', 'vilarejo', 'aldeia', 'viking', 'medieval', 'ferreiro', 'mercado'],
    plan: {
      type: 'outdoor',
      theme: 'village',
      groundMaterial: 'grass',
      elements: ['house', 'well', 'anvil', 'workbench', 'campfire', 'market_stall', 'Barrel_01', 'tree', 'fern_02', 'npc:Ferreiro'],
    },
    notes: 'Praça central de pedra, estrada de terra, 8 casas variadas, ferraria de pedra com bigorna/forja e floresta ao redor.',
  },
  {
    id: 'village-coastal-port',
    title: 'Vila Costeira / Portuária',
    keywords: ['porto', 'costa', 'praia', 'pescador', 'navio', 'doca'],
    plan: {
      type: 'outdoor',
      theme: 'village',
      groundMaterial: 'sand',
      elements: ['house', 'Barrel_01', 'wooden_crate_01', 'market_stall', 'torch', 'rock_moss_set_01', 'npc:Capitão'],
    },
    notes: 'Terreno arenoso com docas, caixotes de carga, barris e casas de madeira.',
  },
  {
    id: 'mansion-interior-victorian',
    title: 'Mansão Vitoriana / Investigação (4 Cômodos)',
    keywords: ['mansao', 'mansão', 'casarao', 'casarão', 'palacio', 'palácio', 'solar'],
    plan: {
      type: 'indoor',
      theme: 'mansion',
      groundMaterial: 'wood',
      rooms: [
        { name: 'Hall de Entrada', role: 'hall', width: 10, depth: 10 },
        { name: 'Biblioteca Oculta', role: 'library', width: 10, depth: 10 },
        { name: 'Sala de Jantar', role: 'dining', width: 10, depth: 10 },
        { name: 'Escritório Particular', role: 'study', width: 10, depth: 10 },
      ],
    },
    notes: '4 cômodos conectados por portas alinhadas, estantes, sofás, tapete e iluminação quente.',
  },
  {
    id: 'mansion-exterior-garden',
    title: 'Exterior de Mansão com Jardim e Grades',
    keywords: ['sai da mansao', 'jardim', 'portao', 'grade', 'exterior', 'lado de fora'],
    plan: {
      type: 'outdoor',
      theme: 'mansion',
      groundMaterial: 'grass',
      elements: ['house', 'fountain', 'bench', 'statue', 'fence', 'flower', 'fern_02', 'street_lamp_01', 'tree'],
    },
    notes: 'Fachada imponente, fonte central, bancos de pedra, estátuas, canteiros e grades perimetrais.',
  },
  {
    id: 'tavern-roadside',
    title: 'Taverna de Beira de Estrada',
    keywords: ['taverna', 'estalagem', 'taberna', 'bar', 'cerveja', 'taverneiro'],
    plan: {
      type: 'indoor',
      theme: 'tavern',
      groundMaterial: 'wood',
      rooms: [
        { name: 'Salão Principal', role: 'tavern_main', width: 10, depth: 10 },
        { name: 'Cozinha e Despensa', role: 'dining', width: 10, depth: 10 },
        { name: 'Salão Reservado', role: 'hall', width: 10, depth: 10 },
        { name: 'Quarto de Hóspedes', role: 'study', width: 10, depth: 10 },
      ],
    },
    notes: 'Mesas, cadeiras, barris de vinho, balcão e luz de velas/lanternas.',
  },
  {
    id: 'dungeon-crypt',
    title: 'Masmorra / Cripta Antiga',
    keywords: ['masmorra', 'dungeon', 'cripta', 'catacumba', 'calabouco', 'tumba'],
    plan: {
      type: 'indoor',
      theme: 'dungeon',
      groundMaterial: 'stone',
      rooms: [
        { name: 'Antecâmara', role: 'crypt', width: 10, depth: 10 },
        { name: 'Corredor das Armadilhas', role: 'corridor', width: 10, depth: 10 },
        { name: 'Câmara do Tesouro', role: 'crypt', width: 10, depth: 10 },
        { name: 'Altar Sombrio', role: 'study', width: 10, depth: 10 },
      ],
    },
    notes: 'Paredes de pedra, baús, tochas e passagens conectadas.',
  },
  {
    id: 'forest-camp',
    title: 'Floresta Densa e Clareira',
    keywords: ['floresta', 'bosque', 'mata', 'selva', 'acampamento', 'clareira'],
    plan: {
      type: 'outdoor',
      theme: 'forest',
      groundMaterial: 'grass',
      elements: ['tree', 'bush', 'fern_02', 'flower', 'rock_moss_set_01', 'campfire', 'lantern'],
    },
    notes: 'Trilha de terra, árvores variadas, samambaias CC0, rochas com musgo e clareira.',
  },
  {
    id: 'city-quarantine',
    title: 'Centro Urbano / Cidade Moderna',
    keywords: ['cidade', 'rua', 'avenida', 'urbano', 'resident evil', 'delegacia', 'hospital', 'laboratorio'],
    plan: {
      type: 'indoor',
      theme: 'lab',
      groundMaterial: 'tile',
      rooms: [
        { name: 'Recepção / Triagem', role: 'hall', width: 10, depth: 10 },
        { name: 'Laboratório de Contenção', role: 'lab', width: 10, depth: 10 },
        { name: 'Sala de Servidores', role: 'study', width: 10, depth: 10 },
        { name: 'Depósito Técnico', role: 'corridor', width: 10, depth: 10 },
      ],
    },
    notes: 'Piso de azulejo/metal, bancadas, tanques de contenção e luz fria.',
  },
];

export function pickRelevantMapExamples(description: string, maxExamples = 2): string {
  const lower = description.toLowerCase();
  const scored = MAP_EXAMPLES_CATALOG.map((entry) => {
    const score = entry.keywords.reduce((acc, kw) => (lower.includes(kw) ? acc + 1 : acc), 0);
    return { entry, score };
  }).sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, maxExamples).map((s) => s.entry);
  return selected
    .map((ex) => `Exemplo (${ex.title}): ${JSON.stringify(ex.plan)}`)
    .join('\n');
}
