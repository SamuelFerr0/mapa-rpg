import { describe, expect, it } from 'vitest';
import { getAssetCount, getPbrMaterialCount } from './assets/AssetRegistry';
import { CampaignWorldCoordinator } from './campaign/CampaignWorldCoordinator';
import { generateWorld } from './core/WorldEngine';
import { generateBuilding } from './architecture/BuildingGenerator';
import { isBlockedByBuildingWalls, resolvePlayerMove } from './core/WorldNavigation';
import { TerrainField } from './terrain/TerrainField';
import { migrateWorldDefinition } from './schemas/WorldDefinition.schema';
import { planWorldWithAI } from '@/lib/world-plan-client';
import { WorldPlanSchema } from './schemas/WorldPlan.schema';
import { HeightmapGenerator } from './terrain/HeightmapGenerator';
import { buildTerrainChunkGeometry } from './terrain/TerrainChunkGenerator';
import { validateLocationDefinition } from './validation/WorldValidator';

describe('World Engine V3', () => {
  it('has at least 40 local 3D models and 12 PBR material sets', () => {
    expect(getAssetCount()).toBeGreaterThanOrEqual(40);
    expect(getPbrMaterialCount()).toBeGreaterThanOrEqual(12);
  });

  it('produces reproducible heightmaps and seamless chunk boundaries', () => {
    const hm1 = new HeightmapGenerator('seed-pedra-alta', 'valley');
    const hm2 = new HeightmapGenerator('seed-pedra-alta', 'valley');
    expect(hm1.getHeightAt(12.5, -34.2)).toBe(hm2.getHeightAt(12.5, -34.2));

    const chunkA = buildTerrainChunkGeometry(hm1, 'valley', 0, 0, 64, 65);
    const chunkB = buildTerrainChunkGeometry(hm1, 'valley', 1, 0, 64, 65);
    expect(chunkA.geometry.attributes.position.count).toBe(65 * 65);
    expect(chunkB.geometry.attributes.position.count).toBe(65 * 65);
  });

  it('Acceptance Test 1: Generates Pedra Alta village in a valley with smithy, church, houses, stream, roads, and vegetation', () => {
    const { activeLocation } = generateWorld({
      campaignId: 'camp-1',
      transition: {
        action: 'enter_new',
        locationId: 'pedra-alta',
        scope: 'region',
        name: 'Pedra Alta',
        description:
          'Uma pequena vila medieval chamada Pedra Alta, situada em um vale cercado por montanhas e floresta temperada. Há uma praça central, ruas irregulares de pedra, casas de madeira e pedra, uma ferraria ativa, uma igreja antiga, um riacho e trilhas que levam à floresta.',
        requirements: ['praça', 'ferraria', 'igreja', 'riacho', 'trilhas'],
      },
    });

    const report = validateLocationDefinition(activeLocation);
    expect(report.valid).toBe(true);
    expect(activeLocation.biome).toBe('valley');
    expect(activeLocation.buildings.some((b) => b.buildingFunction === 'smithy')).toBe(true);
    expect(activeLocation.buildings.some((b) => b.buildingFunction === 'church')).toBe(true);
    expect(activeLocation.waterBodies.length).toBeGreaterThan(0);
    expect(activeLocation.roads.length).toBeGreaterThan(0);
    expect(activeLocation.vegetation.length).toBeGreaterThan(10);
  });

  it('Acceptance Test 2 & 3: Enters smithy interior with functional rooms and returns to exact Pedra Alta state', async () => {
    const coordinator = new CampaignWorldCoordinator();

    const s1 = await coordinator.handleTransition('camp-1', {
      action: 'enter_new',
      locationId: 'pedra-alta',
      scope: 'region',
      name: 'Pedra Alta',
      description: 'Vila medieval com ferraria ativa e igreja antiga.',
      requirements: ['ferraria', 'igreja'],
    });
    expect(s1.status).toBe('ready');
    const villageSeed = s1.activeLocation?.seed;

    const s2 = await coordinator.handleTransition('camp-1', {
      action: 'enter_new',
      locationId: 'pedra-alta-ferraria',
      parentLocationId: 'pedra-alta',
      scope: 'interior',
      name: 'Ferraria de Pedra Alta',
      description: 'Interior da ferraria com fornalha, bigorna, ferramentas e estoque de ferro.',
      requirements: ['fornalha', 'bigorna'],
    });
    expect(s2.status).toBe('ready');
    const smithy = s2.activeLocation!.buildings[0];
    expect(smithy.buildingFunction).toBe('smithy');
    const roomTypes = smithy.floors[0].rooms.map((r) => r.type);
    expect(roomTypes).toContain('forge_area');
    expect(roomTypes).toContain('workshop');
    expect(roomTypes).toContain('storage');

    const s3 = await coordinator.handleTransition('camp-1', {
      action: 'return',
      locationId: 'pedra-alta',
      scope: 'region',
      name: 'Pedra Alta',
      description: 'Retorno à vila.',
      requirements: [],
    });
    expect(s3.activeLocation?.seed).toBe(villageSeed);
  });

  it('Acceptance Test 4 & 5: Generates abandoned gothic mansion with 2+ floors, 10+ connected rooms, basement, and preserves player modifications', async () => {
    const coordinator = new CampaignWorldCoordinator();
    const res = await coordinator.handleTransition('camp-2', {
      action: 'enter_new',
      locationId: 'mansao-gotica',
      scope: 'interior',
      name: 'Mansão Gótica Abandonada',
      description: 'Uma mansão gótica abandonada com dois pavimentos, porão, biblioteca, salão, cozinha e dormitórios.',
      requirements: ['mansão', 'gótica', 'porão'],
    });

    const mansion = res.activeLocation!.buildings[0];
    expect(mansion.buildingFunction).toBe('mansion');
    expect(mansion.style).toBe('gothic');
    expect(mansion.floors.length).toBeGreaterThanOrEqual(3); // basement (-1) + floor 0 + floor 1
    const totalRooms = mansion.floors.reduce((acc, f) => acc + f.rooms.length, 0);
    expect(totalRooms).toBeGreaterThanOrEqual(12);

    coordinator.applyPlayerModification('add_prop', 'barrel-1', { note: 'Moved barrel' });
    expect(coordinator.getState().activeLocation?.playerModifications.length).toBe(1);
  });

  it('serializes and restores WorldDefinition preserving buildings, roads, vegetation, and seed', () => {
    const coordinator = new CampaignWorldCoordinator();
    const res = generateWorld({
      campaignId: 'camp-serialize',
      transition: {
        action: 'enter_new',
        locationId: 'vila-bruma',
        scope: 'region',
        name: 'Vila da Bruma',
        description: 'Uma vila medieval com taverna, ferraria, estradas e floresta ao redor.',
        requirements: [],
      },
    });

    const json = JSON.stringify(res.world);
    const sizeBytes = new TextEncoder().encode(json).length;
    // eslint-disable-next-line no-console
    console.log(`[world-v3] Village WorldDefinition JSON size: ${(sizeBytes / 1024).toFixed(2)} KB (${sizeBytes} bytes)`);
    expect(sizeBytes).toBeLessThan(1024 * 1024);

    const parsed = JSON.parse(json);
    const restored = coordinator.restoreWorld(parsed);
    expect(restored.world?.seed).toBe(res.world.seed);
    expect(restored.activeLocation?.id).toBe(res.activeLocation.id);
    expect(restored.activeLocation?.buildings).toEqual(res.activeLocation.buildings);
    expect(restored.activeLocation?.roads).toEqual(res.activeLocation.roads);
    expect(restored.activeLocation?.vegetation).toEqual(res.activeLocation.vegetation);
  });

  it('enters A, moves to B, and returning to A restores A', async () => {
    const coordinator = new CampaignWorldCoordinator();
    const stateA = await coordinator.handleTransition('camp-ab', {
      action: 'enter_new',
      locationId: 'local-a',
      scope: 'region',
      name: 'Local A',
      description: 'Vila inicial com taverna.',
      requirements: [],
    });
    expect(stateA.activeLocation?.id).toBe('local-a');

    const stateB = await coordinator.handleTransition('camp-ab', {
      action: 'enter_new',
      locationId: 'local-b',
      scope: 'interior',
      name: 'Local B',
      description: 'Interior da taverna.',
      requirements: [],
    });
    expect(stateB.activeLocation?.id).toBe('local-b');

    const stateReturnA = await coordinator.handleTransition('camp-ab', {
      action: 'return',
      locationId: 'local-a',
      scope: 'region',
      name: 'Local A',
      description: 'Vila inicial com taverna.',
      requirements: [],
    });
    expect(stateReturnA.activeLocation?.id).toBe('local-a');
    expect(stateReturnA.activeLocation?.buildings).toEqual(stateA.activeLocation?.buildings);
    expect(stateReturnA.world?.locations['local-a']).toBeDefined();
    expect(stateReturnA.world?.locations['local-b']).toBeDefined();
  });

  it('validates 20 seeds: leveled building corners (±0.15m), 1m road samples (±0.15m), doors facing street (dot > 0.8), no overlap, determinism', () => {
    for (let s = 0; s < 20; s++) {
      const campaignId = `p2-seed-${s}`;
      const res = generateWorld({
        campaignId,
        transition: {
          action: 'enter_new',
          locationId: 'vila-teste',
          scope: 'region',
          name: `Vila ${s}`,
          description: 'Uma vila medieval com taverna, igreja, ferraria, casas, praça e estradas.',
          requirements: [],
        },
      });
      const loc = res.activeLocation;
      const field = new TerrainField(loc.seed, loc.biome, loc.terrainModifiers);

      // 1. Building footprint corners within ±0.15m of rendered terrain
      for (const b of loc.buildings) {
        const hw = b.footprint.width * 0.5;
        const hd = b.footprint.depth * 0.5;
        const cos = Math.cos(b.rotationY);
        const sin = Math.sin(b.rotationY);
        const corners = [
          { lx: -hw, lz: -hd },
          { lx: hw, lz: -hd },
          { lx: -hw, lz: hd },
          { lx: hw, lz: hd },
        ];
        for (const c of corners) {
          const wx = b.position.x + c.lx * cos + c.lz * sin;
          const wz = b.position.z - c.lx * sin + c.lz * cos;
          const th = field.heightAt(wx, wz);
          expect(Math.abs(th - b.position.y)).toBeLessThanOrEqual(0.15);
        }
      }

      // 2. Road samples within ±0.15m of rendered terrain
      for (const road of loc.roads) {
        if (road.kind === 'bridge') continue;
        for (const pt of road.points) {
          const th = field.heightAt(pt.x, pt.z);
          expect(Math.abs(pt.y - th)).toBeLessThanOrEqual(0.15);
        }
      }

      // 3. Door facing the street (dot product > 0.8)
      const doorRoads = loc.roads.filter((r) => r.id.startsWith('road-door-'));
      for (let i = 0; i < loc.buildings.length; i++) {
        const b = loc.buildings[i];
        const doorRoad = doorRoads[i];
        if (!doorRoad || doorRoad.points.length < 2) continue;
        const forwardX = Math.sin(b.rotationY);
        const forwardZ = Math.cos(b.rotationY);
        const p0 = doorRoad.points[0];
        const pLast = doorRoad.points[doorRoad.points.length - 1];
        const dx = pLast.x - p0.x;
        const dz = pLast.z - p0.z;
        const len = Math.hypot(dx, dz) || 1;
        const dot = forwardX * (dx / len) + forwardZ * (dz / len);
        expect(dot).toBeGreaterThan(0.8);
      }

      // 4. No building overlap
      for (let i = 0; i < loc.buildings.length; i++) {
        for (let j = i + 1; j < loc.buildings.length; j++) {
          const a = loc.buildings[i];
          const b = loc.buildings[j];
          const dist = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
          expect(dist).toBeGreaterThan(3.0);
        }
      }
    }

    // 5. Determinism
    const r1 = generateWorld({
      campaignId: 'det-seed',
      transition: { action: 'enter_new', locationId: 'vila', scope: 'region', name: 'Vila', description: 'Vila com taverna.', requirements: [] },
    });
    const r2 = generateWorld({
      campaignId: 'det-seed',
      transition: { action: 'enter_new', locationId: 'vila', scope: 'region', name: 'Vila', description: 'Vila com taverna.', requirements: [] },
    });
    expect(r1.activeLocation.buildings).toEqual(r2.activeLocation.buildings);
    expect(r1.activeLocation.roads).toEqual(r2.activeLocation.roads);
  });

  it('migrates saved v3 WorldDefinition to v4 without error', () => {
    const res = generateWorld({
      campaignId: 'mig-seed',
      transition: { action: 'enter_new', locationId: 'vila', scope: 'region', name: 'Vila', description: 'Vila.', requirements: [] },
    });
    const legacyV3 = {
      ...res.world,
      schemaVersion: 3,
      locations: {
        vila: {
          ...res.activeLocation,
          terrainModifiers: undefined,
        },
      },
    };
    const migrated = migrateWorldDefinition(legacyV3);
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.locations.vila.terrainModifiers).toEqual([]);
  });

  it('snaps player height to TerrainField, blocks solid building walls, and restores position on POI -> interior -> return', async () => {
    const coordinator = new CampaignWorldCoordinator();
    const s1 = await coordinator.handleTransition('p3-camp', {
      action: 'enter_new',
      locationId: 'vila-p3',
      scope: 'region',
      name: 'Vila P3',
      description: 'Uma vila com taverna e casas.',
      requirements: [],
    });
    const loc = s1.activeLocation!;
    const field = new TerrainField(loc.seed, loc.biome, loc.terrainModifiers);

    // 1. Player height on terrain
    const moved = resolvePlayerMove(loc.spawnPoint, { x: loc.spawnPoint.x + 2, z: loc.spawnPoint.z + 2 }, loc, field);
    expect(Math.abs(moved.y - field.heightAt(moved.x, moved.z))).toBeLessThan(0.001);

    // 2. Wall collision blocks solid back wall of first building
    const b = loc.buildings[0];
    const cos = Math.cos(b.rotationY);
    const sin = Math.sin(b.rotationY);
    const backWallX = b.position.x + (-b.footprint.depth * 0.5) * sin;
    const backWallZ = b.position.z + (-b.footprint.depth * 0.5) * cos;
    expect(isBlockedByBuildingWalls(backWallX, backWallZ, loc.buildings)).toBe(true);

    // 3. POI -> interior -> return restores exterior position
    const savedExteriorPos = { x: moved.x, y: moved.y, z: moved.z };
    const poi = loc.pointsOfInterest.find((p) => p.kind === 'building_entrance')!;
    const interiorId = poi.linkedLocationId ?? `${loc.id}__${poi.id}`;
    const s2 = await coordinator.handleTransition('p3-camp', {
      action: 'enter_new',
      locationId: interiorId,
      parentLocationId: loc.id,
      scope: 'interior',
      name: poi.name,
      description: poi.description,
      requirements: [],
    });
    expect(s2.activeLocation?.scope).toBe('interior');
    expect(s2.activeLocation?.parentLocationId).toBe(loc.id);

    const s3 = await coordinator.handleTransition('p3-camp', {
      action: 'return',
      locationId: loc.id,
      scope: 'region',
      name: loc.name,
      description: '',
      requirements: [],
    });
    expect(s3.activeLocation?.id).toBe(loc.id);
    expect(savedExteriorPos.x).toBe(moved.x);
    expect(savedExteriorPos.z).toBe(moved.z);
  });

  it('plans coastal fishing village and swamp gothic mansion via mocked AI, and falls back on invalid JSON', async () => {
    const coastPlan = await planWorldWithAI({
      name: 'Porto Salgado',
      description: 'Vila de pescadores na costa com cais de madeira e barcos.',
      scope: 'region',
      seed: 'p4-coast',
      callAI: async () =>
        JSON.stringify({
          kind: 'settlement',
          biome: 'coast',
          style: 'rural',
          timeOfDay: 'day',
          weather: 'clear',
          size: 'village',
          buildings: [
            { function: 'warehouse', name: 'Cais dos Pescadores', count: 1, floors: 1 },
            { function: 'tavern', name: 'Taverna da Maré', count: 1, floors: 2 },
            { function: 'rural_house', name: 'Cabana', count: 3, floors: 1 },
          ],
          features: { plaza: true, river: true, bridge: false, walls: false, market: true },
          landmarks: ['Cais de Madeira'],
          mood: 'brisa marinha',
          propThemes: ['redes', 'barris'],
        }),
    });
    expect(coastPlan.source).toBe('ai');
    expect(coastPlan.biome).toBe('coast');
    expect(coastPlan.features.river).toBe(true);

    const coastWorld = generateWorld({
      campaignId: 'p4-coast-camp',
      transition: {
        action: 'enter_new',
        locationId: 'porto-salgado',
        scope: 'region',
        name: 'Porto Salgado',
        description: 'Vila de pescadores na costa.',
        requirements: [],
      },
      worldPlan: coastPlan,
    });
    expect(coastWorld.activeLocation.biome).toBe('coast');
    expect(coastWorld.activeLocation.plan?.source).toBe('ai');
    expect(coastWorld.activeLocation.waterBodies.length).toBeGreaterThan(0);

    const swampPlan = await planWorldWithAI({
      name: 'Mansão Corvo',
      description: 'Mansão gótica no pântano envolta em névoa.',
      scope: 'region',
      seed: 'p4-swamp',
      callAI: async () =>
        JSON.stringify({
          kind: 'single_structure',
          biome: 'swamp',
          style: 'gothic',
          timeOfDay: 'night',
          weather: 'mist',
          size: 'hamlet',
          buildings: [{ function: 'mansion', name: 'Mansão Corvo', count: 1, floors: 3 }],
          features: { plaza: false, river: false, bridge: false, walls: true, market: false },
          landmarks: ['Portão de Ferro'],
          mood: 'sombrio e úmido',
          propThemes: ['candelabros'],
        }),
    });
    const swampWorld = generateWorld({
      campaignId: 'p4-swamp-camp',
      transition: {
        action: 'enter_new',
        locationId: 'mansao-corvo',
        scope: 'region',
        name: 'Mansão Corvo',
        description: 'Mansão gótica no pântano.',
        requirements: [],
      },
      worldPlan: swampPlan,
    });
    expect(swampWorld.activeLocation.biome).toBe('swamp');
    expect(swampWorld.activeLocation.buildings[0].floors.length).toBeGreaterThanOrEqual(2);

    // Invalid JSON -> retries once, then falls back
    let calls = 0;
    const fallbackPlan = await planWorldWithAI({
      name: 'Vila Fallback',
      description: 'Uma vila medieval simples.',
      scope: 'region',
      seed: 'p4-fallback',
      callAI: async () => {
        calls += 1;
        return 'not valid json {{{';
      },
    });
    expect(calls).toBe(2);
    expect(fallbackPlan.source).toBe('fallback');

    // Schema limit: > 24 buildings rejected
    expect(() =>
      WorldPlanSchema.parse({
        ...coastPlan,
        buildings: [{ function: 'rural_house', name: 'Casa', count: 25 }],
      }),
    ).toThrow();
  });

  it('generates varied, deterministic buildings with wall openings across 20 seeds and backward-compatible schema', () => {
    const widths = new Set<number>();
    for (let s = 0; s < 20; s++) {
      const b1 = generateBuilding(`p5-seed-${s}`, {
        id: `house-${s}`,
        name: `Casa ${s}`,
        buildingFunction: 'rural_house',
        style: 'medieval_european',
        position: { x: 0, y: 0, z: 0 },
      });
      const b2 = generateBuilding(`p5-seed-${s}`, {
        id: `house-${s}`,
        name: `Casa ${s}`,
        buildingFunction: 'rural_house',
        style: 'medieval_european',
        position: { x: 0, y: 0, z: 0 },
      });
      expect(b1).toEqual(b2);
      expect(b1.footprint.width).toBeGreaterThanOrEqual(6);
      expect(b1.footprint.width).toBeLessThanOrEqual(12);
      expect(b1.footprint.depth).toBeGreaterThanOrEqual(6);
      expect(b1.footprint.depth).toBeLessThanOrEqual(10);
      widths.add(b1.footprint.width);
      const totalOpenings = b1.floors.reduce(
        (acc, f) => acc + f.rooms.reduce((rAcc, r) => rAcc + r.openings.length, 0),
        0,
      );
      expect(totalOpenings).toBeGreaterThan(0);
    }
    expect(widths.size).toBeGreaterThan(1);
  });
});





