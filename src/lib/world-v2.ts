import type { SceneObject } from '@/types';
import {
  buildGothicMansionComplex,
  buildRuralHouseComplex,
  buildSmithyComplex,
} from './architecture-archetypes';
import { buildSemanticGridScene } from './procedural-layout';
import type { SceneEnvironment } from './scene-builder';
import { validateAndRepairScene } from './spatial-validator';
import { getTerrainMaterial } from './terrain-materials';
import { OPEN_WORLD_LIMIT } from './world-blueprint';

export interface WorldBrief {
  version: '2.0';
  rawDescription: string;
  scenarioType: 'village' | 'mansion' | 'rural' | 'dungeon' | 'forest' | 'city';
  biome: 'temperate_forest' | 'rural_valley' | 'mountainous' | 'urban';
  relief: 'flat' | 'hills' | 'mountainous' | 'river_valley';
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  weather: 'clear' | 'fog' | 'rain';
  abandoned: boolean;
  includeBasement: boolean;
  minFloors: number;
  hasStreamOrRiver: boolean;
  requiredElements: string[];
}

export interface WorldPlan {
  brief: WorldBrief;
  terrainObjects: SceneObject[];
  buildingObjects: SceneObject[];
  environment: SceneEnvironment;
}

export interface FidelityReport {
  passed: boolean;
  missingElements: string[];
  checkedElements: string[];
}

export function parseWorldBriefFromDescription(description: string): WorldBrief {
  const lower = description.toLowerCase();
  const requiredElements: string[] = [];

  if (/ferraria|fornalha|bigorna/.test(lower)) requiredElements.push('ferraria');
  if (/mans[aã]o/.test(lower)) requiredElements.push('mansao');
  if (/por[aã]o/.test(lower)) requiredElements.push('porao');
  if (/biblioteca/.test(lower)) requiredElements.push('biblioteca');
  if (/varanda/.test(lower)) requiredElements.push('varanda');
  if (/riacho|rio\b|lago/.test(lower)) requiredElements.push('agua');
  if (/pra[cç]a/.test(lower)) requiredElements.push('praca');

  const scenarioType: WorldBrief['scenarioType'] = /mans[aã]o/.test(lower)
    ? 'mansion'
    : /casa rural|s[ií]tio|ch[aá]cara|isolada/.test(lower)
      ? 'rural'
      : /masmorra|cripta|dungeon/.test(lower)
        ? 'dungeon'
        : /vila|vilarejo|aldeia/.test(lower)
          ? 'village'
          : /cidade|urbano|delegacia/.test(lower)
            ? 'city'
            : 'forest';

  return {
    version: '2.0',
    rawDescription: description,
    scenarioType,
    biome: /montanh/.test(lower) ? 'mountainous' : /floresta|bosque/.test(lower) ? 'temperate_forest' : 'rural_valley',
    relief: /irregular|colina|montanh/.test(lower) ? 'hills' : /riacho|rio\b/.test(lower) ? 'river_valley' : 'flat',
    timeOfDay: /noite|sombri|abandonad/.test(lower) ? 'night' : /dia|sol/.test(lower) ? 'day' : 'dusk',
    weather: /neblina|nevoeiro|g[oó]tic/.test(lower) ? 'fog' : 'clear',
    abandoned: /abandonad|ru[ií]na|desgastad/.test(lower),
    includeBasement: /por[aã]o/.test(lower),
    minFloors: /dois pavimentos|2 pavimentos|andares|mans[aã]o/.test(lower) ? 2 : 1,
    hasStreamOrRiver: /riacho|rio\b|c[oó]rrego/.test(lower),
    requiredElements,
  };
}

export function generateTerrainReliefObjects(brief: WorldBrief): SceneObject[] {
  const objs: SceneObject[] = [];
  if (brief.relief === 'hills' || brief.relief === 'mountainous' || brief.relief === 'river_valley') {
    const hillMat = getTerrainMaterial('grama_seca');
    objs.push(
      {
        id: 'relief-hill-nw',
        kind: 'floor',
        label: 'Elevação Noroeste',
        variant: 'terrain',
        material: hillMat.baseMaterial,
        color: hillMat.color,
        dimensions: { x: 14, y: 0.9, z: 12 },
        position: { x: -16, y: 0.35, z: -14 },
        rotationY: 0.2,
        scale: { x: 1, y: 1, z: 1 },
      },
      {
        id: 'relief-hill-se',
        kind: 'floor',
        label: 'Elevação Sudeste',
        variant: 'terrain',
        material: hillMat.baseMaterial,
        color: hillMat.color,
        dimensions: { x: 12, y: 0.75, z: 10 },
        position: { x: 16, y: 0.28, z: 14 },
        rotationY: -0.3,
        scale: { x: 1, y: 1, z: 1 },
      },
    );
  }
  if (brief.hasStreamOrRiver) {
    const waterMat = getTerrainMaterial('alagado');
    objs.push({
      id: 'terrain-stream',
      kind: 'floor',
      label: 'Riacho Natural',
      variant: 'terrain',
      material: waterMat.baseMaterial,
      color: waterMat.color,
      dimensions: { x: 3.4, y: 0.15, z: 40 },
      position: { x: -11, y: 0.01, z: 0 },
      rotationY: 0.18,
      scale: { x: 1, y: 1, z: 1 },
    });
  }
  return objs;
}

export function buildWorldPlanV2(brief: WorldBrief): WorldPlan {
  const terrainObjects = generateTerrainReliefObjects(brief);
  let buildingObjects: SceneObject[] = [];

  if (brief.scenarioType === 'mansion') {
    const mansion = buildGothicMansionComplex({
      abandoned: brief.abandoned,
      includeBasement: brief.includeBasement || true,
      floors: brief.minFloors,
    });
    buildingObjects = mansion.objects;
  } else if (brief.scenarioType === 'rural') {
    buildingObjects = buildRuralHouseComplex().objects;
  } else {
    const village = buildSemanticGridScene({
      theme: brief.scenarioType === 'village' ? 'village' : 'forest',
      outdoor: true,
      groundMaterial: 'grass',
    });
    buildingObjects = village.objects;
    if (brief.requiredElements.includes('ferraria')) {
      buildingObjects = [...buildingObjects, ...buildSmithyComplex({ x: 13.5, z: -1 }).objects];
    }
  }

  return {
    brief,
    terrainObjects,
    buildingObjects,
    environment: {
      backgroundColor: brief.timeOfDay === 'night' ? '#0b0f17' : '#121a22',
      fogColor: brief.weather === 'fog' ? '#18222e' : '#151d26',
      ambientColor: brief.timeOfDay === 'night' ? '#7b90a8' : '#a8bfd4',
      timeOfDay: brief.timeOfDay,
      weather: brief.weather,
    },
  };
}

export function validateWorldFidelity(brief: WorldBrief, objects: SceneObject[]): FidelityReport {
  const missingElements: string[] = [];
  for (const req of brief.requiredElements) {
    if (req === 'ferraria' && !objects.some((o) => o.variant === 'anvil' || o.label?.includes('Forja'))) {
      missingElements.push('ferraria');
    } else if (req === 'porao' && !objects.some((o) => o.position.y < 0)) {
      missingElements.push('porao');
    } else if (req === 'biblioteca' && !objects.some((o) => o.assetId === 'wooden_bookshelf_worn' || o.label === 'Biblioteca')) {
      missingElements.push('biblioteca');
    } else if (req === 'varanda' && !objects.some((o) => o.label === 'Varanda')) {
      missingElements.push('varanda');
    } else if (req === 'agua' && !objects.some((o) => o.material === 'water')) {
      missingElements.push('agua');
    } else if (req === 'praca' && !objects.some((o) => o.variant === 'well')) {
      missingElements.push('praca');
    }
  }

  return {
    passed: missingElements.length === 0,
    missingElements,
    checkedElements: brief.requiredElements,
  };
}

export function generateWorldV2(description: string): {
  brief: WorldBrief;
  plan: WorldPlan;
  objects: SceneObject[];
  environment: SceneEnvironment;
  fidelity: FidelityReport;
} {
  const brief = parseWorldBriefFromDescription(description);
  const plan = buildWorldPlanV2(brief);
  const combined = [...plan.terrainObjects, ...plan.buildingObjects];
  const { objects } = validateAndRepairScene(combined, { worldLimit: OPEN_WORLD_LIMIT });
  const fidelity = validateWorldFidelity(brief, objects);
  return {
    brief,
    plan,
    objects,
    environment: plan.environment,
    fidelity,
  };
}
