// @ts-expect-error Vitest runs in Node; tsconfig excludes @types/node
import { existsSync } from 'node:fs';
// @ts-expect-error Vitest runs in Node; tsconfig excludes @types/node
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_REGISTRY } from './assets/AssetRegistry';
import { generateBuilding } from './architecture/BuildingGenerator';
import { getBuildingGeometry } from './architecture/BuildingGeometry';
import {
  getBuildingDoor,
  isBlockedAtGround,
  localToWorld,
  resolveCircleMove,
  worldToLocal,
} from './core/CollisionWorld';
import { generateWorld } from './core/WorldEngine';
import { resolvePlayerMove } from './core/WorldNavigation';
import { GROUND_JPG_IDS, POLYHAVEN_TEXTURE_FILES } from './rendering/PBRMaterialLibrary';
import { TerrainField } from './terrain/TerrainField';

const FUNCTIONS = ['rural_house', 'tavern', 'smithy', 'church', 'mansion', 'generic', 'warehouse', 'laboratory'] as const;
const STYLES = ['medieval_european', 'gothic', 'contemporary', 'abandoned'] as const;

function makeBuilding(seed: string, fn: (typeof FUNCTIONS)[number], style: (typeof STYLES)[number], rot: number) {
  return generateBuilding(seed, {
    id: `b-${fn}-${style}-${seed}`,
    name: 'Teste',
    buildingFunction: fn,
    style,
    position: { x: 10, y: 0, z: -5 },
    rotationY: rot,
  });
}

describe('Prédio: porta desenhada = vão de colisão', () => {
  it('dá para entrar pela porta, as paredes bloqueiam e todas as salas do térreo são alcançáveis', () => {
    for (const fn of FUNCTIONS) {
      for (const style of STYLES) {
        for (let s = 0; s < 3; s++) {
          const b = makeBuilding(`seed${s}`, fn, style, s * 0.9);
          const g = getBuildingGeometry(b);
          const door = getBuildingDoor(b);

          expect(isBlockedAtGround(door.outside.x, door.outside.z, [b], 0.35)).toBe(false);
          expect(isBlockedAtGround(door.door.x, door.door.z, [b], 0.35)).toBe(false);
          expect(isBlockedAtGround(door.inside.x, door.inside.z, [b], 0.35)).toBe(false);

          // atravessa a porta andando em linha reta
          const p = resolveCircleMove(door.outside, door.inside, [b], { buildingId: null, floor: 0 });
          expect(Math.hypot(p.x - door.inside.x, p.z - door.inside.z)).toBeLessThan(0.15);

          // paredes externas (centro da parede de trás e laterais) bloqueiam
          for (const [lx, lz] of [
            [0, -g.depth / 2],
            [-g.width / 2, 0],
            [g.width / 2, 0],
          ]) {
            const w = localToWorld(b, lx, lz);
            expect(isBlockedAtGround(w.x, w.z, [b], 0.35)).toBe(true);
          }

          // flood fill (células de 0,25 m) a partir de fora
          const cell = 0.25;
          const nx = Math.ceil((g.width + 6) / cell);
          const nz = Math.ceil((g.depth + 6) / cell);
          const ox = -(g.width + 6) / 2;
          const oz = -(g.depth + 6) / 2;
          const free = (i: number, j: number) => {
            const w = localToWorld(b, ox + i * cell, oz + j * cell);
            return !isBlockedAtGround(w.x, w.z, [b], 0.34);
          };
          const seen = new Uint8Array(nx * nz);
          const start = worldToLocal(b, door.outside.x, door.outside.z);
          const si = Math.round((start.lx - ox) / cell);
          const sj = Math.round((start.lz - oz) / cell);
          const stack: Array<[number, number]> = [[si, sj]];
          seen[sj * nx + si] = 1;
          while (stack.length) {
            const [i, j] = stack.pop()!;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const a = i + di;
              const c = j + dj;
              if (a < 0 || c < 0 || a >= nx || c >= nz || seen[c * nx + a] || !free(a, c)) continue;
              seen[c * nx + a] = 1;
              stack.push([a, c]);
            }
          }
          const ground = b.floors.find((f) => f.floorIndex === 0)!;
          ground.rooms.forEach((r) => {
            let reach = false;
            for (let lx = r.bounds.x - r.bounds.width / 2 + 0.6; lx <= r.bounds.x + r.bounds.width / 2 - 0.6 && !reach; lx += cell) {
              for (let lz = r.bounds.z - r.bounds.depth / 2 + 0.6; lz <= r.bounds.z + r.bounds.depth / 2 - 0.6; lz += cell) {
                const i = Math.round((lx - ox) / cell);
                const j = Math.round((lz - oz) / cell);
                if (seen[j * nx + i]) {
                  reach = true;
                  break;
                }
              }
            }
            expect(reach).toBe(true);
          });
        }
      }
    }
  });

  it('sobe a escada, chega ao andar de cima com a altura certa e o jogador pisa sobre o piso', () => {
    let tested = 0;
    for (const fn of ['rural_house', 'tavern', 'mansion'] as const) {
      for (let s = 0; s < 12 && tested < 6; s++) {
        const b = makeBuilding(`up${s}`, fn, 'medieval_european', s * 0.5);
        const g = getBuildingGeometry(b);
        if (g.stairs.length === 0) continue;
        tested++;
        const st = g.stairs[0];
        const A = { lx: st.cx, lz: st.cz - st.depth / 2 - 0.5 };
        const B = { lx: st.cx, lz: st.cz + st.depth / 2 + 0.6 };
        const field = { heightAt: () => b.position.y } as unknown as TerrainField;
        const loc = { buildings: [b], bounds: { width: 400, depth: 400 } } as never;
        const w0 = localToWorld(b, A.lx, A.lz);
        let pose = { x: w0.x, y: 0, z: w0.z, floor: 0, buildingId: b.id as string | null };
        for (let k = 1; k <= 60; k++) {
          const w = localToWorld(b, A.lx + ((B.lx - A.lx) * k) / 60, A.lz + ((B.lz - A.lz) * k) / 60);
          pose = resolvePlayerMove(pose, { x: w.x, z: w.z }, loc, field, { buildingId: pose.buildingId, floor: pose.floor });
        }
        const floor1 = b.floors.find((f) => f.floorIndex === 1)!;
        const expectedY = b.position.y + b.foundationHeight + floor1.elevationY + 0.1;
        expect(pose.floor).toBe(1);
        expect(Math.abs(pose.y - expectedY)).toBeLessThan(0.12);
      }
    }
    expect(tested).toBeGreaterThan(0);
  });
});

describe('Vila: casas fora das ruas, com taverna, ferraria e capela', () => {
  const descriptions = [
    'Uma vila medieval com taverna, igreja, ferraria, casas, praça e estradas.',
    'Vila de São Pedro, pequena vila rural',
    'Uma cidade medieval grande',
  ];

  it('nenhum prédio cruza uma rua, os cantos ficam no terreno nivelado e a porta olha para a rua', () => {
    for (let s = 0; s < 12; s++) {
      const res = generateWorld({
        campaignId: `g-${s}`,
        transition: { action: 'enter_new', locationId: 'vila', scope: 'region', name: `Vila ${s}`, description: descriptions[s % 3], requirements: [] },
      });
      const loc = res.activeLocation!;
      const field = new TerrainField(loc.seed, loc.biome, loc.terrainModifiers);
      const fns = loc.buildings.map((b) => b.buildingFunction);
      expect(fns).toContain('tavern');
      expect(fns).toContain('smithy');
      expect(fns).toContain('church');
      expect(loc.buildings.length).toBeGreaterThanOrEqual(7);
      expect(loc.npcs.some((n) => n.role === 'Ferreiro')).toBe(true);
      expect(isBlockedAtGround(loc.spawnPoint.x, loc.spawnPoint.z, loc.buildings, 0.4)).toBe(false);

      const streets = loc.roads.filter((r) => r.id.startsWith('street-'));
      for (const b of loc.buildings) {
        const xmin = -b.footprint.width / 2 - (b.annex && b.annex.side === 'west' ? b.annex.width : 0);
        const xmax = b.footprint.width / 2 + (b.annex && b.annex.side === 'east' ? b.annex.width : 0);
        const hd = b.footprint.depth / 2;
        for (const st of streets) {
          for (const p of st.points) {
            const { lx, lz } = worldToLocal(b, p.x, p.z);
            const dist = Math.hypot(Math.max(xmin - lx, 0, lx - xmax), Math.max(-hd - lz, 0, lz - (hd + 2.3)));
            expect(dist).toBeGreaterThanOrEqual(st.width / 2 + 1.15);
          }
        }
        for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const w = localToWorld(b, (cx * b.footprint.width) / 2, (cz * b.footprint.depth) / 2);
          expect(Math.abs(field.heightAt(w.x, w.z) - b.position.y)).toBeLessThanOrEqual(0.15);
        }
      }
      for (let i = 0; i < loc.buildings.length; i++) {
        for (let j = i + 1; j < loc.buildings.length; j++) {
          const a = loc.buildings[i];
          const c = loc.buildings[j];
          expect(Math.hypot(a.position.x - c.position.x, a.position.z - c.position.z)).toBeGreaterThan(6);
        }
      }
      const doorRoads = loc.roads.filter((r) => r.id.startsWith('road-door-'));
      loc.buildings.forEach((b, i) => {
        const dr = doorRoads[i];
        if (!dr || dr.points.length < 2) return;
        const p0 = dr.points[0];
        const pl = dr.points[dr.points.length - 1];
        const len = Math.hypot(pl.x - p0.x, pl.z - p0.z) || 1;
        const dot = (Math.sin(b.rotationY) * (pl.x - p0.x)) / len + (Math.cos(b.rotationY) * (pl.z - p0.z)) / len;
        expect(dot).toBeGreaterThan(0.8);
      });
    }
  });
});

describe('Interior avulso (ex.: laboratório criado pelo Mestre)', () => {
  it('nasce dentro, na altura do piso, com saída pela porta e sem terreno gigante', () => {
    const res = generateWorld({
      campaignId: 'lab',
      transition: {
        action: 'enter_new',
        locationId: 'lab',
        parentLocationId: 'vila',
        scope: 'interior',
        name: 'Laboratório',
        description: 'Um laboratório abandonado com bancadas',
        requirements: [],
      },
    });
    const loc = res.activeLocation!;
    const b = loc.buildings[0];
    const g = getBuildingGeometry(b);
    const { lx, lz } = worldToLocal(b, loc.spawnPoint.x, loc.spawnPoint.z);
    expect(Math.abs(lx)).toBeLessThan(g.width / 2);
    expect(Math.abs(lz)).toBeLessThan(g.depth / 2);
    expect(isBlockedAtGround(loc.spawnPoint.x, loc.spawnPoint.z, loc.buildings, 0.35)).toBe(false);
    expect(loc.pointsOfInterest.some((p) => p.linkedLocationId === 'vila')).toBe(true);
    expect(loc.bounds.width).toBeLessThan(80);
  });

  it('"laboratório" vira um laboratório (não uma casa) com vários cômodos e mobília dentro das salas', () => {
    const res = generateWorld({
      campaignId: 'lab2',
      transition: {
        action: 'enter_new',
        locationId: 'lab2',
        parentLocationId: 'vila',
        scope: 'interior',
        name: 'Laboratório Subterrâneo',
        description: 'Um laboratório abandonado com bancadas e frascos',
        requirements: [],
      },
    });
    const b = res.activeLocation!.buildings[0];
    expect(b.buildingFunction).toBe('laboratory');
    const rooms = b.floors.find((f) => f.floorIndex === 0)!.rooms;
    expect(rooms.length).toBeGreaterThanOrEqual(4);
    expect(rooms.some((r) => r.type === 'lab')).toBe(true);
    for (const r of rooms) {
      for (const f of r.furniture) {
        expect(Math.abs(f.position.x - r.bounds.x)).toBeLessThanOrEqual(r.bounds.width / 2);
        expect(Math.abs(f.position.z - r.bounds.z)).toBeLessThanOrEqual(r.bounds.depth / 2);
      }
    }
  });
});

describe('Arquivos de textura e modelos existem em disco', () => {
  // @ts-expect-error Vitest runs in Node; tsconfig excludes @types/node
  const pub = join(process.cwd(), 'public');
  it('toda textura PBR referenciada existe (nomes errados davam 404 e material branco)', () => {
    for (const [id, f] of Object.entries(POLYHAVEN_TEXTURE_FILES)) {
      for (const file of [f.diffuse, f.normal, f.rough]) {
        expect(existsSync(join(pub, 'assets', 'polyhaven', 'textures', id, file)), `${id}/${file}`).toBe(true);
      }
    }
    for (const [id, url] of Object.entries(GROUND_JPG_IDS)) {
      expect(existsSync(join(pub, url)), id).toBe(true);
    }
  });
  it('todo modelo do registro de assets existe', () => {
    for (const [id, meta] of Object.entries(ASSET_REGISTRY)) {
      expect(existsSync(join(pub, meta.file)), id).toBe(true);
    }
  });
});

describe('Regressões: Vila Viking na Neve, Mansão sem casa sobreposta e biomas íngremes', () => {
  it('"Vila Viking na Neve" gera >= 7 construções nórdicas sem sobreposição, fogueira central e coníferas reais', () => {
    for (let s = 0; s < 8; s++) {
      const res = generateWorld({
        campaignId: `viking-snow-${s}`,
        transition: {
          action: 'enter_new',
          locationId: 'vila-viking-na-neve',
          scope: 'region',
          name: 'Vila Viking na Neve',
          description: 'Uma vila viking na neve com cabanas robustas de madeira, fogueira e vento gelado.',
          requirements: [],
        },
      });
      const loc = res.activeLocation;
      expect(loc.biome).toBe('snowy');
      expect(loc.buildings.length).toBeGreaterThanOrEqual(7);
      expect(loc.buildings.every((b) => b.style === 'rural')).toBe(true);
      expect(loc.props?.some((p) => p.kind === 'campfire')).toBe(true);
      expect(loc.vegetation.some((v) => v.assetId === 'fir_sapling' || v.assetId === 'pine_sapling_small')).toBe(true);

      for (let i = 0; i < loc.buildings.length; i++) {
        for (let j = i + 1; j < loc.buildings.length; j++) {
          const a = loc.buildings[i];
          const b = loc.buildings[j];
          const d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
          expect(d).toBeGreaterThan(8);
        }
      }
    }
  });

  it('mansão (exterior ou interior) nunca coloca uma casa rural no meio da mansão mesmo se o WorldPlan pedir múltiplas casas', () => {
    const fakePlan = {
      kind: 'single_structure' as const,
      biome: 'swamp' as const,
      style: 'gothic' as const,
      timeOfDay: 'night' as const,
      weather: 'mist' as const,
      size: 'hamlet' as const,
      buildings: [
        { function: 'mansion' as const, name: 'Mansão Corvo', count: 1, floors: 2 },
        { function: 'rural_house' as const, name: 'Casa', count: 2, floors: 1 },
      ],
      features: { plaza: false, river: false, bridge: false, walls: true, market: false },
      landmarks: [],
      mood: 'sombrio',
      propThemes: [],
      source: 'ai' as const,
    };

    const extRes = generateWorld({
      campaignId: 'mansion-ext',
      transition: {
        action: 'enter_new',
        locationId: 'mansao-ext',
        scope: 'region',
        name: 'Mansão Corvo',
        description: 'Estou em uma mansão antiga, uma grande casa senhorial abandonada.',
        requirements: [],
      },
      worldPlan: fakePlan,
    });
    expect(extRes.activeLocation.buildings.length).toBe(1);
    expect(extRes.activeLocation.buildings[0].buildingFunction).toBe('mansion');

    const intRes = generateWorld({
      campaignId: 'mansion-int',
      transition: {
        action: 'enter_new',
        locationId: 'mansao-int',
        scope: 'interior',
        name: 'Interior da Mansão',
        description: 'No interior da mansão antiga.',
        requirements: [],
      },
      worldPlan: fakePlan,
    });
    expect(intRes.activeLocation.buildings.length).toBe(1);
    expect(intRes.activeLocation.buildings[0].buildingFunction).toBe('mansion');
  });

  it('"Cidade medieval" gera funções variadas (taverna, ferraria, igreja, lojas, guarita, armazém), fonte, mercado e NPCs urbanos', () => {
    const res = generateWorld({
      campaignId: 'cidade-medieval-test',
      transition: {
        action: 'enter_new',
        locationId: 'cidade-medieval',
        scope: 'region',
        name: 'Cidade de Pedralta',
        description: 'Uma cidade medieval movimentada com mercado e praça central.',
        requirements: [],
      },
    });
    const loc = res.activeLocation;
    const fns = new Set(loc.buildings.map((b) => b.buildingFunction));
    expect(fns.has('tavern')).toBe(true);
    expect(fns.has('smithy')).toBe(true);
    expect(fns.has('church')).toBe(true);
    expect(fns.has('shop')).toBe(true);
    expect(fns.has('guardhouse') || fns.has('tower')).toBe(true);
    expect(fns.has('warehouse')).toBe(true);
    expect(loc.roads.some((r) => r.kind === 'main_road' && r.material === 'cobblestone_floor_04')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:fountain')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:market_stall')).toBe(true);
    expect(loc.npcs.some((n) => n.role === 'Mercador')).toBe(true);
    expect(loc.npcs.some((n) => n.role === 'Guarda')).toBe(true);
    expect(loc.npcs.some((n) => n.role === 'Ferreiro')).toBe(true);
  });

  it('ferraria tem oficina externa própria (fornalha, bigorna, barril de têmpera e suporte de armas) com IDs válidos', () => {
    const res = generateWorld({
      campaignId: 'smithy-detail-test',
      transition: {
        action: 'enter_new',
        locationId: 'vila-ferraria',
        scope: 'region',
        name: 'Vila do Vale',
        description: 'Uma vila com ferraria e taverna.',
        requirements: [],
      },
    });
    const smithy = res.activeLocation.buildings.find((b) => b.buildingFunction === 'smithy');
    expect(smithy).toBeTruthy();
    const ext = smithy!.exteriorProps ?? [];
    const ids = ext.map((p) => p.assetId);
    expect(ids).toContain('proc:forge_hearth');
    expect(ids).toContain('proc:anvil');
    expect(ids).toContain('barrel_03');
    expect(ids).toContain('proc:weapon_rack');
    for (const id of ids) {
      expect(id.startsWith('proc:') || id in ASSET_REGISTRY, `asset inválido: ${id}`).toBe(true);
    }
  });

  it('cidade murada usa template viário, gera muralha/portão e cemitério junto à igreja', () => {
    const res = generateWorld({
      campaignId: 'walled-city-test',
      transition: {
        action: 'enter_new',
        locationId: 'cidade-murada',
        scope: 'region',
        name: 'Fortaleza de Pedralta',
        description: 'Uma cidade medieval cercada por muralhas de pedra com mercado e igreja.',
        requirements: [],
      },
    });
    const loc = res.activeLocation;
    expect(loc.roads.some((r) => r.id.startsWith('street-tpl-'))).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:city_gate')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:wall_segment')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:cemetery')).toBe(true);
    expect(loc.pointsOfInterest.some((p) => p.kind === 'landmark' && p.name === 'Portão da Cidade')).toBe(true);
  });

  it('bioma costa escava leito (channel) e gera cais; acampamento e círculo de pedras aparecem quando pedidos', () => {
    const res = generateWorld({
      campaignId: 'coast-camp-test',
      transition: {
        action: 'enter_new',
        locationId: 'baia-antiga',
        scope: 'region',
        name: 'Baía das Ruínas',
        description: 'Uma costa com cais, rio, acampamento e um círculo de pedras antigo.',
        requirements: [],
      },
    });
    const loc = res.activeLocation;
    expect(loc.terrainModifiers.some((m) => m.kind === 'channel')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:wooden_pier')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:wilderness_camp')).toBe(true);
    expect(loc.props?.some((p) => p.kind === 'proc:stone_circle')).toBe(true);
  });
});



