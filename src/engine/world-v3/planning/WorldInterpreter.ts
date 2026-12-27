import type {
  ArchitecturalStyle,
  BiomeType,
  BuildingFunction,
  WorldBrief,
} from '../schemas/WorldBrief.schema';

export interface InterpretedBuildingSpec {
  name: string;
  buildingFunction: BuildingFunction;
  style: ArchitecturalStyle;
  floorCount?: number;
  hasBasement?: boolean;
}

export interface InterpretedWorldPlan {
  biome: BiomeType;
  defaultStyle: ArchitecturalStyle;
  buildings: InterpretedBuildingSpec[];
  hasPlaza: boolean;
  hasStream: boolean;
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  weather: 'clear' | 'overcast' | 'mist' | 'rain' | 'snow';
}

/**
 * Semantic interpreter that converts a WorldBrief (from AI GM or campaign)
 * into a structured spatial & architectural plan without relying on rigid fixed-coordinate templates.
 */
export function interpretWorldBrief(brief: WorldBrief): InterpretedWorldPlan {
  const text = `${brief.name} ${brief.description} ${brief.requirements.join(' ')}`.toLowerCase();

  let biome: BiomeType = brief.biome ?? 'temperate_forest';
  if (!brief.biome) {
    if (text.includes('neve') || text.includes('nevad') || text.includes('snow') || text.includes('inverno') || text.includes('gelo')) biome = 'snowy';
    else if (text.includes('pântano') || text.includes('pantano') || text.includes('swamp')) biome = 'swamp';
    else if (text.includes('costa') || text.includes('praia') || text.includes('coast') || text.includes('fiorde') || text.includes('porto')) biome = 'coast';
    else if (text.includes('vale') || text.includes('valley')) biome = 'valley';
    else if (text.includes('montanha') || text.includes('mountain')) biome = 'mountainous';
    else if (text.includes('urbano') || text.includes('metrópole') || text.includes('urban')) biome = 'urban';
    else if (text.includes('abandonad') || text.includes('deteriorad') || text.includes('sombri')) biome = 'blighted';
    else if (text.includes('floresta densa')) biome = 'dense_forest';
    else if (text.includes('rural') || text.includes('fazenda')) biome = 'rural';
  }

  const isViking = /\b(viking|n[oó]rdic|longhouse|jarl|hidromel|valhalla)\b/.test(text);
  let defaultStyle: ArchitecturalStyle = brief.architecturalStyle ?? 'medieval_european';
  if (!brief.architecturalStyle) {
    if (isViking) defaultStyle = 'rural';
    else if (text.includes('gótic') || text.includes('gothic')) defaultStyle = 'gothic';
    else if (text.includes('abandonad')) defaultStyle = 'abandoned';
    else if (text.includes('vitorian')) defaultStyle = 'victorian';
    else if (text.includes('industrial')) defaultStyle = 'industrial';
    else if (text.includes('rural')) defaultStyle = 'rural';
    else if (text.includes('sombri')) defaultStyle = 'dark_fantasy';
  }

  const isCity = /\b(cidade|capital|metr[oó]pole|town|city)\b/.test(text);
  const isSettlement = isCity || /\b(vila|vilarejo|aldeia|povoado|village|acampamento)\b/.test(text);
  const buildings: InterpretedBuildingSpec[] = [];

  const detectSingleFunction = (): BuildingFunction => {
    if (text.includes('laborat')) return 'laboratory';
    if (text.includes('clínic') || text.includes('clinic') || text.includes('hospital') || text.includes('enfermaria')) return 'clinic';
    if (text.includes('prisão') || text.includes('prisao') || text.includes('cadeia') || text.includes('calabouço') || text.includes('masmorra')) return 'prison';
    if (text.includes('escritório') || text.includes('escritorio')) return 'office';
    if (text.includes('loja') || text.includes('empório') || text.includes('emporio') || text.includes('boticário') || text.includes('padaria')) return 'shop';
    if (text.includes('guarita') || text.includes('quartel') || text.includes('posto da guarda')) return 'guardhouse';
    if (text.includes('armazém') || text.includes('armazem') || text.includes('depósito') || text.includes('deposito')) return 'warehouse';
    if (text.includes('torre')) return 'tower';
    if (text.includes('ferraria') || text.includes('forja')) return 'smithy';
    if (text.includes('igreja') || text.includes('capela') || text.includes('templo') || text.includes('catedral')) return 'church';
    if (text.includes('mansão') || text.includes('mansao') || text.includes('castelo') || text.includes('palacete')) return 'mansion';
    if (text.includes('taverna') || text.includes('estalagem') || text.includes('salão comunal') || text.includes('longhouse')) return 'tavern';
    return 'rural_house';
  };

  if (brief.scope === 'interior') {
    const fn = detectSingleFunction();
    const modernFn = fn === 'laboratory' || fn === 'clinic' || fn === 'office';
    buildings.push({
      name: brief.name,
      buildingFunction: fn,
      style: modernFn && !brief.architecturalStyle ? (text.includes('abandonad') ? 'abandoned' : 'contemporary') : defaultStyle,
      floorCount: fn === 'mansion' || fn === 'tavern' || fn === 'tower' ? 2 : 1,
      hasBasement: text.includes('porão') || text.includes('porao') || fn === 'mansion',
    });
  } else {
    if (text.includes('ferraria') || text.includes('forja')) {
      buildings.push({ name: isViking ? 'Forja Nórdica' : 'Ferraria', buildingFunction: 'smithy', style: defaultStyle });
    }
    if (text.includes('laborat')) {
      buildings.push({ name: 'Laboratório', buildingFunction: 'laboratory', style: brief.architecturalStyle ?? 'contemporary' });
    }
    if (text.includes('clínic') || text.includes('clinic') || text.includes('hospital')) {
      buildings.push({ name: 'Clínica', buildingFunction: 'clinic', style: brief.architecturalStyle ?? 'contemporary' });
    }
    if (text.includes('prisão') || text.includes('prisao') || text.includes('cadeia')) {
      buildings.push({ name: 'Prisão', buildingFunction: 'prison', style: defaultStyle });
    }
    if (text.includes('escritório') || text.includes('escritorio')) {
      buildings.push({ name: 'Escritório', buildingFunction: 'office', style: brief.architecturalStyle ?? 'contemporary' });
    }
    if (text.includes('loja') || text.includes('empório') || text.includes('emporio') || text.includes('boticário') || text.includes('padaria')) {
      buildings.push({ name: 'Loja', buildingFunction: 'shop', style: defaultStyle });
    }
    if (text.includes('guarita') || text.includes('quartel') || text.includes('posto da guarda')) {
      buildings.push({ name: 'Guarita da Guarda', buildingFunction: 'guardhouse', style: defaultStyle, floorCount: 2 });
    }
    if (text.includes('armazém') || text.includes('armazem') || text.includes('depósito') || text.includes('deposito')) {
      buildings.push({ name: 'Armazém', buildingFunction: 'warehouse', style: defaultStyle, floorCount: 1 });
    }
    if (/\btorre\b/.test(text)) {
      buildings.push({ name: 'Torre de Vigia', buildingFunction: 'tower', style: defaultStyle, floorCount: 3 });
    }
    if (text.includes('igreja') || text.includes('capela') || text.includes('templo') || text.includes('catedral')) {
      buildings.push({
        name: isViking ? 'Templo Nórdico' : text.includes('catedral') ? 'Catedral' : isCity ? 'Igreja' : 'Igreja Antiga',
        buildingFunction: 'church',
        style: defaultStyle,
      });
    }
    if (text.includes('mansão') || text.includes('mansao') || text.includes('castelo') || text.includes('palacete')) {
      buildings.push({
        name: /mans[aã]o|castelo|palacete/i.test(brief.name) ? brief.name : 'Mansão',
        buildingFunction: 'mansion',
        style: defaultStyle === 'medieval_european' ? 'gothic' : defaultStyle,
        floorCount: 2,
        hasBasement: true,
      });
    }
    if (text.includes('taverna') || text.includes('estalagem') || text.includes('salão comunal') || text.includes('longhouse')) {
      buildings.push({ name: isViking ? 'Salão de Hidromel' : 'Taverna', buildingFunction: 'tavern', style: defaultStyle, floorCount: 2 });
    }
    if (isCity && !isViking) {
      const hasFn = (fn: BuildingFunction) => buildings.some((b) => b.buildingFunction === fn);
      const urbanStyles: ArchitecturalStyle[] = ['medieval_european', 'victorian', 'colonial'];
      if (!hasFn('tavern')) buildings.push({ name: 'Taverna Real', buildingFunction: 'tavern', style: defaultStyle, floorCount: 2 });
      if (!hasFn('smithy')) buildings.push({ name: 'Ferraria', buildingFunction: 'smithy', style: defaultStyle, floorCount: 1 });
      if (!hasFn('church')) buildings.push({ name: 'Igreja da Praça', buildingFunction: 'church', style: defaultStyle, floorCount: 1 });
      if (!hasFn('shop')) {
        buildings.push({ name: 'Empório', buildingFunction: 'shop', style: urbanStyles[0], floorCount: 2 });
        buildings.push({ name: 'Boticário', buildingFunction: 'shop', style: urbanStyles[2], floorCount: 2 });
      }
      if (!hasFn('guardhouse') && !hasFn('tower')) {
        buildings.push({ name: 'Guarita da Guarda', buildingFunction: 'guardhouse', style: 'gothic', floorCount: 2 });
      }
      if (!hasFn('warehouse')) {
        buildings.push({ name: 'Armazém', buildingFunction: 'warehouse', style: 'medieval_european', floorCount: 1 });
      }
      const houseCount = 4;
      for (let i = 0; i < houseCount; i++) {
        buildings.push({
          name: `Sobrado ${i + 1}`,
          buildingFunction: 'rural_house',
          style: urbanStyles[i % urbanStyles.length],
          floorCount: i < 3 ? 2 : 1,
        });
      }
    } else if (isSettlement || buildings.length === 0) {
      // Só adiciona casas rurais se for um assentamento/vila OU se nenhum prédio específico foi detectado
      const houseCount = isSettlement ? 5 : 1;
      for (let i = 0; i < houseCount; i++) {
        buildings.push({
          name: isViking ? `Cabana Nórdica ${i + 1}` : `Casa ${i + 1}`,
          buildingFunction: 'rural_house',
          style: isViking ? 'rural' : i % 2 === 0 ? defaultStyle : 'rural',
        });
      }
    }
  }

  return {
    biome,
    defaultStyle,
    buildings,
    hasPlaza: text.includes('praça') || text.includes('praca') || isSettlement,
    hasStream: text.includes('riacho') || text.includes('rio') || text.includes('stream') || text.includes('fiorde'),
    timeOfDay: text.includes('noite') || text.includes('night') ? 'night' : text.includes('crepúsculo') || text.includes('entardecer') ? 'dusk' : 'day',
    weather:
      text.includes('nevasca') || text.includes('nevando')
        ? 'snow'
        : text.includes('neblina') || text.includes('névoa')
          ? 'mist'
          : text.includes('chuva')
            ? 'rain'
            : 'clear',
  };
}
