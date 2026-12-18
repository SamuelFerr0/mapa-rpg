export type RpgSettingId = 'auto' | 'dark_fantasy' | 'investigation' | 'scifi' | 'survival';

export type AttributeKey = 'forca' | 'agilidade' | 'intelecto' | 'presenca' | 'vigor';

export interface RpgSetting {
  id: RpgSettingId;
  label: string;
  promptRule: string;
}

export interface RpgSkillDef {
  id: string;
  label: string;
  attribute: AttributeKey;
}

export interface RpgClassDef {
  name: string;
  category: 'Fantasia' | 'Investigação' | 'Tático & Ciência';
  summary: string;
  maxHealth: number;
  maxEnergy: number;
  maxSanity: number;
  armorClass: number;
  attributes: Record<AttributeKey, number>;
  trainedSkills: string[];
  starterGear: string[];
}

export const RPG_SETTINGS: RpgSetting[] = [
  {
    id: 'auto',
    label: 'Adaptável ao Universo (Automático)',
    promptRule: 'Siga 100% a época, tecnologia, franquia e tom definidos pelo jogador no chat. Se o jogador citar Resident Evil, cidade, laboratório, delegacia ou mundo atual, use cenário moderno contemporâneo (asfalto, carros, prédios, eletricidade — PROIBIDO tavernas ou elementos medievais).',
  },
  {
    id: 'investigation',
    label: 'Investigação & Terror Moderno (Ordem)',
    promptRule: 'Cenário contemporâneo/moderno de investigação e terror (estilo Ordem Paranormal / A Vigília): cidades atuais, delegacias, mansões, laboratórios, pistas forenses e ocultismo moderno. PROIBIDO tavernas medievais.',
  },
  {
    id: 'survival',
    label: 'Sobrevivência Urbana / Biohazard (Resident Evil)',
    promptRule: 'Cenário moderno/anos 90-2020 de sobrevivência urbana e bioterrorismo (estilo Resident Evil): ruas asfaltadas, carros, lojas, delegacias, hospitais e laboratórios corporativos subterrâneos. PROIBIDO tavernas, aldeões ou idade média.',
  },
  {
    id: 'scifi',
    label: 'Científico / Complexo de Pesquisa',
    promptRule: 'Cenário científico moderno/avançado: laboratórios de contenção biológica, salas limpas, servidores, bunkers, câmaras criogênicas e terminais eletrônicos. PROIBIDO objetos medievais.',
  },
  {
    id: 'dark_fantasy',
    label: 'Fantasia Sombria (Medieval)',
    promptRule: 'Cenário de fantasia medieval sombria: castelos, vilarejos, masmorras, tavernas, magia antiga e aço.',
  },
];

export const RPG_SKILLS: RpgSkillDef[] = [
  { id: 'luta', label: 'Luta', attribute: 'forca' },
  { id: 'atletismo', label: 'Atletismo', attribute: 'forca' },
  { id: 'pontaria', label: 'Pontaria', attribute: 'agilidade' },
  { id: 'furtividade', label: 'Furtividade', attribute: 'agilidade' },
  { id: 'reflexos', label: 'Reflexos', attribute: 'agilidade' },
  { id: 'investigacao', label: 'Investigação', attribute: 'intelecto' },
  { id: 'ocultismo', label: 'Ocultismo', attribute: 'intelecto' },
  { id: 'medicina', label: 'Medicina', attribute: 'intelecto' },
  { id: 'tecnologia', label: 'Tecnologia', attribute: 'intelecto' },
  { id: 'percepcao', label: 'Percepção', attribute: 'presenca' },
  { id: 'diplomacia', label: 'Diplomacia', attribute: 'presenca' },
  { id: 'intimidacao', label: 'Intimidação', attribute: 'presenca' },
  { id: 'sobrevivencia', label: 'Sobrevivência', attribute: 'vigor' },
];

export const RPG_CLASSES: RpgClassDef[] = [
  {
    name: 'Guerreiro',
    category: 'Fantasia',
    summary: 'Combatente blindado com espada longa e escudo.',
    maxHealth: 18,
    maxEnergy: 8,
    maxSanity: 12,
    armorClass: 15,
    attributes: { forca: 4, agilidade: 2, intelecto: 1, presenca: 2, vigor: 3 },
    trainedSkills: ['luta', 'atletismo', 'intimidacao'],
    starterGear: ['Espada Longa', 'Escudo de Aço', 'Cantil'],
  },
  {
    name: 'Paladino',
    category: 'Fantasia',
    summary: 'Campeão juramentado de armadura pesada e aura sagrada.',
    maxHealth: 18,
    maxEnergy: 12,
    maxSanity: 16,
    armorClass: 16,
    attributes: { forca: 3, agilidade: 1, intelecto: 2, presenca: 4, vigor: 3 },
    trainedSkills: ['luta', 'diplomacia', 'ocultismo'],
    starterGear: ['Espada Consagrada', 'Manto da Ordem', 'Símbolo Sagrado'],
  },
  {
    name: 'Ladino',
    category: 'Fantasia',
    summary: 'Infiltrador ágil especialista em sombras e armadilhas.',
    maxHealth: 12,
    maxEnergy: 10,
    maxSanity: 12,
    armorClass: 13,
    attributes: { forca: 1, agilidade: 4, intelecto: 3, presenca: 2, vigor: 2 },
    trainedSkills: ['furtividade', 'reflexos', 'percepcao'],
    starterGear: ['Adagas Gêmeas', 'Capa com Capuz', 'Gazuas'],
  },
  {
    name: 'Arqueiro',
    category: 'Fantasia',
    summary: 'Atirador de precisão com arco longo e aljava.',
    maxHealth: 13,
    maxEnergy: 10,
    maxSanity: 12,
    armorClass: 13,
    attributes: { forca: 2, agilidade: 4, intelecto: 2, presenca: 2, vigor: 2 },
    trainedSkills: ['pontaria', 'percepcao', 'sobrevivencia'],
    starterGear: ['Arco Longo', 'Aljava (20 flechas)', 'Adaga de Caça'],
  },
  {
    name: 'Mago',
    category: 'Fantasia',
    summary: 'Erudito das artes arcanas, cajado rúnico e grimório.',
    maxHealth: 10,
    maxEnergy: 18,
    maxSanity: 14,
    armorClass: 11,
    attributes: { forca: 0, agilidade: 2, intelecto: 4, presenca: 3, vigor: 1 },
    trainedSkills: ['ocultismo', 'investigacao', 'percepcao'],
    starterGear: ['Cajado Rúnico', 'Grimório Arcano', 'Poção de Mana'],
  },
  {
    name: 'Bárbaro',
    category: 'Fantasia',
    summary: 'Guerreiro selvagem de machado pesado e resistência brutal.',
    maxHealth: 22,
    maxEnergy: 8,
    maxSanity: 10,
    armorClass: 14,
    attributes: { forca: 4, agilidade: 2, intelecto: 0, presenca: 2, vigor: 4 },
    trainedSkills: ['luta', 'atletismo', 'sobrevivencia'],
    starterGear: ['Machado de Guerra', 'Pele de Lobo', 'Tocha'],
  },
  {
    name: 'Investigador',
    category: 'Investigação',
    summary: 'Detetive atento a pistas, interrogatórios e detalhes ocultos.',
    maxHealth: 12,
    maxEnergy: 10,
    maxSanity: 14,
    armorClass: 12,
    attributes: { forca: 1, agilidade: 2, intelecto: 4, presenca: 3, vigor: 2 },
    trainedSkills: ['investigacao', 'percepcao', 'diplomacia'],
    starterGear: ['Lanterna Tática', 'Caderno de Pistas', 'Revólver .38'],
  },
  {
    name: 'Ocultista',
    category: 'Investigação',
    summary: 'Estudioso de sigilos, rituais e forças além da realidade.',
    maxHealth: 10,
    maxEnergy: 16,
    maxSanity: 16,
    armorClass: 11,
    attributes: { forca: 0, agilidade: 2, intelecto: 4, presenca: 3, vigor: 1 },
    trainedSkills: ['ocultismo', 'investigacao', 'diplomacia'],
    starterGear: ['Grimório de Rituais', 'Velas Negras', 'Amuleto Antigo'],
  },
  {
    name: 'Combatente',
    category: 'Investigação',
    summary: 'Linha de frente treinado em combate corpo a corpo e armas.',
    maxHealth: 16,
    maxEnergy: 10,
    maxSanity: 12,
    armorClass: 14,
    attributes: { forca: 3, agilidade: 3, intelecto: 1, presenca: 2, vigor: 3 },
    trainedSkills: ['luta', 'pontaria', 'reflexos'],
    starterGear: ['Faca de Combate', 'Colete Leve', 'Lanterna'],
  },
  {
    name: 'Médico',
    category: 'Tático & Ciência',
    summary: 'Especialista em primeiros socorros, cirurgia e biologia.',
    maxHealth: 12,
    maxEnergy: 12,
    maxSanity: 14,
    armorClass: 12,
    attributes: { forca: 1, agilidade: 2, intelecto: 4, presenca: 3, vigor: 2 },
    trainedSkills: ['medicina', 'investigacao', 'percepcao'],
    starterGear: ['Maleta Cirúrgica', 'Bandagens', 'Lanterna'],
  },
  {
    name: 'Engenheiro',
    category: 'Tático & Ciência',
    summary: 'Técnico em sistemas, eletrônica, fechaduras e reparos.',
    maxHealth: 13,
    maxEnergy: 12,
    maxSanity: 14,
    armorClass: 12,
    attributes: { forca: 2, agilidade: 2, intelecto: 4, presenca: 2, vigor: 2 },
    trainedSkills: ['tecnologia', 'investigacao', 'reflexos'],
    starterGear: ['Kit de Ferramentas', 'Tablet de Diagnóstico', 'Lanterna'],
  },
  {
    name: 'Sobrevivente',
    category: 'Tático & Ciência',
    summary: 'Explorador resiliente adaptado a ambientes hostis.',
    maxHealth: 15,
    maxEnergy: 10,
    maxSanity: 12,
    armorClass: 13,
    attributes: { forca: 2, agilidade: 3, intelecto: 2, presenca: 1, vigor: 4 },
    trainedSkills: ['sobrevivencia', 'furtividade', 'percepcao'],
    starterGear: ['Mochila de Campanha', 'Facão', 'Cantil'],
  },
];

export const SKILL_TRAINING_STEPS = [0, 2, 5, 10] as const;

export function buildSkillsMap(trained: string[]): Record<string, number> {
  const trainedSet = new Set(trained);
  return Object.fromEntries(
    RPG_SKILLS.map((skill) => [skill.id, trainedSet.has(skill.id) ? 5 : 0]),
  );
}

export function findClassDef(name?: string | null): RpgClassDef {
  if (!name) return RPG_CLASSES[0];
  const normalized = name.trim().toLowerCase();
  return RPG_CLASSES.find((item) => item.name.toLowerCase() === normalized) ?? RPG_CLASSES[6];
}
