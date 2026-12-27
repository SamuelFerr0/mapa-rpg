import { generateBuilding, planBuildingFootprint } from '../architecture/BuildingGenerator';
import { generateRoads } from '../environment/RoadGenerator';
import { generateVillageProps } from '../environment/PropGenerator';
import { placeLandmarks } from '../environment/LandmarkPlacer';
import { interpretWorldBrief, type InterpretedBuildingSpec } from '../planning/WorldInterpreter';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { LocationDefinition, NpcPlacement, PointOfInterest } from '../schemas/LocationDefinition.schema';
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
import { createSeededRng, deriveSeed } from './WorldSeed';
import { getBuildingDoor, surfaceAt } from './CollisionWorld';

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


const NPC_NAMES = ['Joaquim', 'Marta', 'Tomé', 'Beatriz', 'Anselmo', 'Inês', 'Gaspar', 'Leonor', 'Rui', 'Teresa', 'Baltasar', 'Clara', 'Duarte', 'Helena'];

/**
 * Uma vila de verdade tem taverna, ferraria e capela, e não só casas.
 * Completa o plano (sem remover nada do que foi pedido).
 */
function ensureSettlementEssentials(
  buildings: InterpretedBuildingSpec[],
  size: 'hamlet' | 'village' | 'town',
  isViking = false,
): InterpretedBuildingSpec[] {
  if (size === 'hamlet') return buildings;
  const out = [...buildings];
  const style = isViking ? 'rural' : (out[0]?.style ?? 'medieval_european');
  const has = (fn: string) => out.some((b) => b.buildingFunction === fn);
  const count = (fn: string) => out.filter((b) => b.buildingFunction === fn).length;

  if (!has('tavern')) out.push({ name: isViking ? 'Salão de Hidromel' : 'Taverna', buildingFunction: 'tavern', style, floorCount: 2 });
  if (!has('smithy')) out.push({ name: isViking ? 'Forja Nórdica' : 'Ferraria', buildingFunction: 'smithy', style, floorCount: 1 });
  if (!has('church')) out.push({ name: isViking ? 'Templo Nórdico' : 'Capela', buildingFunction: 'church', style, floorCount: 1 });

  if (size === 'town' && !isViking) {
    const urbanStyles: InterpretedBuildingSpec['style'][] = ['medieval_european', 'victorian', 'colonial'];
    if (count('shop') === 0) {
      out.push({ name: 'Empório', buildingFunction: 'shop', style: urbanStyles[0], floorCount: 2 });
      out.push({ name: 'Boticário', buildingFunction: 'shop', style: urbanStyles[2], floorCount: 2 });
    } else if (count('shop') === 1) {
      out.push({ name: 'Boticário', buildingFunction: 'shop', style: urbanStyles[2], floorCount: 2 });
    }
    if (!has('guardhouse') && !has('tower')) {
      out.push({ name: 'Guarita da Guarda', buildingFunction: 'guardhouse', style: 'gothic', floorCount: 2 });
    }
    if (!has('warehouse')) {
      out.push({ name: 'Armazém', buildingFunction: 'warehouse', style: 'medieval_european', floorCount: 1 });
    }
  }

  const minTotal = size === 'town' ? 12 : 7;
  let n = count('rural_house');
  while (out.length < minTotal) {
    n++;
    if (size === 'town' && !isViking) {
      const urbanStyles: InterpretedBuildingSpec['style'][] = ['medieval_european', 'victorian', 'colonial'];
      out.push({
        name: `Sobrado ${n}`,
        buildingFunction: 'rural_house',
        style: urbanStyles[n % urbanStyles.length],
        floorCount: n % 3 === 0 ? 1 : 2,
      });
    } else {
      out.push({ name: isViking ? `Cabana Nórdica ${n}` : `Casa ${n}`, buildingFunction: 'rural_house', style });
    }
  }
  return out;
}

function generateNpcs(
  seed: string,
  buildings: BuildingDefinition[],
  plaza: { x: number; y: number; z: number },
  terrain: { heightAt(x: number, z: number): number },
  withVillagers: boolean,
): NpcPlacement[] {
  const rng = createSeededRng(deriveSeed(seed, 'npcs'));
  const names = [...NPC_NAMES];
  const pickName = () => names.splice(Math.floor(rng() * names.length), 1)[0] ?? 'Viajante';
  const out: NpcPlacement[] = [];
  const roleFor: Record<string, string> = {
    smithy: 'Ferreiro',
    tavern: 'Taverneiro',
    church: 'Sacerdote',
    shop: 'Mercador',
    market_stall: 'Feirante',
    guardhouse: 'Guarda',
    tower: 'Vigia',
  };
  for (const b of buildings) {
    const role = roleFor[b.buildingFunction];
    if (!role) continue;
    const d = getBuildingDoor(b);
    // ao lado da porta, do lado de fora (ferreiro um pouco mais à direita, junto ao alpendre da forja)
    const sideOffset = b.buildingFunction === 'smithy' ? 2.4 : 1.6;
    const sx = -d.nz * sideOffset;
    const sz = d.nx * sideOffset;
    const x = d.outside.x + sx;
    const z = d.outside.z + sz;
    out.push({
      id: `npc-${b.id}`,
      name: pickName(),
      role,
      position: { x, y: terrain.heightAt(x, z), z },
      disposition: 'friendly',
    });
  }
  if (withVillagers) {
    const count = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 2.5 + rng() * 3.5;
      const x = plaza.x + Math.cos(a) * r;
      const z = plaza.z + Math.sin(a) * r;
      out.push({
        id: `npc-villager-${i}`,
        name: pickName(),
        role: 'Aldeão',
        position: { x, y: terrain.heightAt(x, z), z },
        disposition: 'neutral',
      });
    }
  }
  return out;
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
  const isInterior = brief.scope === 'interior';

  const descText = `${brief.name} ${brief.description}`.toLowerCase();
  const isViking = /\b(viking|n[oó]rdic|longhouse|jarl|hidromel|valhalla)\b/.test(descText);
  if (isViking) {
    plan.buildings = plan.buildings.map((b) => ({ ...b, style: 'rural' }));
  }

  const wantsSettlement = !isInterior && (wp ? wp.kind === 'settlement' : /\b(vila|vilarejo|aldeia|povoado|cidade|village|town|acampamento)\b/.test(descText));
  if (isInterior) {
    // Um interior isolado só pode ter UM único prédio principal (evita casa dentro da mansão)
    const priority = (fn: string) =>
      fn === 'mansion' ? 0 : fn === 'laboratory' || fn === 'clinic' || fn === 'prison' || fn === 'church' || fn === 'tavern' || fn === 'smithy' ? 1 : fn === 'rural_house' || fn === 'generic' ? 3 : 2;
    const sorted = [...plan.buildings].sort((a, b) => priority(a.buildingFunction) - priority(b.buildingFunction));
    plan.buildings = sorted.slice(0, 1);
  } else if (wantsSettlement) {
    const size = wp ? wp.size : /\b(cidade|town)\b/.test(descText) ? 'town' : 'village';
    plan.buildings = ensureSettlementEssentials(plan.buildings, size, isViking);
  } else if (plan.buildings.some((b) => b.buildingFunction === 'mansion' || b.buildingFunction === 'laboratory')) {
    // Em mansão/laboratório isolado (fora de vila), remove casas rurais avulsas que a IA possa ter incluído por engano
    const filtered = plan.buildings.filter((b) => b.buildingFunction !== 'rural_house' && b.buildingFunction !== 'generic');
    if (filtered.length > 0) {
      plan.buildings = wp?.kind === 'single_structure' ? filtered.slice(0, 1) : filtered;
    }
  }

  const buildingIdOf = (i: number) => `${transition.locationId}-bldg-${i}`;
  let boundsWidth = 256;
  let boundsDepth = 256;
  if (isInterior) {
    const first = plan.buildings[0];
    const fp = first ? planBuildingFootprint(locationSeed, buildingIdOf(0), first.buildingFunction) : { width: 10, depth: 10, annexWidth: 0 };
    boundsWidth = Math.max(28, Math.ceil(fp.width + 18));
    boundsDepth = Math.max(28, Math.ceil(fp.depth + 18));
  }

  const terrain = new TerrainField(locationSeed, plan.biome);
  const waterBodies =
    brief.scope === 'interior'
      ? []
      : generateWaterBodies(locationSeed, plan.biome, boundsWidth, boundsDepth, terrain as never, brief.requirements);

  // Escava o leito real de rios/riachos antes de planejar lotes e estradas
  const channelModifiers = waterBodies.map((wb) => ({
    kind: 'channel' as const,
    id: `channel-${wb.id}`,
    points: wb.points,
    width: wb.width,
    depth: wb.depth,
    bankWidth: Math.max(3.5, wb.width * 0.7),
    waterLevel: wb.waterLevel,
  }));
  for (const mod of channelModifiers) {
    terrain.addModifier(mod);
  }

  const isTown = wantsSettlement && (wp ? wp.size === 'town' : /\b(cidade|capital|metr[oó]pole|town|city)\b/.test(descText));
  const hasMarket = Boolean(wp?.features.market || /\b(mercado|feira|banca)\b/.test(descText) || isTown);

  const settlement = planSettlement(
    locationSeed,
    terrain,
    waterBodies,
    plan.buildings,
    isInterior,
    { buildingId: buildingIdOf, buildingSeed: locationSeed, isTown, biome: plan.biome },
  );
  for (const mod of settlement.modifiers) {
    terrain.addModifier(mod);
  }

  // Place buildings on planned lots
  const buildings: BuildingDefinition[] = [];
  const pois: PointOfInterest[] = [];

  settlement.lots.forEach((lot) => {
    const bId = lot.id;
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

    // A entrada fica NA porta desenhada (geometria única), do lado de fora.
    const door = getBuildingDoor(building);
    pois.push({
      id: `poi-${bId}`,
      name: lot.spec.name,
      kind: 'building_entrance',
      position: { x: door.outside.x, y: terrain.heightAt(door.outside.x, door.outside.z), z: door.outside.z },
      linkedLocationId: `${transition.locationId}__${lot.spec.buildingFunction}_${lot.id}`,
      buildingId: bId,
      description: `Entrada para ${lot.spec.name}`,
    });
  });

  // Interior avulso: a saída é a própria porta (leva de volta ao local de origem)
  if (isInterior && transition.parentLocationId && buildings[0]) {
    const door = getBuildingDoor(buildings[0]);
    pois.push({
      id: `poi-exit-${transition.locationId}`,
      name: 'Saída',
      kind: 'building_entrance',
      position: { x: door.outside.x, y: terrain.heightAt(door.outside.x, door.outside.z), z: door.outside.z },
      linkedLocationId: transition.parentLocationId,
      description: 'Sair e voltar ao local anterior',
    });
  }

  const roads =
    brief.scope === 'interior'
      ? []
      : generateRoads(
          locationSeed,
          plan.biome,
          boundsWidth,
          boundsDepth,
          terrain,
          buildings,
          waterBodies,
          settlement.streets,
          settlement.lots.map((l) => l.streetPoint),
          { isTown },
        );

  const vegetation =
    brief.scope === 'interior'
      ? []
      : generateVegetation(locationSeed, plan.biome, boundsWidth, boundsDepth, terrain as never, buildings, roads, waterBodies);

  let spawnX = settlement.plazaCenter.x;
  let spawnZ = settlement.plazaCenter.z + 4;
  let spawnY = terrain.heightAt(spawnX, spawnZ);
  if (isInterior && buildings[0]) {
    // nasce logo depois da porta, na altura do piso
    const door = getBuildingDoor(buildings[0]);
    spawnX = door.inside.x;
    spawnZ = door.inside.z;
    spawnY = surfaceAt(buildings, terrain, spawnX, spawnZ, { buildingId: buildings[0].id, floor: 0 }).y;
  } else if (!isInterior && buildings.length === 1) {
    // prédio único no exterior (ex.: Mansão): nasce diante da entrada principal
    const door = getBuildingDoor(buildings[0]);
    spawnX = door.outside.x + door.nx * 4.5;
    spawnZ = door.outside.z + door.nz * 4.5;
    spawnY = terrain.heightAt(spawnX, spawnZ);
  }

  const props =
    brief.scope === 'interior'
      ? []
      : generateVillageProps(locationSeed, terrain, buildings, roads, waterBodies, settlement.plazaCenter, plan.biome, {
          isTown,
          hasMarket,
        });

  const landmarks =
    brief.scope === 'interior'
      ? { props: [], pois: [] }
      : placeLandmarks({
          seed: locationSeed,
          locationId: transition.locationId,
          biome: plan.biome,
          description: descText,
          plan: wp,
          terrain,
          buildings,
          roads,
          waterBodies,
          plazaCenter: settlement.plazaCenter,
          wantsSettlement,
          isTown,
        });
  const allProps = [...props, ...landmarks.props];
  const allPois = [...pois, ...landmarks.pois];

  const npcs = isInterior ? [] : generateNpcs(locationSeed, buildings, settlement.plazaCenter, terrain, wantsSettlement);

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
    terrainModifiers: [...channelModifiers, ...settlement.modifiers],
    buildings,
    roads,
    waterBodies,
    vegetation,
    props: allProps,
    pointsOfInterest: allPois,
    npcs,
    atmosphere: {
      timeOfDay: plan.timeOfDay,
      weather: plan.weather,
      fogColor: plan.timeOfDay === 'night' ? (plan.biome === 'snowy' ? '#243244' : '#161b24') : biomeProfile.fogColor,
      fogDensity: plan.biome === 'snowy' ? biomeProfile.fogDensity * 0.7 : biomeProfile.fogDensity,
      ambientColor: plan.timeOfDay === 'night' ? '#8aa4c8' : biomeProfile.ambientColor,
      ambientIntensity:
        plan.timeOfDay === 'night'
          ? plan.biome === 'snowy'
            ? 0.72
            : 0.52
          : plan.timeOfDay === 'dusk'
            ? 0.72
            : plan.biome === 'snowy'
              ? 1.05
              : 0.85,
      sunColor: plan.timeOfDay === 'night' ? '#b8d0f8' : plan.timeOfDay === 'dusk' ? '#ffb07a' : biomeProfile.sunColor,
      sunIntensity:
        plan.timeOfDay === 'night'
          ? plan.biome === 'snowy'
            ? 0.75
            : 0.5
          : plan.timeOfDay === 'dusk'
            ? 1.05
            : plan.biome === 'snowy'
              ? 1.65
              : 1.45,
      sunPosition: plan.timeOfDay === 'dusk' ? { x: 65, y: 26, z: 35 } : { x: 45, y: 65, z: 35 },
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
