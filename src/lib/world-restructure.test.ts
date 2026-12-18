import { describe, expect, it } from 'vitest';
import type { SceneObject } from '@/types';
import { getObjectDimensions, validateAndRepairScene } from './spatial-validator';
import { createNpc2DProfile, moveNpc2DWithCollision, npcProfileToSceneObject } from './npc-2d';
import { buildWorldStateContextForGM, createWorldState, interactWithPoi } from './world-state';

function makeObj(partial: Partial<SceneObject> & Pick<SceneObject, 'id' | 'kind' | 'position'>): SceneObject {
  return {
    rotationY: 0,
    scale: { x: 1, y: 1, z: 1 },
    ...partial,
  };
}

describe('Seção 16 — Testes Obrigatórios A-F', () => {
  it('Teste A — Floresta 3D: impede troncos gigantescos, objetos flutuantes e fora dos limites', () => {
    const forest: SceneObject[] = [
      makeObj({ id: 'floor-1', kind: 'floor', variant: 'terrain', position: { x: 0, y: 0, z: 0 } }),
      makeObj({ id: 'trunk-giant', kind: 'asset', assetId: 'dead_tree_trunk', label: 'Tronco caído', position: { x: 2, y: 1.5, z: 2 }, scale: { x: 18, y: 18, z: 18 } }),
      makeObj({ id: 'rock-1', kind: 'asset', assetId: 'rock_moss_set_01', position: { x: 50, y: -2, z: 4 } }),
    ];

    const { objects, report } = validateAndRepairScene(forest);
    const trunk = objects.find((o) => o.id === 'trunk-giant')!;
    const rock = objects.find((o) => o.id === 'rock-1')!;

    expect(report.repairedCount).toBeGreaterThanOrEqual(2);
    expect(getObjectDimensions(trunk).x).toBeLessThanOrEqual(6.6);
    expect(trunk.position.y).toBe(0);
    expect(Math.abs(rock.position.x)).toBeLessThanOrEqual(32);
    expect(rock.position.y).toBe(0);
  });

  it('Teste B — Taverna 3D: desobstrui portas e resolve sobreposição de mobília com NPC 2D integrado', () => {
    const innkeeper = createNpc2DProfile({
      id: 'npc-taverneiro',
      name: 'Bram, o Taverneiro',
      appearance: 'Avental escuro e barba grisalha',
      narrativeRole: 'Dono da taverna',
      position: { x: 0, z: -4 },
    });

    const tavern: SceneObject[] = [
      makeObj({ id: 'door-north', kind: 'door', label: 'Porta Norte', position: { x: 0, y: 0, z: 5 } }),
      makeObj({ id: 'table-blocking', kind: 'furniture', variant: 'table', label: 'Mesa', position: { x: 0, y: 0, z: 5 } }),
      makeObj({ id: 'counter-1', kind: 'furniture', variant: 'counter', label: 'Balcão', position: { x: 0, y: 0, z: -3 } }),
      npcProfileToSceneObject(innkeeper),
    ];

    const world = createWorldState('Taverna do Javali', tavern, [innkeeper]);
    const table = world.objects.find((o) => o.id === 'table-blocking');
    const door = world.objects.find((o) => o.id === 'door-north')!;

    if (table) {
      const dist = Math.hypot(table.position.x - door.position.x, table.position.z - door.position.z);
      expect(dist).toBeGreaterThanOrEqual(1.35);
    }
    expect(world.npcs).toHaveLength(1);
    expect(world.pointsOfInterest.some((p) => p.category === 'npc' && p.name === 'Bram, o Taverneiro')).toBe(true);
  });

  it('Teste C — Masmorra 3D: registra portas, baús e armadilhas ocultas sem revelá-las antes da descoberta', () => {
    const dungeonObjs: SceneObject[] = [
      makeObj({ id: 'door-1', kind: 'door', label: 'Porta de Ferro', position: { x: 0, y: 0, z: 0 }, locked: true }),
      makeObj({ id: 'chest-1', kind: 'furniture', variant: 'chest', label: 'Baú Antigo', position: { x: 4, y: 0, z: -4 } }),
    ];

    const world = createWorldState('Masmorra Sombria', dungeonObjs, [], [
      {
        id: 'poi-chest-1',
        objectId: 'chest-1',
        name: 'Baú Antigo',
        category: 'chest',
        position: { x: 4, y: 0, z: -4 },
        rotationY: 0,
        interactionRadius: 1.8,
        colliderRadius: 0.6,
        description: 'Um baú reforçado com ferro.',
        state: 'closed',
        allowedActions: ['observe', 'examine', 'open', 'collect'],
        visible: true,
        trap: {
          description: 'Agulha envenenada na fechadura',
          dc: 15,
          damage: '1d6 veneno',
          discovered: false,
          disarmed: false,
        },
        loot: ['Chave da Cripta'],
      },
    ]);

    const gmContext = buildWorldStateContextForGM(world);
    expect(gmContext).toContain('Porta de Ferro');
    expect(gmContext).toContain('Baú Antigo');
    expect(gmContext).not.toContain('Agulha envenenada');
  });

  it('Teste D — NPCs 2D: mantém identidade visual persistente, transparência SVG e colisão com paredes', () => {
    const npcA = createNpc2DProfile({ name: 'Lyra', appearance: 'Capuz verde e arco', position: { x: 0, z: 0 } });
    const npcB = createNpc2DProfile({ name: 'Lyra', appearance: 'Capuz verde e arco', position: { x: 0, z: 0 } });

    expect(npcA.visualSeed).toBe(npcB.visualSeed);
    expect(npcA.spriteDataUrl).toBe(npcB.spriteDataUrl);
    expect(npcA.spriteDataUrl.startsWith('data:image/svg+xml')).toBe(true);
    expect(npcA.position.y).toBe(0);

    const wall = makeObj({ id: 'w1', kind: 'wall', label: 'Parede Norte', position: { x: 0, y: 0, z: -2 } });
    const blocked = moveNpc2DWithCollision(npcA, { x: 0, z: -2 }, [wall]);
    expect(blocked.moved).toBe(false);
    expect(blocked.blockedReason).toContain('Parede Norte');
  });

  it('Teste E & F — Consistência narrativa e interatividade atualizam estado único do mundo', () => {
    const objs: SceneObject[] = [
      makeObj({ id: 'door-norte', kind: 'door', label: 'Porta Norte', position: { x: 0, y: 0, z: 6 } }),
    ];
    let world = createWorldState('Salão Principal', objs);

    const openRes = interactWithPoi(world, 'poi-door-norte', 'open');
    expect(openRes.ok).toBe(true);
    world = openRes.world;

    const doorObj = world.objects.find((o) => o.id === 'door-norte')!;
    expect(doorObj.open).toBe(true);
    expect(buildWorldStateContextForGM(world)).toContain('estado=open');
  });
});
