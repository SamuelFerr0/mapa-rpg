import { generateBuilding } from '../architecture/BuildingGenerator';
import { generateRoads } from '../environment/RoadGenerator';
import { interpretWorldBrief } from '../planning/WorldInterpreter';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { LocationDefinition, PointOfInterest } from '../schemas/LocationDefinition.schema';
import type { SceneTransition, WorldBrief } from '../schemas/WorldBrief.schema';
import { WorldBriefSchema } from '../schemas/WorldBrief.schema';
import type { WorldDefinition } from '../schemas/WorldDefinition.schema';
import type { WorldPlan } from '../schemas/WorldPlan.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { TerrainField } from '../terrain/TerrainField';
import { planSettlement } from '../planning/SettlementPlanner';
import { generateVegetation } from '../terrain/VegetationGenerator';
import { generateWaterBodies } from '../terrain/WaterGenerator';
import { validateLocationDefinition } from '../validation/WorldValidator';
import { deriveSeed } from './WorldSeed';

export interface GenerateWorldInput {
  campaignId: string;
  transition: SceneTransition;
  campaignContext?: string;
  previousWorldState?: WorldDefinition | null;
  worldPlan?: WorldPlan;
}

export interface GenerateWorldResult {
  world: WorldDefinition;
  activeLocation: LocationDefinition;
}

/**
 * Unified World Engine V3 entry point.
 * Replaces all legacy diorama/grid/template generators.
 */
export function generateWorld(input: GenerateWorldInput): GenerateWorldResult {
  const { campaignId, transition, previousWorldState } = input;

  // If returning to an already-generated location, reuse it deterministically
  if (
    transition.action === 'return' &&
    previousWorldState &&
    previousWorldState.locations[transition.locationId]
  ) {
    const existing = previousWorldState.locations[transition.locationId];
    const updatedWorld: WorldDefinition = {
      ...previousWorldState,
      activeLocationId: existing.id,
      updatedAt: new Date().toISOString(),
    };
    return { world: updatedWorld, activeLocation: existing };
  }

  const worldSeed = previousWorldState?.seed ?? deriveSeed(campaignId, 'world-v3');
  const locationSeed = deriveSeed(worldSeed, transition.locationId);

  const wp = input.worldPlan;
  const effectiveRequirements = [...transition.requirements];
  if (wp) {
    if (wp.features.river && !effectiveRequirements.includes('rio')) effectiveRequirements.push('rio');
    if (wp.features.bridge && !effectiveRequirements.includes('ponte')) effectiveRequirements.push('ponte');
    if (wp.features.plaza && !effectiveRequirements.includes('praça')) effectiveRequirements.push('praça');
    if (wp.features.market && !effectiveRequirements.includes('mercado')) effectiveRequirements.push('mercado');
  }

  const brief: WorldBrief = WorldBriefSchema.parse({
    campaignId,
    locationId: transition.locationId,
    parentLocationId: transition.parentLocationId,
    scope: transition.scope,
    name: transition.name,
    description: transition.description,
    biome: wp?.biome ?? transition.biome,
    requirements: effectiveRequirements,
    seed: locationSeed,
  });

  const basePlan = interpretWorldBrief(brief);
  const plan = wp
    ? {
        ...basePlan,
        biome: wp.biome,
        timeOfDay: wp.timeOfDay,
        weather: wp.weather,
        buildings: wp.buildings.flatMap((b) =>
          Array.from({ length: b.count }, (_, idx) => ({
            buildingFunction: b.function,
            name: b.count > 1 ? `${b.name} ${idx + 1}` : b.name,
            style: wp.style,
            floorCount: b.floors ?? (b.function === 'mansion' ? 2 : 1),
            hasBasement: b.function === 'mansion',
          })),
        ),
      }
    : basePlan;
  const biomeProfile = getBiomeProfile(plan.biome);
  const boundsWidth = brief.scope === 'interior' ? 64 : 256;
  const boundsDepth = brief.scope === 'interior' ? 64 : 256;

  const terrain = new TerrainField(locationSeed, plan.biome);
  const waterBodies =
    brief.scope === 'interior'
      ? []
      : generateWaterBodies(locationSeed, plan.biome, boundsWidth, boundsDepth, terrain as never, brief.requirements);

  const settlement = planSettlement(
    locationSeed,
    terrain,
    waterBodies,
    plan.buildings,
    brief.scope === 'interior',
  );
  for (const mod of settlement.modifiers) {
    terrain.addModifier(mod);
  }

  // Place buildings on planned lots
  const buildings: BuildingDefinition[] = [];
  const pois: PointOfInterest[] = [];

  settlement.lots.forEach((lot, idx) => {
    const bId = `${transition.locationId}-bldg-${idx}`;
    const building = generateBuilding(locationSeed, {
      id: bId,
      name: lot.spec.name,
      buildingFunction: lot.spec.buildingFunction,
      style: lot.spec.style,
      position: { x: lot.centerX, y: lot.targetHeight, z: lot.centerZ },
      rotationY: lot.rotationY,
      floorCount: lot.spec.floorCount,
      hasBasement: lot.spec.hasBasement,
    });
    buildings.push(building);
    lot.pad.width = Math.max(lot.pad.width, building.footprint.width);
    lot.pad.depth = Math.max(lot.pad.depth, building.footprint.depth);

    const sin = Math.sin(lot.rotationY);
    const cos = Math.cos(lot.rotationY);
    const doorDist = building.footprint.depth * 0.5 + 2.5;
    pois.push({
      id: `poi-${bId}`,
      name: lot.spec.name,
      kind: 'building_entrance',
      position: {
        x: lot.centerX + sin * doorDist,
        y: lot.targetHeight,
        z: lot.centerZ + cos * doorDist,
      },
      linkedLocationId: `${transition.locationId}__${lot.spec.buildingFunction}_${idx}`,
      description: `Entrada para ${lot.spec.name}`,
    });
  });

  const roads =
    brief.scope === 'interior'
      ? []
      : generateRoads(locationSeed, plan.biome, boundsWidth, boundsDepth, terrain, buildings, waterBodies, settlement.streets, settlement.lots.map((l) => l.streetPoint));

  const vegetation =
    brief.scope === 'interior'
      ? []
      : generateVegetation(locationSeed, plan.biome, boundsWidth, boundsDepth, terrain as never, buildings, roads, waterBodies);

  const spawnX = settlement.plazaCenter.x;
  const spawnZ = settlement.plazaCenter.z + 4;
  const spawnY = brief.scope === 'interior' ? 0.2 : terrain.heightAt(spawnX, spawnZ) + 0.5;

  const location: LocationDefinition = {
    id: transition.locationId,
    parentLocationId: transition.parentLocationId,
    name: transition.name,
    scope: transition.scope,
    biome: plan.biome,
    seed: locationSeed,
    bounds: {
      width: boundsWidth,
      depth: boundsDepth,
      chunkSize: 64,
      chunkResolution: 129,
    },
    spawnPoint: { x: spawnX, y: spawnY, z: spawnZ },
    plan: wp,
    terrainModifiers: settlement.modifiers,
    buildings,
    roads,
    waterBodies,
    vegetation,
    pointsOfInterest: pois,
    npcs: [],
    atmosphere: {
      timeOfDay: plan.timeOfDay,
      weather: plan.weather,
      fogColor: biomeProfile.fogColor,
      fogDensity: biomeProfile.fogDensity,
      ambientColor: biomeProfile.ambientColor,
      ambientIntensity: plan.timeOfDay === 'night' ? 0.35 : 0.75,
      sunColor: biomeProfile.sunColor,
      sunIntensity: plan.timeOfDay === 'night' ? 0.3 : 1.4,
      sunPosition: { x: 45, y: 65, z: 35 },
    },
    playerModifications: [],
  };

  const report = validateLocationDefinition(location);
  if (!report.valid) {
    throw new Error(`World Engine V3 validation failed: ${report.errors.join('; ')}`);
  }

  const world: WorldDefinition = {
    schemaVersion: 4,
    id: previousWorldState?.id ?? `world-${campaignId}`,
    campaignId,
    name: previousWorldState?.name ?? transition.name,
    seed: worldSeed,
    activeLocationId: location.id,
    locations: {
      ...(previousWorldState?.locations ?? {}),
      [location.id]: location,
    },
    updatedAt: new Date().toISOString(),
  };

  return { world, activeLocation: location };
}
