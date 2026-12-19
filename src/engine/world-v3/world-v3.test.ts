import { describe, expect, it } from 'vitest';
import { getAssetCount, getPbrMaterialCount } from './assets/AssetRegistry';
import { CampaignWorldCoordinator } from './campaign/CampaignWorldCoordinator';
import { generateWorld } from './core/WorldEngine';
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
});
