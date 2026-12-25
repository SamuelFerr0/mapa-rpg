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
    if (text.includes('vale') || text.includes('valley')) biome = 'valley';
    else if (text.includes('pântano') || text.includes('pantano') || text.includes('swamp')) biome = 'swamp';
    else if (text.includes('montanha') || text.includes('mountain')) biome = 'mountainous';
    else if (text.includes('neve') || text.includes('snow')) biome = 'snowy';
    else if (text.includes('costa') || text.includes('praia') || text.includes('coast')) biome = 'coast';
    else if (text.includes('urbano') || text.includes('cidade') || text.includes('urban')) biome = 'urban';
    else if (text.includes('abandonad') || text.includes('deteriorad') || text.includes('sombri')) biome = 'blighted';
    else if (text.includes('floresta densa')) biome = 'dense_forest';
    else if (text.includes('rural') || text.includes('fazenda')) biome = 'rural';
  }

  let defaultStyle: ArchitecturalStyle = brief.architecturalStyle ?? 'medieval_european';
  if (!brief.architecturalStyle) {
    if (text.includes('gótic') || text.includes('gothic')) defaultStyle = 'gothic';
    else if (text.includes('abandonad')) defaultStyle = 'abandoned';
    else if (text.includes('vitorian')) defaultStyle = 'victorian';
    else if (text.includes('industrial')) defaultStyle = 'industrial';
    else if (text.includes('rural')) defaultStyle = 'rural';
    else if (text.includes('sombri')) defaultStyle = 'dark_fantasy';
  }

  const buildings: InterpretedBuildingSpec[] = [];

  if (brief.scope === 'interior') {
    const fn: BuildingFunction = text.includes('laborat')
      ? 'laboratory'
      : text.includes('ferraria') || text.includes('forja')
      ? 'smithy'
      : text.includes('igreja') || text.includes('templo')
        ? 'church'
        : text.includes('mansão') || text.includes('mansao')
          ? 'mansion'
          : text.includes('taverna') || text.includes('estalagem')
            ? 'tavern'
            : 'rural_house';

    buildings.push({
      name: brief.name,
      buildingFunction: fn,
      style: fn === 'laboratory' && !brief.architecturalStyle ? (text.includes('abandonad') ? 'abandoned' : 'contemporary') : defaultStyle,
      floorCount: fn === 'mansion' ? 2 : 1,
      hasBasement: text.includes('porão') || text.includes('porao') || fn === 'mansion',
    });
  } else {
    if (text.includes('ferraria') || text.includes('forja')) {
      buildings.push({ name: 'Ferraria', buildingFunction: 'smithy', style: defaultStyle });
    }
    if (text.includes('laborat')) {
      buildings.push({ name: 'Laboratório', buildingFunction: 'laboratory', style: brief.architecturalStyle ?? 'contemporary' });
    }
    if (text.includes('igreja') || text.includes('capela') || text.includes('templo')) {
      buildings.push({ name: 'Igreja Antiga', buildingFunction: 'church', style: defaultStyle });
    }
    if (text.includes('mansão') || text.includes('mansao') || text.includes('castelo')) {
      buildings.push({
        name: brief.name.includes('Mansão') ? brief.name : 'Mansão',
        buildingFunction: 'mansion',
        style: defaultStyle,
        floorCount: 2,
        hasBasement: text.includes('porão') || text.includes('porao') || true,
      });
    }
    if (text.includes('taverna') || text.includes('estalagem')) {
      buildings.push({ name: 'Taverna', buildingFunction: 'tavern', style: defaultStyle, floorCount: 2 });
    }
    if (text.includes('casa') || text.includes('vila') || buildings.length === 0) {
      const houseCount = text.includes('vila') ? 4 : 1;
      for (let i = 0; i < houseCount; i++) {
        buildings.push({
          name: `Casa ${i + 1}`,
          buildingFunction: 'rural_house',
          style: i % 2 === 0 ? defaultStyle : 'rural',
        });
      }
    }
  }

  return {
    biome,
    defaultStyle,
    buildings,
    hasPlaza: text.includes('praça') || text.includes('praca') || text.includes('vila'),
    hasStream: text.includes('riacho') || text.includes('rio') || text.includes('stream'),
    timeOfDay: text.includes('noite') || text.includes('night') ? 'night' : text.includes('crepúsculo') ? 'dusk' : 'day',
    weather: text.includes('neblina') || text.includes('névoa') ? 'mist' : text.includes('chuva') ? 'rain' : 'clear',
  };
}
