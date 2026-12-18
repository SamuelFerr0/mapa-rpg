import type { SceneObjectKind } from '@/types';
import { buildGeneratedScene, type BuiltMapScene } from '@/lib/scene-builder';

export type BlueprintArchetype =
  | 'modern_city'
  | 'modern_laboratory'
  | 'police_station'
  | 'hospital_clinic'
  | 'investigation_mansion'
  | 'medieval_tavern'
  | 'gothic_church'
  | 'crypt_dungeon'
  | 'medieval_village'
  | 'forest_camp';

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function classifySceneArchetype(description: string): BlueprintArchetype {
  const text = normalizeText(description);

  // Prioriza o pedido mais recente do jogador (início da string quando montado por SoloPage)
  const head = text.slice(0, 340);

  const matchIn = (segment: string): BlueprintArchetype | null => {
    if (/laborat|\blab\b|umbrella|bioquim|contencao|criogen|pesquisa cientifica|bunker|subsolo secreto|experimento/.test(segment)) {
      return 'modern_laboratory';
    }
    if (/hospital|clinica|enfermaria|necrot|ambulancia|uti\b|cirurg/.test(segment)) {
      return 'hospital_clinic';
    }
    if (/delegacia|\brpd\b|r\.p\.d|policia|escritorio|agencia|detetive|interrogatorio|departamento/.test(segment)) {
      return 'police_station';
    }
    if (
      /resident evil|raccoon|meio da cidade|centro da cidade|rua\b|avenida|asfalto|urbano|cidade moderna|predio|carro|viatura|apocalips|zumbi|quarentena/.test(
        segment,
      )
    ) {
      return 'modern_city';
    }
    if (/vila\b|vilarejo|aldeia|irlanda|folclore|vigilia|campones|praca medieval|mercado medieval/.test(segment) && !/mansao|biblioteca/.test(segment)) {
      return 'medieval_village';
    }
    if (/mansao|biblioteca|ordem paranormal|casarao|solar\b|estudo oculto/.test(segment)) {
      return 'investigation_mansion';
    }
    if (/taverna|estalagem|taberna|bar medieval|inn\b/.test(segment)) {
      return 'medieval_tavern';
    }
    if (/igreja|catedral|capela|mosteiro|santuario/.test(segment)) {
      return 'gothic_church';
    }
    if (/cripta|masmorra|catacumba|calabouco|dungeon|tumba|caverna/.test(segment)) {
      return 'crypt_dungeon';
    }
    if (/floresta|bosque|mata\b|acampamento|selva/.test(segment)) {
      return 'forest_camp';
    }
    if (/vila\b|vilarejo|aldeia|praca medieval|mercado medieval/.test(segment)) {
      return 'medieval_village';
    }
    return null;
  };

  return matchIn(head) ?? matchIn(text) ?? (/modern|cidade|rua/.test(text) ? 'modern_city' : 'investigation_mansion');
}

/**
 * Detecta quando a mensagem do jogador declara explicitamente que está/entrou em um novo ambiente,
 * garantindo a atualização imediata do mapa mesmo que o LLM esqueça map.action="create".
 */
export function detectExplicitLocationChange(
  userAction: string,
  currentMapDescription?: string | null,
): { changed: boolean; archetype: BlueprintArchetype; suggestedName: string } | null {
  const norm = normalizeText(userAction);
  const locationIntent =
    /\b(estou|estamos|comecei|comeco|comecamos|entro|entramos|entrei|vou para|fui para|chego|cheguei|vamos para|mudo para|cenario|contexto)\b/.test(
      norm,
    );
  if (!locationIntent) return null;

  const hasExplicitPlace =
    /laborat|\blab\b|hospital|clinica|delegacia|policia|\brpd\b|cidade|rua\b|avenida|mansao|biblioteca|taverna|igreja|catedral|cripta|masmorra|floresta|acampamento|vila\b|vilarejo|bunker|escritorio/.test(
      norm,
    );
  if (!hasExplicitPlace) return null;

  const nextArchetype = classifySceneArchetype(userAction);
  const prevArchetype = currentMapDescription ? classifySceneArchetype(currentMapDescription) : null;

  const names: Record<BlueprintArchetype, string> = {
    modern_city: 'Centro Urbano em Quarentena',
    modern_laboratory: 'Complexo de Pesquisa Subterrâneo',
    police_station: 'Departamento de Polícia & Investigação',
    hospital_clinic: 'Ala Hospitalar de Emergência',
    investigation_mansion: 'Mansão de Investigação',
    medieval_tavern: 'Taverna do Cruzamento',
    gothic_church: 'Capela Gótica',
    crypt_dungeon: 'Cripta Subterrânea',
    medieval_village: 'Praça do Vilarejo',
    forest_camp: 'Clareira na Floresta',
  };

  return {
    changed: !currentMapDescription || nextArchetype !== prevArchetype,
    archetype: nextArchetype,
    suggestedName: names[nextArchetype],
  };
}

type RawRoom = Record<string, unknown>;
type RawObj = {
  kind: SceneObjectKind;
  variant?: string;
  material?: string;
  color?: string;
  assetId?: string;
  assetName?: string;
  dimensions?: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
  rotationY?: number;
  scale?: { x: number; y: number; z: number };
};

const KNOWN_ASSETS = new Set(['ArmChair_01', 'GothicCabinet_01', 'WoodenTable_01', 'Lantern_01', 'Chandelier_02']);

export function buildArchitecturalScene(
  description: string,
  createId: () => string,
  variation = 0,
): BuiltMapScene {
  const archetype = classifySceneArchetype(description);
  const norm = normalizeText(description);
  const isRain = /chuva|tempestade|chovendo/.test(norm);
  const isFog = /neblina|nevoa|fumaca/.test(norm);
  const isDay = /\bdia\b|ensolarad|manha|tarde/.test(norm) && !/noite|escuro|madrugada/.test(norm);

  const rooms: RawRoom[] = [];
  const objects: RawObj[] = [];
  const add = (
    kind: SceneObjectKind,
    variant: string,
    x: number,
    z: number,
    opts: Partial<Omit<RawObj, 'kind' | 'variant' | 'position'>> = {},
  ) => {
    objects.push({
      kind,
      variant,
      position: { x, y: 0, z },
      rotationY: opts.rotationY ?? 0,
      ...(opts.material ? { material: opts.material } : {}),
      ...(opts.color ? { color: opts.color } : {}),
      ...(opts.dimensions ? { dimensions: opts.dimensions } : {}),
      ...(opts.scale ? { scale: opts.scale } : {}),
      ...(opts.assetName ? { assetName: opts.assetName } : {}),
      ...(opts.assetId ? { assetId: opts.assetId } : {}),
    });
  };

  let environment: Record<string, unknown> = {
    backgroundColor: '#080a10',
    fogColor: '#0b0f17',
    ambientColor: '#9fb4cc',
    timeOfDay: isDay ? 'day' : 'night',
    weather: isRain ? 'rain' : isFog ? 'fog' : 'clear',
  };

  if (archetype === 'modern_city') {
    environment = {
      backgroundColor: '#07090e',
      fogColor: '#0b0f17',
      ambientColor: isDay ? '#c7d5e4' : '#8da5c2',
      timeOfDay: isDay ? 'day' : 'night',
      weather: isRain ? 'rain' : isFog ? 'fog' : 'clear',
    };

    // Terreno fotorrealista de cruzamento urbano úmido (modern_asphalt.jpg com vinheta orgânica sem bordas quadradas!)
    add('floor', 'terrain', 0, 0, { material: 'tile', color: '#2b3038', dimensions: { x: 36, y: 0.1, z: 36 } });

    // Edifícios urbanos nas 4 esquinas com leve assimetria orgânica
    add('furniture', 'building_modern', -11.6, -11.4, {
      material: 'brick', color: '#2b4c66', rotationY: Math.PI / 2, dimensions: { x: 8.2, y: 6.4, z: 6.0 },
    });
    add('furniture', 'building_modern', -11.8, 10.6, {
      material: 'brick', color: '#58413a', rotationY: Math.PI / 2, dimensions: { x: 7.8, y: 5.4, z: 5.8 },
    });
    add('furniture', 'building_modern', 11.6, -11.6, {
      material: 'stone', color: '#365242', rotationY: -Math.PI / 2, dimensions: { x: 8.4, y: 5.8, z: 6.0 },
    });
    add('furniture', 'building_modern', 11.8, 10.8, {
      material: 'stone', color: '#474c54', rotationY: -Math.PI / 2, dimensions: { x: 7.6, y: 5.2, z: 5.8 },
    });

    // Postes fotogramétricos reais (street_lamp_01) nas esquinas das calçadas
    for (const [lx, lz, rot] of [
      [-6.2, -6.4, Math.PI / 4],
      [6.2, -6.4, -Math.PI / 4],
      [-6.2, 6.4, (Math.PI * 3) / 4],
      [6.2, 6.4, -(Math.PI * 3) / 4],
      [-6.2, -13.5, Math.PI / 2],
      [6.2, 13.5, -Math.PI / 2],
    ] as const) {
      add('light', 'streetlight', lx, lz, { color: '#ffd18e', rotationY: rot });
    }

    // Viaturas policiais, carros civis em ângulos orgânicos de bloqueio e objetos fotogramétricos reais (Barrel_01, metal_trash_can, wooden_crate_01)
    const alt = variation % 2 === 1;
    add('furniture', 'police_car', -2.1, -3.4, { rotationY: alt ? 0.46 : 0.32 });
    add('furniture', 'police_car', 2.5, -10.4, { rotationY: -0.24 });
    add('furniture', 'car', 2.8, 8.6, { color: '#4a5d70', rotationY: 0.14 });
    add('furniture', 'car', -9.6, 1.8, { color: '#6b3333', rotationY: Math.PI / 2 + 0.18 });

    add('furniture', 'barricade', 0.6, -4.5, { rotationY: -0.22 });
    add('furniture', 'barricade', -2.5, -12.2, { rotationY: 0.12 });
    add('furniture', 'dumpster', -8.4, -6.8, { rotationY: 0.25 });
    add('furniture', 'dumpster', 8.5, 6.9, { rotationY: -0.4 });
    add('furniture', 'barrel', -7.6, -8.1, { material: 'metal', rotationY: 0.5 });
    add('furniture', 'barrel', 8.2, -6.9, { material: 'metal', rotationY: 1.1 });
    add('furniture', 'crate', 7.5, 8.2, { material: 'wood', rotationY: 0.35 });
    add('furniture', 'vending_machine', -8.2, 7.2, { color: '#7c2424', rotationY: Math.PI / 2 });
  } else if (archetype === 'modern_laboratory') {
    environment = {
      backgroundColor: '#06090e',
      fogColor: '#080c14',
      ambientColor: '#a8c7e0',
      timeOfDay: 'night',
      weather: 'fog',
    };

    // Complexo assimétrico em L/T com paredes de pedra/concreto subterrâneo e piso industrial fotorrealista (modern_lab_floor.jpg)
    rooms.push(
      {
        x: 0, z: -1, width: 14, depth: 11, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'stone', floorColor: '#6c7a86', wallColor: '#6b737d',
        openings: [
          { side: 'south', offset: -2, width: 1.8, type: 'door' },
          { side: 'west', offset: -1.5, width: 1.6, type: 'door' },
          { side: 'east', offset: 1.5, width: 1.6, type: 'door' },
          { side: 'north', offset: -3.2, width: 2.2, type: 'window' },
          { side: 'north', offset: 3.2, width: 2.2, type: 'window' },
        ],
      },
      {
        x: -2, z: 7.5, width: 9, depth: 6, height: 3.1,
        floorMaterial: 'tile', wallMaterial: 'stone', floorColor: '#5d6975', wallColor: '#636c75',
        openings: [
          { side: 'north', offset: 0, width: 1.8, type: 'opening' },
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
        ],
      },
      {
        x: -10.5, z: -2.5, width: 7, depth: 8, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'stone', floorColor: '#56626e', wallColor: '#616a73',
        openings: [{ side: 'east', offset: 1, width: 1.6, type: 'opening' }],
      },
      {
        x: 10.5, z: 0.5, width: 7, depth: 8, height: 3.2,
        floorMaterial: 'tile', wallMaterial: 'stone', floorColor: '#62707a', wallColor: '#69727b',
        openings: [{ side: 'west', offset: 1, width: 1.6, type: 'opening' }],
      },
    );

    // Cápsulas criogênicas, mesas fotogramétricas metal_office_desk, banquetas reais bar_chair_round_01, estantes Shelf_01 e tambores Barrel_01
    for (const tx of [-4.6, -1.6, 1.6, 4.6]) {
      add('furniture', 'lab_tank', tx, -5.2, { material: 'glass', color: variation % 2 ? '#38bdf8' : '#3ce0b5' });
    }
    add('furniture', 'workbench', -2.9, -1.2, { material: 'metal', color: '#55616b', rotationY: 0 });
    add('furniture', 'stool', -3.4, 0.05, { material: 'metal' });
    add('furniture', 'stool', -2.3, 0.05, { material: 'metal' });
    add('furniture', 'desk', 3.0, -1.1, { material: 'metal', rotationY: 0 });
    add('furniture', 'stool', 3.0, 0.1, { material: 'metal' });
    add('furniture', 'shelf', -6.1, -3.2, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'sink', -6.1, 2.2, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'barrel', 5.6, -4.4, { material: 'metal', rotationY: 0.4 });

    // Câmara de descontaminação
    add('furniture', 'locker', -5.7, 6.2, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'locker', -5.7, 7.8, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'vending_machine', 1.6, 6.0, { color: '#24587c', rotationY: -Math.PI / 2 });
    add('furniture', 'crate', 1.4, 8.8, { material: 'wood', rotationY: 0.28 });

    // Sala de Servidores (Oeste)
    for (const sx of [-12.6, -11.0, -9.4]) {
      add('furniture', 'server_rack', sx, -5.6, { material: 'metal', rotationY: 0 });
    }
    add('furniture', 'control_panel', -13.2, -2.2, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'desk', -10.4, -1.2, { material: 'metal', rotationY: 0 });
    add('furniture', 'stool', -10.4, 0.0, { material: 'metal' });

    // Ala Médica (Leste)
    add('furniture', 'stretcher', 11.8, -1.6, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'stretcher', 11.8, 2.0, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'shelf', 10.2, -2.8, { material: 'metal', rotationY: 0 });

    // Rochas subterrâneas orgânicas ao redor da fundação externa para eliminar aspecto de caixa solta
    for (const [rx, rz, rot] of [[-9.5, 6.8, 0.4], [8.5, -6.8, 1.2], [-15.2, -6.2, 2.1], [15.0, 5.4, 0.9]] as const) {
      add('vegetation', 'rock', rx, rz, { rotationY: rot });
    }

    for (const [lx, lz] of [[-3.2, -2.8], [3.2, -2.8], [-2, 7.5], [-10.5, -2.5], [10.5, 0.5]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#cde8ff' });
    }
  } else if (archetype === 'police_station') {
    rooms.push(
      {
        x: 0, z: -1, width: 14, depth: 11, height: 3.3,
        floorMaterial: 'wood', wallMaterial: 'stone', floorColor: '#7a624e', wallColor: '#7c7872',
        openings: [
          { side: 'south', offset: 1.5, width: 1.8, type: 'opening' },
          { side: 'west', offset: -1, width: 1.6, type: 'door' },
          { side: 'north', offset: -3, width: 2.2, type: 'window' },
          { side: 'north', offset: 3, width: 2.2, type: 'window' },
        ],
      },
      {
        x: 1.5, z: 7.0, width: 11, depth: 5, height: 3.1,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#6d7075', wallColor: '#7c7872',
        openings: [
          { side: 'north', offset: 0, width: 1.8, type: 'opening' },
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
        ],
      },
      {
        x: -10.5, z: -1.5, width: 7, depth: 9, height: 3.3,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#5e636b', wallColor: '#70747a',
        openings: [{ side: 'east', offset: 0.5, width: 1.6, type: 'opening' }],
      },
    );

    // Mesas fotogramétricas reais metal_office_desk + cadeiras WoodenChair_01 + estantes wooden_bookshelf_worn / Shelf_01
    for (const [dx, dz] of [[-3.1, -2.5], [3.1, -2.5], [-3.1, 1.3], [3.1, 1.3]]) {
      add('furniture', 'desk', dx, dz, { material: 'wood', rotationY: 0 });
      add('furniture', 'chair', dx, dz + 1.05, { material: 'wood' });
    }
    add('furniture', 'bookshelf', -6.1, -3.6, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'shelf', 6.1, -3.8, { material: 'metal', rotationY: -Math.PI / 2 });
    add('furniture', 'filing_cabinet', -4.2, -5.8, { material: 'metal', rotationY: 0 });
    add('furniture', 'filing_cabinet', 4.2, -5.8, { material: 'metal', rotationY: 0 });

    add('furniture', 'counter', -0.8, 5.6, { material: 'wood', rotationY: 0 });
    add('furniture', 'sofa', 4.6, 7.2, { material: 'fabric', rotationY: -Math.PI / 2 });
    add('furniture', 'vending_machine', -3.1, 7.4, { color: '#7c2424', rotationY: Math.PI / 2 });

    add('furniture', 'desk', -10.5, -1.5, { material: 'metal', rotationY: 0 });
    add('furniture', 'chair', -10.5, -2.7, { material: 'wood' });
    add('furniture', 'chair', -10.5, -0.3, { material: 'wood' });
    add('furniture', 'shelf', -13.1, -4.6, { material: 'metal', rotationY: 0 });

    for (const [lx, lz] of [[-3, -1], [3, -1], [1.5, 7], [-10.5, -1.5]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffe3ba' });
    }
  } else if (archetype === 'hospital_clinic') {
    rooms.push(
      {
        x: 0, z: 0, width: 14, depth: 11, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#69777d', wallColor: '#889499',
        openings: [
          { side: 'south', offset: 2, width: 1.8, type: 'door' },
          { side: 'west', offset: -1, width: 1.6, type: 'door' },
        ],
      },
      {
        x: -10.5, z: -1, width: 7, depth: 9, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#5c6a70', wallColor: '#7d8a8f',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );
    for (const [sx, sz] of [[-4.2, -3.2], [0, -3.2], [4.2, -3.2]]) {
      add('furniture', 'bed', sx, sz, { material: 'wood', rotationY: 0 });
    }
    add('furniture', 'desk', -3.5, 3.0, { material: 'metal', rotationY: 0 });
    add('furniture', 'stool', -3.5, 4.1, { material: 'metal' });
    add('furniture', 'shelf', -6.1, -1.2, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'vending_machine', 5.8, 3.2, { color: '#2b5f82', rotationY: -Math.PI / 2 });
    add('furniture', 'workbench', -10.5, -2.2, { material: 'metal', rotationY: 0 });
    add('furniture', 'lab_tank', -12.2, -4.4, { material: 'glass', color: '#38bdf8' });
    for (const [lx, lz] of [[-3, -2], [3, -2], [0, 3], [-10.5, -1]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#d8eeff' });
    }
  } else if (archetype === 'investigation_mansion') {
    environment = {
      backgroundColor: '#06070b',
      fogColor: '#090b12',
      ambientColor: '#98adc4',
      timeOfDay: 'night',
      weather: 'fog',
    };

    // Mansão assimétrica em L com quarto anexo, biblioteca ocultista e jardim externo enevoado
    rooms.push(
      {
        x: 0, z: 0, width: 14, depth: 11, height: 3.4,
        floorMaterial: 'wood', wallMaterial: 'stone', floorColor: '#735640', wallColor: '#7c7368',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: -1, width: 1.6, type: 'door' },
          { side: 'east', offset: -1.5, width: 1.6, type: 'door' },
          { side: 'north', offset: 3.8, width: 2.0, type: 'window' },
          { side: 'north', offset: -3.8, width: 2.0, type: 'window' },
        ],
      },
      {
        x: -10.5, z: -1, width: 7, depth: 9, height: 3.4,
        floorMaterial: 'wood', wallMaterial: 'stone', floorColor: '#664b36', wallColor: '#736a5f',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
      {
        x: 10.5, z: -1.5, width: 7, depth: 8, height: 3.3,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#666460', wallColor: '#706b63',
        openings: [{ side: 'west', offset: 0, width: 1.6, type: 'opening' }],
      },
    );

    // Modelos 100% fotogramétricos PolyHaven no salão principal
    add('furniture', 'fireplace', 0, -4.8, { material: 'stone', rotationY: 0 });
    add('furniture', 'rug', 0, -1.2, { material: 'fabric', color: '#6e2b2f', dimensions: { x: 4.8, y: 0.04, z: 3.6 } });
    add('furniture', 'table', 0, -1.2, { material: 'wood' });
    add('light', 'lantern', 0.2, -1.2, { color: '#ffbe6b' });
    add('furniture', 'chair', -1.85, -1.2, { material: 'fabric', rotationY: Math.PI / 2 + 0.18 });
    add('furniture', 'chair', 1.85, -1.2, { material: 'fabric', rotationY: -Math.PI / 2 - 0.18 });
    add('furniture', 'sofa', 0, -3.1, { material: 'fabric', rotationY: 0 });
    add('furniture', 'bookshelf', -6.1, -3.4, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'cabinet', 5.7, -4.6, { material: 'wood', rotationY: 0 });
    add('furniture', 'desk', 4.3, 2.5, { material: 'wood', rotationY: Math.PI });
    add('furniture', 'chair', 4.3, 1.3, { material: 'wood' });

    // Biblioteca & Quarto Gótico (Oeste)
    add('furniture', 'bookshelf', -11.8, -4.7, { material: 'wood', rotationY: 0 });
    add('furniture', 'bookshelf', -9.2, -4.7, { material: 'wood', rotationY: 0 });
    add('furniture', 'bed', -11.8, 0.8, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'cabinet', -13.1, -2.0, { material: 'wood', rotationY: Math.PI / 2 });

    // Cripta/Câmara Ritualística (Leste — piso vigilia_stone.jpg)
    add('furniture', 'altar', 10.8, -2.2, { material: 'marble', rotationY: 0 });
    add('light', 'candle', 10.8, -2.2, { color: '#ffb86b' });
    add('furniture', 'barrel', 12.8, -4.4, { material: 'wood', rotationY: 0.4 });
    add('furniture', 'crate', 8.4, -4.4, { material: 'wood', rotationY: -0.3 });

    // Árvores retorcidas e rochas musgosas fotogramétricas na névoa ao redor da mansão
    add('vegetation', 'dead_tree', -9.5, 7.6, { rotationY: 0.6 });
    add('vegetation', 'dead_tree', 10.2, 6.8, { rotationY: 2.2 });
    add('vegetation', 'rock', -5.4, 8.2, { rotationY: 1.1 });
    add('vegetation', 'bush', -7.2, 7.0, { rotationY: 0.5 });

    for (const [lx, lz] of [[-3.5, -1.5], [3.5, -1.5], [-10.5, -1], [10.5, -1.5]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffc985' });
    }
  } else if (archetype === 'medieval_tavern') {
    rooms.push(
      {
        x: 0, z: 0, width: 15, depth: 12, height: 3.3,
        floorMaterial: 'wood', wallMaterial: 'stone', floorColor: '#705139', wallColor: '#786c5f',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: -2, width: 1.6, type: 'door' },
          { side: 'north', offset: 4.2, width: 2.0, type: 'window' },
        ],
      },
      {
        x: -10.5, z: -2, width: 6, depth: 8, height: 3.1,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#66635d', wallColor: '#70685e',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );
    add('furniture', 'fireplace', 0, -5.3, { material: 'stone', rotationY: 0 });
    add('furniture', 'counter', -4.2, -2.5, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'stool', -2.9, -3.4, { material: 'wood' });
    add('furniture', 'stool', -2.9, -2.5, { material: 'wood' });
    add('furniture', 'stool', -2.9, -1.6, { material: 'wood' });
    add('furniture', 'shelf', -6.6, -2.5, { material: 'wood', rotationY: Math.PI / 2 });

    // Adega de barris e caixas fotogramétricas a oeste
    add('furniture', 'barrel', -12.2, -4.8, { material: 'wood', rotationY: 0.2 });
    add('furniture', 'barrel', -10.8, -4.8, { material: 'wood', rotationY: 0.9 });
    add('furniture', 'barrel', -12.2, -2.8, { material: 'wood', rotationY: 1.5 });
    add('furniture', 'crate', -9.4, 0.4, { material: 'wood', rotationY: 0.35 });

    for (const [tx, tz, rot] of [[2.8, -2.2, 0.06], [2.8, 2.4, -0.05], [-3.0, 2.6, 0.08]] as const) {
      add('furniture', 'table', tx, tz, { material: 'wood', rotationY: rot });
      add('light', 'candle', tx, tz, { color: '#ffc575' });
      add('furniture', 'chair', tx - 1.45, tz, { material: 'wood' });
      add('furniture', 'chair', tx + 1.45, tz, { material: 'wood' });
    }
    for (const [lx, lz] of [[-3.5, -1], [3, -1], [-10.5, -2]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffc278' });
    }
  } else if (archetype === 'gothic_church') {
    environment = {
      backgroundColor: '#06080d',
      fogColor: '#090d14',
      ambientColor: '#8ea2bc',
      timeOfDay: 'night',
      weather: 'fog',
    };
    // Terreno externo de lama, musgo e pedras (vigilia_earth.jpg) envolvendo a capela cruciforme
    add('floor', 'terrain', 0, 0, { material: 'dirt', color: '#3d352e', dimensions: { x: 36, y: 0.08, z: 36 } });

    // Capela cruciforme (Nave + Abside Norte + Transeptos) com vigilia_stone.jpg e paredes PBR stone_wall_1k
    rooms.push(
      {
        x: 0, z: 1, width: 12, depth: 14, height: 3.8,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#73716c', wallColor: '#7a766f',
        openings: [
          { side: 'south', offset: 0, width: 2.0, type: 'door' },
          { side: 'north', offset: 0, width: 4.2, type: 'opening' },
        ],
      },
      {
        x: 0, z: -9, width: 8, depth: 6, height: 3.8,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#6b6964', wallColor: '#75716a',
        openings: [
          { side: 'south', offset: 0, width: 4.2, type: 'opening' },
          { side: 'north', offset: 0, width: 2.2, type: 'window' },
        ],
      },
    );
    add('furniture', 'altar', 0, -9.2, { material: 'marble', color: '#8f8b84' });
    add('furniture', 'cross', 0, -10.8, { material: 'stone' });
    add('light', 'lantern', -1.2, -9.2, { color: '#ffbf69' });
    add('light', 'lantern', 1.2, -9.2, { color: '#ffbf69' });
    for (const bz of [-2.2, 0.4, 3.0, 5.4]) {
      add('furniture', 'bench', -2.8, bz, { material: 'wood', rotationY: 0 });
      add('furniture', 'bench', 2.8, bz, { material: 'wood', rotationY: 0 });
    }

    // Cemitério folclórico externo na névoa (estilo A Vigília)
    for (const [gx, gz, rot] of [[-9.2, -3.5, 0.18], [-10.6, 0.4, -0.14], [-8.8, 4.2, 0.22], [9.4, -2.4, -0.2], [10.4, 2.2, 0.12]] as const) {
      add('furniture', 'gravestone', gx, gz, { material: 'stone', rotationY: rot });
    }
    add('furniture', 'cross', -10.2, -6.8, { material: 'stone', rotationY: 0.28 });
    add('vegetation', 'dead_tree', -11.8, -9.4, { rotationY: 0.8 });
    add('vegetation', 'dead_tree', 11.4, -8.2, { rotationY: 2.1 });
    add('vegetation', 'dead_tree', -11.2, 9.5, { rotationY: 1.4 });
    add('vegetation', 'rock', 9.8, 7.6, { rotationY: 0.5 });
    add('vegetation', 'bush', -8.4, 7.4, { rotationY: 0.9 });
    add('light', 'lantern', -2.4, 9.4, { color: '#ffad54' });
    add('light', 'ceiling_light', 0, 1, { color: '#ffd194' });
  } else if (archetype === 'crypt_dungeon') {
    rooms.push(
      {
        x: 0, z: 0, width: 13, depth: 15, height: 3.4,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#696b6e', wallColor: '#706c66',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: -2, width: 1.6, type: 'door' },
        ],
      },
      {
        x: -9.5, z: -2, width: 6, depth: 9, height: 3.3,
        floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#5e6063', wallColor: '#69655f',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );
    for (const pz of [-4.2, 0, 4.2]) {
      add('furniture', 'pillar', -4.4, pz, { material: 'stone' });
      add('furniture', 'pillar', 4.4, pz, { material: 'stone' });
    }
    add('furniture', 'altar', 0, -5.2, { material: 'stone' });
    add('light', 'lantern', 0, -5.2, { color: '#ffb45e' });
    add('furniture', 'coffin', -9.5, -4.2, { material: 'stone', rotationY: 0.05 });
    add('furniture', 'coffin', -9.5, 0.2, { material: 'stone', rotationY: -0.04 });
    add('furniture', 'barrel', 4.6, -5.8, { material: 'wood', rotationY: 0.4 });
    add('furniture', 'crate', 3.4, -6.0, { material: 'wood', rotationY: -0.3 });
    add('vegetation', 'rock', -8.8, 5.8, { rotationY: 0.8 });
    add('vegetation', 'rock', 8.6, -6.2, { rotationY: 1.9 });
    for (const [tx, tz] of [[-5.6, -2.5], [-5.6, 2.5], [0, -6.6], [-11.8, -2]]) {
      add('light', 'torch', tx, tz, { color: '#ff9b47' });
    }
  } else if (archetype === 'medieval_village') {
    environment = {
      backgroundColor: '#06080c',
      fogColor: '#0a0e15',
      ambientColor: isDay ? '#b8c6d4' : '#7f93ad',
      timeOfDay: isDay ? 'day' : 'night',
      weather: isRain ? 'rain' : 'fog',
    };
    // Vilarejo Irlandês Sombrio estilo A Vigília: terreno orgânico único vigilia_earth.jpg com lama, caminho sinuoso de pedras musgosas e poças!
    add('floor', 'terrain', 0, 0, { material: 'dirt', color: '#453c34', dimensions: { x: 36, y: 0.1, z: 36 } });

    // Cabanas rústicas de pedra em ângulos orgânicos ao redor do pátio enlameado
    add('furniture', 'house', -9.6, -7.2, { rotationY: 1.34 });
    add('furniture', 'house', -10.2, 6.4, { rotationY: 1.78 });
    add('furniture', 'house', 9.8, -6.8, { rotationY: -1.38 });
    add('furniture', 'house', 10.4, 7.2, { rotationY: -1.84 });

    // Poço de pedra, cruz celta, carroça, barris de carvalho, caixas e lanternas fotogramétricas
    add('furniture', 'well', -1.2, -1.8, { material: 'stone' });
    add('furniture', 'cross', 3.8, -5.4, { material: 'stone', rotationY: -0.28 });
    add('furniture', 'cart', 4.8, 2.6, { rotationY: -0.42 });
    add('furniture', 'barrel', -5.8, -4.4, { material: 'wood', rotationY: 0.3 });
    add('furniture', 'barrel', -5.1, -3.7, { material: 'wood', rotationY: 1.1 });
    add('furniture', 'crate', 6.2, -4.2, { material: 'wood', rotationY: 0.45 });
    add('furniture', 'table', -5.4, 3.8, { material: 'wood', rotationY: 0.22 });
    add('furniture', 'chair', -6.6, 3.6, { material: 'wood', rotationY: 1.4 });

    for (const [lx, lz] of [[-3.4, -6.2], [3.2, -1.4], [-3.8, 4.6], [4.2, 6.8]] as const) {
      add('light', 'lantern', lx, lz, { color: '#ffab52' });
    }
    add('light', 'campfire', 0.8, 2.4, { color: '#ff9c42' });

    // Rochas musgosas, samambaias, troncos mortos retorcidos fotogramétricos e pinheiros escuros envolvendo a aldeia
    for (const [rx, rz, rot] of [[-6.8, -11.2, 0.5], [7.4, -10.8, 1.7], [-7.6, 11.4, 2.3], [7.8, 11.2, 0.9]] as const) {
      add('vegetation', 'rock', rx, rz, { rotationY: rot });
      add('vegetation', 'bush', rx * 0.88, rz * 0.9, { rotationY: rot + 0.8 });
    }
    for (const [dx, dz, rot] of [[-13.5, -2.2, 0.7], [13.8, -1.4, 2.1], [-2.5, -13.4, 1.3]] as const) {
      add('vegetation', 'dead_tree', dx, dz, { rotationY: rot });
    }
    for (const [tx, tz] of [[-14.2, -12.5], [14.2, -12.2], [-14.4, 12.4], [14.0, 12.8], [1.8, -14.2], [-1.6, 14.2]] as const) {
      add('vegetation', 'tree', tx, tz, { material: 'wood' });
    }
  } else {
    // forest_camp estilo A Vigília: clareira orgânica na lama e musgo (vigilia_earth.jpg sem faixas retas!)
    environment = {
      backgroundColor: '#05080b',
      fogColor: '#080d13',
      ambientColor: '#7b91ab',
      timeOfDay: 'night',
      weather: 'fog',
    };
    add('floor', 'terrain', 0, 0, { material: 'grass', color: '#384234', dimensions: { x: 34, y: 0.1, z: 34 } });
    add('light', 'campfire', 0, -0.8, { color: '#ff9d42' });
    add('light', 'lantern', -2.6, 1.6, { color: '#ffb55e' });
    add('furniture', 'tent', -4.4, -3.8, { material: 'fabric', color: '#6b5642', rotationY: 0.52 });
    add('furniture', 'tent', 4.5, -3.4, { material: 'fabric', color: '#4c5946', rotationY: -0.58 });
    add('furniture', 'barrel', -3.4, -1.6, { material: 'wood', rotationY: 0.4 });
    add('furniture', 'crate', 3.6, 0.8, { material: 'wood', rotationY: -0.35 });
    add('furniture', 'table', 0.4, -4.4, { material: 'wood', rotationY: 0.12 });

    for (const [rx, rz, rot] of [[-5.6, 2.6, 0.4], [5.8, -6.2, 1.5], [-6.4, -6.4, 2.4], [4.8, 4.8, 0.9]] as const) {
      add('vegetation', 'rock', rx, rz, { rotationY: rot });
      add('vegetation', 'bush', rx * 0.82, rz * 0.82, { rotationY: rot + 1.1 });
    }
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 + (i % 2) * 0.11;
      const dist = 10.8 + (i % 4) * 1.6;
      add(
        'vegetation',
        i % 4 === 0 ? 'dead_tree' : 'tree',
        Number((Math.cos(angle) * dist).toFixed(2)),
        Number((Math.sin(angle) * dist).toFixed(2)),
        { material: 'wood', rotationY: angle },
      );
    }
  }

  return buildGeneratedScene(JSON.stringify({ environment, rooms, objects }), KNOWN_ASSETS, createId);
}
