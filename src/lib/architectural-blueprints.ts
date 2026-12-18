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
    if (/mansao|biblioteca|vigilia|ordem paranormal|casarao|solar\b|estudo oculto/.test(segment)) {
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
      backgroundColor: isDay ? '#475b6d' : '#090d14',
      fogColor: isDay ? '#566b7d' : '#0e141f',
      ambientColor: isDay ? '#cbd8e6' : '#89a0bc',
      timeOfDay: isDay ? 'day' : 'night',
      weather: isRain ? 'rain' : isFog ? 'fog' : 'clear',
    };

    // Base de concreto urbano (calçadas) + avenida asfaltada em cruz
    add('floor', 'terrain', 0, 0, { material: 'stone', color: '#585f68', dimensions: { x: 38, y: 0.1, z: 38 } });
    add('floor', 'terrain', 0, 0, { material: 'tile', color: '#2b3038', dimensions: { x: 10.5, y: 0.11, z: 38 } });
    add('floor', 'terrain', 0, -2, { material: 'tile', color: '#2e333b', dimensions: { x: 38, y: 0.11, z: 8.5 } });

    // Faixas tracejadas amarelas da avenida e faixa de pedestres branca
    for (const z of [-15, -10.5, 6.5, 11, 15.5]) {
      add('furniture', 'road_marking', 0, z, { color: '#d4a72c', dimensions: { x: 0.22, y: 0.02, z: 2.1 } });
    }
    for (const x of [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6]) {
      add('furniture', 'road_marking', x, 3.4, { color: '#dce3ec', dimensions: { x: 0.55, y: 0.02, z: 2.2 } });
      add('furniture', 'road_marking', x, -7.2, { color: '#dce3ec', dimensions: { x: 0.55, y: 0.02, z: 2.2 } });
    }

    // Edifícios urbanos alinhados nas calçadas virados para a avenida
    add('furniture', 'building_modern', -11.8, -11.8, {
      material: 'brick', color: '#2b4c66', rotationY: Math.PI / 2, dimensions: { x: 8.4, y: 6.2, z: 6.2 },
    });
    add('furniture', 'building_modern', -11.8, 9.2, {
      material: 'brick', color: '#58413a', rotationY: Math.PI / 2, dimensions: { x: 8.2, y: 5.6, z: 6.2 },
    });
    add('furniture', 'building_modern', 11.8, -11.8, {
      material: 'stone', color: '#365242', rotationY: -Math.PI / 2, dimensions: { x: 8.4, y: 5.8, z: 6.2 },
    });
    add('furniture', 'building_modern', 11.8, 9.2, {
      material: 'stone', color: '#474c54', rotationY: -Math.PI / 2, dimensions: { x: 8.0, y: 5.4, z: 6.2 },
    });

    // Postes urbanos modernos alinhados no meio-fio apontando para a pista
    for (const z of [-12.5, -5.5, 5.5, 13.5]) {
      add('light', 'streetlight', -5.6, z, { color: '#ffd494', rotationY: Math.PI / 2 });
      add('light', 'streetlight', 5.6, z, { color: '#ffd494', rotationY: -Math.PI / 2 });
    }

    // Viaturas policiais, carros civis e bloqueio de quarentena organizados na via
    const alt = variation % 2 === 1;
    add('furniture', 'police_car', -2.2, -3.6, { rotationY: alt ? 0.38 : 0.24 });
    add('furniture', 'police_car', 2.4, -10.8, { rotationY: -0.18 });
    add('furniture', 'car', 2.6, 8.8, { color: '#4a5d70', rotationY: 0.04 });
    add('furniture', 'car', -2.7, 13.2, { color: '#6b3333', rotationY: -0.08 });
    add('furniture', 'car', 11.5, -2.2, { color: '#3d4852', rotationY: Math.PI / 2 + 0.12 });

    // Barricadas policiais, caçambas nos becos e máquina de refrigerante na calçada
    add('furniture', 'barricade', 0.4, -4.6, { rotationY: -0.15 });
    add('furniture', 'barricade', -2.8, -12.8, { rotationY: 0.05 });
    add('furniture', 'barricade', 7.4, -2.0, { rotationY: Math.PI / 2 });
    add('furniture', 'dumpster', -11.2, -4.8, { color: '#2b4a3c', rotationY: 0 });
    add('furniture', 'dumpster', 11.2, 2.2, { color: '#2c3e50', rotationY: Math.PI });
    add('furniture', 'vending_machine', -7.9, 6.2, { color: '#7c2424', rotationY: Math.PI / 2 });
    add('furniture', 'bench', -6.2, 9.5, { material: 'metal', color: '#48515a', rotationY: Math.PI / 2 });
    add('furniture', 'crate', 7.9, 6.4, { material: 'metal', color: '#4c5661' });
  } else if (archetype === 'modern_laboratory') {
    environment = {
      backgroundColor: '#06090e',
      fogColor: '#080c14',
      ambientColor: '#a8c7e0',
      timeOfDay: 'night',
      weather: 'clear',
    };

    // 4 salas conectadas em corte arquitetônico 3/4:
    // 1) Laboratório Bioquímico Central
    rooms.push({
      x: 0, z: -1, width: 14, depth: 12, height: 3.3,
      floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#5c6b75', wallColor: '#7a8791',
      openings: [
        { side: 'south', offset: 0, width: 1.8, type: 'door' },
        { side: 'west', offset: 0, width: 1.6, type: 'door' },
        { side: 'east', offset: 0, width: 1.6, type: 'door' },
        { side: 'north', offset: -3.5, width: 2.4, type: 'window' },
        { side: 'north', offset: 3.5, width: 2.4, type: 'window' },
      ],
    });
    // 2) Câmara de Descontaminação / Entrada (Sul)
    rooms.push({
      x: 0, z: 8, width: 10, depth: 6, height: 3.2,
      floorMaterial: 'tile', wallMaterial: 'metal', floorColor: '#4e5963', wallColor: '#6d7882',
      openings: [
        { side: 'north', offset: 0, width: 1.8, type: 'opening' },
        { side: 'south', offset: 0, width: 1.8, type: 'door' },
      ],
    });
    // 3) Sala de Servidores & Controle (Oeste)
    rooms.push({
      x: -11, z: -1, width: 8, depth: 12, height: 3.3,
      floorMaterial: 'tile', wallMaterial: 'metal', floorColor: '#4b5661', wallColor: '#697580',
      openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
    });
    // 4) Ala Médica & Quarentena (Leste)
    rooms.push({
      x: 11, z: -1, width: 8, depth: 12, height: 3.3,
      floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#596770', wallColor: '#78858f',
      openings: [{ side: 'west', offset: 0, width: 1.6, type: 'opening' }],
    });

    // Cápsulas criogênicas alinhadas na parede norte do laboratório central
    for (const tx of [-4.6, -1.6, 1.6, 4.6]) {
      add('furniture', 'lab_tank', tx, -5.6, { material: 'glass', color: variation % 2 ? '#38bdf8' : '#3ce0b5' });
    }
    // Duas ilhas simétricas de bancadas científicas com banquetas alinhadas
    for (const bx of [-3.1, 3.1]) {
      add('furniture', 'workbench', bx, -1.2, { material: 'metal', color: '#55616b', rotationY: 0 });
      add('furniture', 'stool', bx - 0.6, 0.05, { material: 'metal' });
      add('furniture', 'stool', bx + 0.6, 0.05, { material: 'metal' });
    }
    add('furniture', 'computer', -3.1, 2.4, { material: 'metal', rotationY: Math.PI });
    add('furniture', 'stool', -3.1, 1.3, { material: 'metal' });
    add('furniture', 'sink', -6.2, -3.4, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'sink', -6.2, 2.8, { material: 'metal', rotationY: Math.PI / 2 });

    // Câmara de descontaminação (Sul)
    add('furniture', 'locker', -4.2, 6.4, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'locker', -4.2, 8.0, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'locker', -4.2, 9.6, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'vending_machine', 4.1, 6.2, { color: '#24587c', rotationY: -Math.PI / 2 });
    add('furniture', 'bench', 3.4, 8.8, { material: 'metal', color: '#525c66', rotationY: Math.PI / 2 });

    // Sala de Servidores & Controle (Oeste)
    for (const sx of [-13.6, -12.1, -10.6, -9.1]) {
      add('furniture', 'server_rack', sx, -6.1, { material: 'metal', rotationY: 0 });
    }
    add('furniture', 'control_panel', -14.2, -1.5, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'control_panel', -14.2, 0.8, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'computer', -10.8, 1.5, { material: 'metal', rotationY: 0 });
    add('furniture', 'chair', -10.8, 2.7, { material: 'metal', color: '#2f3640' });
    add('furniture', 'filing_cabinet', -8.2, 3.8, { material: 'metal', rotationY: -Math.PI / 2 });

    // Ala Médica / Quarentena (Leste)
    for (const sz of [-4.4, -0.8, 2.8]) {
      add('furniture', 'stretcher', 12.6, sz, { material: 'metal', rotationY: Math.PI / 2 });
    }
    add('furniture', 'sink', 10.2, -6.2, { material: 'metal', rotationY: 0 });
    add('furniture', 'filing_cabinet', 12.4, -6.2, { material: 'metal', rotationY: 0 });

    // Luzes frias de teto (sem postes no chão!)
    for (const [lx, lz] of [[-3.2, -3.2], [3.2, -3.2], [0, 2.2], [0, 8], [-11, -1], [11, -1]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#cde8ff' });
    }
  } else if (archetype === 'police_station') {
    rooms.push(
      {
        x: 0, z: -1, width: 14, depth: 12, height: 3.3,
        floorMaterial: 'wood', wallMaterial: 'plaster', floorColor: '#6e5846', wallColor: '#7d8288',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'opening' },
          { side: 'west', offset: -1, width: 1.6, type: 'door' },
          { side: 'north', offset: 0, width: 2.4, type: 'window' },
        ],
      },
      {
        x: 0, z: 7.5, width: 14, depth: 5, height: 3.2,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#5f656b', wallColor: '#7d8288',
        openings: [
          { side: 'north', offset: 0, width: 1.8, type: 'opening' },
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
        ],
      },
      {
        x: -10.5, z: -1, width: 7, depth: 12, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#545a61', wallColor: '#727880',
        openings: [{ side: 'east', offset: -1, width: 1.6, type: 'opening' }],
      },
    );

    // 4 estações de detetives alinhadas em grade 2x2
    for (const [dx, dz] of [[-3.2, -2.6], [3.2, -2.6], [-3.2, 1.4], [3.2, 1.4]]) {
      add('furniture', 'desk', dx, dz, { material: 'wood', color: '#5d4330', rotationY: 0 });
      add('furniture', 'chair', dx, dz + 1.05, { material: 'metal', color: '#2b3038' });
    }
    for (const fx of [-5.2, -3.8, 3.8, 5.2]) {
      add('furniture', 'filing_cabinet', fx, -6.2, { material: 'metal', rotationY: 0 });
    }
    add('furniture', 'bookshelf', -6.2, -4.2, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'locker', 6.2, -4.2, { material: 'metal', rotationY: -Math.PI / 2 });

    // Recepção
    add('furniture', 'counter', -2.8, 5.8, { material: 'wood', color: '#543b2a', rotationY: 0 });
    add('furniture', 'bench', 4.2, 7.6, { material: 'wood', rotationY: -Math.PI / 2 });
    add('furniture', 'vending_machine', -6.1, 7.6, { color: '#7c2424', rotationY: Math.PI / 2 });

    // Sala de interrogatório (Oeste)
    add('furniture', 'table', -10.5, -1.2, { material: 'metal', color: '#4f565e', rotationY: 0 });
    add('furniture', 'chair', -10.5, -2.4, { material: 'metal', color: '#2d333b' });
    add('furniture', 'chair', -10.5, 0.0, { material: 'metal', color: '#2d333b' });
    add('furniture', 'filing_cabinet', -13.2, -5.8, { material: 'metal', rotationY: 0 });

    for (const [lx, lz] of [[-3, -1], [3, -1], [0, 7.5], [-10.5, -1]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffe5bf' });
    }
  } else if (archetype === 'hospital_clinic') {
    rooms.push(
      {
        x: 0, z: 0, width: 14, depth: 12, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#69777d', wallColor: '#889499',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: 0, width: 1.6, type: 'door' },
        ],
      },
      {
        x: -10.5, z: 0, width: 7, depth: 12, height: 3.3,
        floorMaterial: 'tile', wallMaterial: 'plaster', floorColor: '#5c6a70', wallColor: '#7d8a8f',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );
    for (const [sx, sz] of [[-4.2, -3.5], [0, -3.5], [4.2, -3.5], [4.2, 1.8]]) {
      add('furniture', 'stretcher', sx, sz, { material: 'metal', rotationY: 0 });
    }
    add('furniture', 'counter', -3.5, 3.6, { material: 'metal', color: '#606d75', rotationY: 0 });
    add('furniture', 'sink', -6.2, -1.5, { material: 'metal', rotationY: Math.PI / 2 });
    add('furniture', 'vending_machine', -6.2, 3.8, { color: '#2b5f82', rotationY: Math.PI / 2 });
    add('furniture', 'workbench', -10.5, -2.5, { material: 'metal', rotationY: 0 });
    add('furniture', 'lab_tank', -12.4, -4.8, { material: 'glass', color: '#38bdf8' });
    add('furniture', 'filing_cabinet', -8.2, -4.8, { material: 'metal', rotationY: 0 });
    for (const [lx, lz] of [[-3, -2], [3, -2], [0, 3], [-10.5, 0]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#d8eeff' });
    }
  } else if (archetype === 'investigation_mansion') {
    rooms.push(
      {
        x: 0, z: 0, width: 14, depth: 12, height: 3.4,
        floorMaterial: 'wood', wallMaterial: 'plaster', floorColor: '#6b4f3a', wallColor: '#7d7265',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: 0, width: 1.6, type: 'door' },
          { side: 'north', offset: 4, width: 2.0, type: 'window' },
          { side: 'north', offset: -4, width: 2.0, type: 'window' },
        ],
      },
      {
        x: -11, z: 0, width: 8, depth: 12, height: 3.4,
        floorMaterial: 'wood', wallMaterial: 'plaster', floorColor: '#5e4532', wallColor: '#73685c',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );

    add('furniture', 'fireplace', 0, -5.3, { material: 'stone', rotationY: 0 });
    add('furniture', 'rug', 0, -1.4, { material: 'fabric', color: '#6e2b2f', dimensions: { x: 4.8, y: 0.04, z: 3.6 } });
    add('furniture', 'table', 0, -1.4, { material: 'wood' });
    add('light', 'candle', 0, -1.4, { color: '#ffcc7a' });
    add('furniture', 'chair', -1.8, -1.4, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'chair', 1.8, -1.4, { material: 'wood', rotationY: -Math.PI / 2 });
    add('furniture', 'sofa', 0, -3.3, { material: 'fabric', color: '#5b3438', rotationY: 0 });
    add('furniture', 'bookshelf', -6.2, -3.6, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'bookshelf', -6.2, 3.2, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'cabinet', 5.8, -5.2, { material: 'wood', rotationY: 0 });
    add('furniture', 'desk', 4.4, 2.6, { material: 'wood', rotationY: Math.PI });
    add('furniture', 'chair', 4.4, 1.4, { material: 'wood' });

    // Biblioteca Ocultista (Oeste)
    for (const bx of [-13.4, -11.0, -8.6]) {
      add('furniture', 'bookshelf', bx, -5.3, { material: 'wood', rotationY: 0 });
    }
    add('furniture', 'altar', -11, 0, { material: 'marble', color: '#6e6a64', rotationY: 0 });
    add('light', 'candle', -11, 0, { color: '#ffb86b' });
    add('furniture', 'cabinet', -14.2, 2.5, { material: 'wood', rotationY: Math.PI / 2 });

    for (const [lx, lz] of [[-3.5, -2], [3.5, -2], [0, 3], [-11, 0]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffcb8a' });
    }
  } else if (archetype === 'medieval_tavern') {
    rooms.push({
      x: 0, z: 0, width: 16, depth: 14, height: 3.3,
      floorMaterial: 'wood', wallMaterial: 'stone', floorColor: '#694b34', wallColor: '#786c5f',
      openings: [
        { side: 'south', offset: 0, width: 1.8, type: 'door' },
        { side: 'north', offset: 4.5, width: 2.0, type: 'window' },
      ],
    });
    add('furniture', 'fireplace', 0, -6.3, { material: 'stone', rotationY: 0 });
    add('furniture', 'counter', -4.6, -3.5, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'stool', -3.3, -4.4, { material: 'wood' });
    add('furniture', 'stool', -3.3, -3.5, { material: 'wood' });
    add('furniture', 'stool', -3.3, -2.6, { material: 'wood' });
    add('furniture', 'barrel', -6.8, -5.8, { material: 'wood' });
    add('furniture', 'barrel', -6.8, -4.7, { material: 'wood' });
    add('furniture', 'shelf', -6.8, -2.2, { material: 'wood', rotationY: Math.PI / 2 });

    for (const [tx, tz] of [[2.6, -2.6], [2.6, 2.2], [-3.2, 2.4]]) {
      add('furniture', 'table', tx, tz, { material: 'wood' });
      add('light', 'candle', tx, tz, { color: '#ffc575' });
      add('furniture', 'chair', tx - 1.45, tz, { material: 'wood' });
      add('furniture', 'chair', tx + 1.45, tz, { material: 'wood' });
    }
    for (const [lx, lz] of [[-4, -1], [3, -1], [0, 4]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffc278' });
    }
  } else if (archetype === 'gothic_church') {
    rooms.push({
      x: 0, z: 0, width: 16, depth: 20, height: 3.8,
      floorMaterial: 'stone', wallMaterial: 'stone', floorColor: '#666560', wallColor: '#75726b',
      openings: [
        { side: 'south', offset: 0, width: 2.2, type: 'door' },
        { side: 'north', offset: -4, width: 2.0, type: 'window' },
        { side: 'north', offset: 4, width: 2.0, type: 'window' },
      ],
    });
    add('furniture', 'rug', 0, 0, { material: 'fabric', color: '#6e242a', dimensions: { x: 2.4, y: 0.04, z: 16 } });
    add('furniture', 'altar', 0, -7.2, { material: 'marble', color: '#8f8b84' });
    add('furniture', 'cross', 0, -8.8, { material: 'stone' });
    add('light', 'candle', -0.7, -7.2, { color: '#ffd089' });
    add('light', 'candle', 0.7, -7.2, { color: '#ffd089' });
    for (const pz of [-6, -2, 2, 6]) {
      add('furniture', 'pillar', -6.2, pz, { material: 'stone' });
      add('furniture', 'pillar', 6.2, pz, { material: 'stone' });
    }
    for (const bz of [-2.8, -0.4, 2.0, 4.4, 6.8]) {
      add('furniture', 'bench', -3.2, bz, { material: 'wood', rotationY: 0 });
      add('furniture', 'bench', 3.2, bz, { material: 'wood', rotationY: 0 });
    }
    for (const [lx, lz] of [[0, -6], [-3.5, 1], [3.5, 1]]) {
      add('light', 'ceiling_light', lx, lz, { color: '#ffd296' });
    }
  } else if (archetype === 'crypt_dungeon') {
    rooms.push(
      {
        x: 0, z: 0, width: 14, depth: 16, height: 3.4,
        floorMaterial: 'stone', wallMaterial: 'brick', floorColor: '#585a5c', wallColor: '#635f5b',
        openings: [
          { side: 'south', offset: 0, width: 1.8, type: 'door' },
          { side: 'west', offset: -2, width: 1.6, type: 'door' },
        ],
      },
      {
        x: -10.5, z: -2, width: 7, depth: 10, height: 3.4,
        floorMaterial: 'stone', wallMaterial: 'brick', floorColor: '#505254', wallColor: '#5d5956',
        openings: [{ side: 'east', offset: 0, width: 1.6, type: 'opening' }],
      },
    );
    for (const pz of [-4.5, 0, 4.5]) {
      add('furniture', 'pillar', -4.8, pz, { material: 'stone' });
      add('furniture', 'pillar', 4.8, pz, { material: 'stone' });
    }
    add('furniture', 'altar', 0, -5.6, { material: 'stone' });
    add('furniture', 'statue', -3.2, -6.4, { material: 'stone' });
    add('furniture', 'statue', 3.2, -6.4, { material: 'stone' });
    add('furniture', 'coffin', -10.5, -4.5, { material: 'stone' });
    add('furniture', 'coffin', -10.5, -0.5, { material: 'stone' });
    add('furniture', 'chest', 4.8, -6.2, { material: 'wood' });
    for (const [tx, tz] of [[-6.1, -3], [-6.1, 3], [0, -7.1], [-13.2, -2]]) {
      add('light', 'torch', tx, tz, { color: '#ff9b47' });
    }
  } else if (archetype === 'medieval_village') {
    add('floor', 'terrain', 0, 0, { material: 'grass', color: '#3b5234', dimensions: { x: 36, y: 0.1, z: 36 } });
    add('floor', 'terrain', 0, 0, { material: 'dirt', color: '#63503d', dimensions: { x: 6, y: 0.11, z: 36 } });
    add('floor', 'terrain', 0, -1, { material: 'stone', color: '#696863', dimensions: { x: 14, y: 0.12, z: 12 } });
    add('furniture', 'well', 0, -1.5, { material: 'stone' });
    add('furniture', 'house', -10.5, -7.5, { rotationY: Math.PI / 2 });
    add('furniture', 'house', -10.5, 6.5, { rotationY: Math.PI / 2 });
    add('furniture', 'house', 10.5, -7.5, { rotationY: -Math.PI / 2 });
    add('furniture', 'house', 10.5, 6.5, { rotationY: -Math.PI / 2 });
    add('furniture', 'market_stall', -5.2, -0.5, { rotationY: Math.PI / 2 });
    add('furniture', 'cart', 5.4, 2.2, { rotationY: -0.2 });
    for (const lz of [-8, 0, 8]) {
      add('light', 'lantern', -3.6, lz, { color: '#ffc275' });
      add('light', 'lantern', 3.6, lz, { color: '#ffc275' });
    }
    for (const [tx, tz] of [[-15, -14], [15, -14], [-15, 14], [15, 14], [-15, 0], [15, 0]]) {
      add('vegetation', 'tree', tx, tz, { material: 'wood' });
    }
  } else {
    // forest_camp
    add('floor', 'terrain', 0, 0, { material: 'grass', color: '#395233', dimensions: { x: 34, y: 0.1, z: 34 } });
    add('floor', 'terrain', 0, 0, { material: 'dirt', color: '#5c4938', dimensions: { x: 4.5, y: 0.11, z: 34 } });
    add('light', 'campfire', 0, -1.2, { color: '#ffad55' });
    add('furniture', 'tent', -4.6, -4.2, { material: 'fabric', color: '#786048', rotationY: 0.45 });
    add('furniture', 'tent', 4.6, -4.2, { material: 'fabric', color: '#56664e', rotationY: -0.45 });
    add('furniture', 'bench', -2.3, -1.2, { material: 'wood', rotationY: Math.PI / 2 });
    add('furniture', 'bench', 2.3, -1.2, { material: 'wood', rotationY: -Math.PI / 2 });
    add('furniture', 'crate', 4.2, 1.4, { material: 'wood' });
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 11.5 + (i % 3) * 2.1;
      add('vegetation', i % 5 === 0 ? 'dead_tree' : 'tree', Math.cos(angle) * dist, Math.sin(angle) * dist, {
        material: 'wood',
      });
    }
  }

  return buildGeneratedScene(JSON.stringify({ environment, rooms, objects }), KNOWN_ASSETS, createId);
}
