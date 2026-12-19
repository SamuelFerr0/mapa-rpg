import { generateBuilding } from '../architecture/BuildingGenerator';
import { generateRoads } from '../environment/RoadGenerator';
import { interpretWorldBrief } from '../planning/WorldInterpreter';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { LocationDefinition, PointOfInterest } from '../schemas/LocationDefinition.schema';
import type { SceneTransition, WorldBrief } from '../schemas/WorldBrief.schema';
import { WorldBriefSchema } from '../schemas/WorldBrief.schema';
import type { WorldDefinition } from '../schemas/WorldDefinition.schema';
import { getBiomeProfile } from '../terrain/BiomeSystem';
import { HeightmapGenerator } from '../terrain/HeightmapGenerator';
import { generateVegetation } from '../terrain/VegetationGenerator';
import { generateWaterBodies } from '../terrain/WaterGenerator';
import { validateLocationDefinition } from '../validation/WorldValidator';
import { deriveSeed } from './WorldSeed';

export interface GenerateWorldInput {
  campaignId: string;
  transition: SceneTransition;
  campaignContext?: string;
  previousWorldState?: WorldDefinition | null;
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

  const brief: WorldBrief = WorldBriefSchema.parse({
    campaignId,
    locationId: transition.locationId,
    parentLocationId: transition.parentLocationId,
    scope: transition.scope,
    name: transition.name,
    description: transition.description,
    biome: transition.biome,
    requirements: transition.requirements,
    seed: locationSeed,
  });

  const plan = interpretWorldBrief(brief);
  const biomeProfile = getBiomeProfile(plan.biome);
  const boundsWidth = brief.scope === 'interior' ? 64 : 256;
  const boundsDepth = brief.scope === 'interior' ? 64 : 256;

  const heightmap = new HeightmapGenerator(locationSeed, plan.biome);
  const waterBodies =
    brief.scope === 'interior'
      ? []
      : generateWaterBodies(locationSeed, plan.biome, boundsWidth, boundsDepth, heightmap, brief.requirements);

  // Place buildings in a natural settlement / landmark layout
  const buildings: BuildingDefinition[] = [];
  const pois: PointOfInterest[] = [];

  plan.buildings.forEach((spec, idx) => {
    const angle = (idx / Math.max(1, plan.buildings.length)) * Math.PI * 2;
    const radius = brief.scope === 'interior' ? 0 : idx === 0 && plan.buildings.length === 1 ? 0 : 22 + (idx % 3) * 14;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    const by = brief.scope === 'interior' ? 0 : heightmap.getHeightAt(bx, bz);

    const bId = `${transition.locationId}-bldg-${idx}`;
    const building = generateBuilding(locationSeed, {
      id: bId,
      name: spec.name,
      buildingFunction: spec.buildingFunction,
      style: spec.style,
      position: { x: bx, y: by, z: bz },
      rotationY: brief.scope === 'interior' ? 0 : -angle + Math.PI / 2,
      floorCount: spec.floorCount,
      hasBasement: spec.hasBasement,
    });
    buildings.push(building);

    pois.push({
      id: `poi-${bId}`,
      name: spec.name,
      kind: 'building_entrance',
      position: { x: bx, y: by, z: bz + building.footprint.depth * 0.5 + 2.5 },
      linkedLocationId: `${transition.locationId}__${spec.buildingFunction}_${idx}`,
      description: `Entrada para ${spec.name}`,
    });
  });

  const roads =
    brief.scope === 'interior'
      ? []
      : generateRoads(locationSeed, plan.biome, boundsWidth, boundsDepth, heightmap, buildings, waterBodies);

  const vegetation =
    brief.scope === 'interior'
      ? []
      : generateVegetation(locationSeed, plan.biome, boundsWidth, boundsDepth, heightmap, buildings, roads, waterBodies);

  const spawnY = brief.scope === 'interior' ? 0.2 : heightmap.getHeightAt(0, 8) + 0.5;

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
    spawnPoint: { x: 0, y: spawnY, z: 8 },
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
    schemaVersion: 3,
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
