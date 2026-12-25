import type { BuildingDefinition, FloorDefinition, RoomDefinition } from '../schemas/BuildingDefinition.schema';

/**
 * Fonte ÚNICA de geometria de um prédio.
 *
 * O renderer desenha exatamente estas peças e a colisão testa exatamente as mesmas peças,
 * então porta desenhada == vão de colisão, e parede desenhada == parede sólida.
 *
 * Tudo é calculado de forma determinística a partir do `BuildingDefinition` (sem sorteios
 * novos), portanto mundos já salvos continuam válidos: só a forma de desenhar muda.
 *
 * Espaço local: origem no centro da pegada, +X à direita, +Z é a FRENTE (onde fica a porta).
 * Alturas (y) das peças são relativas ao "datum" do andar (= foundationHeight + elevationY).
 */

export const FLOOR_SLAB_THICKNESS = 0.1;
export const PLAYER_HEIGHT = 1.8;
export const EXTERIOR_WALL = 0.28;
export const INTERIOR_WALL = 0.14;
export const ENTRANCE_WIDTH = 1.4;
export const ENTRANCE_HEIGHT = 2.4;
export const INTERIOR_DOOR_WIDTH = 1.1;
export const INTERIOR_DOOR_HEIGHT = 2.2;
export const ENTRANCE_RAMP_LENGTH = 1.2;
export const ENTRANCE_RAMP_HALF_WIDTH = 0.85;

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export type PieceKind = 'wall' | 'lintel' | 'sill' | 'rail' | 'glass' | 'frame';

export interface BoxPiece {
  id: string;
  kind: PieceKind;
  floorIndex: number;
  exterior: boolean;
  cx: number;
  cz: number;
  sx: number;
  sz: number;
  y0: number;
  y1: number;
  blocks: boolean;
  /** false = peça só de colisão (não é desenhada) */
  visible: boolean;
}

export interface OpeningInst {
  id: string;
  kind: 'door' | 'window';
  floorIndex: number;
  exterior: boolean;
  cx: number;
  cz: number;
  /** eixo ao longo do qual a parede corre */
  axis: 'x' | 'z';
  width: number;
  height: number;
  sill: number;
  /** normal para fora (exterior) */
  nx: number;
  nz: number;
}

export interface StairInst {
  id: string;
  fromFloor: number;
  toFloor: number;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  rise: number;
  steps: number;
}

export interface FloorGeometry {
  floorIndex: number;
  /** y do piso (base do andar) relativo à origem do prédio = foundationHeight + elevationY */
  datumY: number;
  height: number;
  slabs: Rect[];
  pieces: BoxPiece[];
  openings: OpeningInst[];
}

export interface BuildingGeometry {
  buildingId: string;
  width: number;
  depth: number;
  floors: FloorGeometry[];
  stairs: StairInst[];
  entrance: { x: number; z: number; width: number; height: number };
  /** y (relativo à origem do prédio) onde o telhado começa */
  roofBaseY: number;
  topFloorIndex: number;
}

type Span = [number, number];

const EPS = 0.2;

function subtractSpans(base: Span, cuts: Span[]): Span[] {
  const sorted = cuts
    .map((c): Span => [Math.min(c[0], c[1]), Math.max(c[0], c[1])])
    .filter((c) => c[1] > base[0] && c[0] < base[1])
    .sort((a, b) => a[0] - b[0]);
  const out: Span[] = [];
  let cursor = base[0];
  for (const [a, b] of sorted) {
    if (a > cursor + 1e-4) out.push([cursor, Math.min(a, base[1])]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < base[1] - 1e-4) out.push([cursor, base[1]]);
  return out.filter((s) => s[1] - s[0] > 0.02);
}

function roomRect(r: RoomDefinition): Rect {
  return {
    x0: r.bounds.x - r.bounds.width / 2,
    x1: r.bounds.x + r.bounds.width / 2,
    z0: r.bounds.z - r.bounds.depth / 2,
    z1: r.bounds.z + r.bounds.depth / 2,
  };
}

function subtractRect(rect: Rect, hole: Rect): Rect[] {
  const ix0 = Math.max(rect.x0, hole.x0);
  const ix1 = Math.min(rect.x1, hole.x1);
  const iz0 = Math.max(rect.z0, hole.z0);
  const iz1 = Math.min(rect.z1, hole.z1);
  if (ix1 <= ix0 || iz1 <= iz0) return [rect];
  const out: Rect[] = [];
  if (iz0 > rect.z0) out.push({ x0: rect.x0, x1: rect.x1, z0: rect.z0, z1: iz0 });
  if (iz1 < rect.z1) out.push({ x0: rect.x0, x1: rect.x1, z0: iz1, z1: rect.z1 });
  if (ix0 > rect.x0) out.push({ x0: rect.x0, x1: ix0, z0: iz0, z1: iz1 });
  if (ix1 < rect.x1) out.push({ x0: ix1, x1: rect.x1, z0: iz0, z1: iz1 });
  return out.filter((r) => r.x1 - r.x0 > 0.02 && r.z1 - r.z0 > 0.02);
}

function stairRect(s: StairInst, pad = 0): Rect {
  return {
    x0: s.cx - s.width / 2 - pad,
    x1: s.cx + s.width / 2 + pad,
    z0: s.cz - s.depth / 2 - pad,
    z1: s.cz + s.depth / 2 + pad,
  };
}

function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
}

interface Run {
  axis: 'x' | 'z'; // 'x' = a parede corre ao longo de X (z constante)
  coord: number;
  a: number;
  b: number;
}

interface Adjacency {
  ai: number;
  bi: number;
  axis: 'x' | 'z';
  coord: number;
  a: number;
  b: number;
}

function buildInteriorRuns(rooms: RoomDefinition[], hw: number, hd: number): Run[] {
  const edges: Run[] = [];
  for (const r of rooms) {
    const q = roomRect(r);
    const push = (axis: 'x' | 'z', coord: number, a: number, b: number) => {
      const lim = axis === 'x' ? hd : hw;
      if (Math.abs(coord) >= lim - EPS) return; // perímetro: tratado como parede externa
      if (Math.abs(coord) > lim + EPS) return;
      edges.push({ axis, coord, a: Math.max(a, -(axis === 'x' ? hw : hd)), b: Math.min(b, axis === 'x' ? hw : hd) });
    };
    push('x', q.z0, q.x0, q.x1);
    push('x', q.z1, q.x0, q.x1);
    push('z', q.x0, q.z0, q.z1);
    push('z', q.x1, q.z0, q.z1);
  }

  const runs: Run[] = [];
  for (const axis of ['x', 'z'] as const) {
    const list = edges.filter((e) => e.axis === axis).sort((p, q) => p.coord - q.coord);
    // agrupa por coordenada
    const clusters: Run[][] = [];
    for (const e of list) {
      const last = clusters[clusters.length - 1];
      if (last && Math.abs(last[0].coord - e.coord) < 0.15) last.push(e);
      else clusters.push([e]);
    }
    for (const cl of clusters) {
      const coord = cl.reduce((s, e) => s + e.coord, 0) / cl.length;
      const spans = cl.map((e): Span => [e.a, e.b]).sort((p, q) => p[0] - q[0]);
      let cur: Span | null = null;
      for (const s of spans) {
        if (!cur) cur = [s[0], s[1]];
        else if (s[0] <= cur[1] + 0.05) cur[1] = Math.max(cur[1], s[1]);
        else {
          runs.push({ axis, coord, a: cur[0], b: cur[1] });
          cur = [s[0], s[1]];
        }
      }
      if (cur) runs.push({ axis, coord, a: cur[0], b: cur[1] });
    }
  }
  return runs.filter((r) => r.b - r.a > 0.1);
}

function buildAdjacency(rooms: RoomDefinition[]): Adjacency[] {
  const out: Adjacency[] = [];
  const rects = rooms.map(roomRect);
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const A = rects[i];
      const B = rects[j];
      // parede vertical compartilhada (corre ao longo de Z)
      for (const [L, R, li, ri] of [
        [A, B, i, j],
        [B, A, j, i],
      ] as Array<[Rect, Rect, number, number]>) {
        if (Math.abs(L.x1 - R.x0) < EPS) {
          const a = Math.max(L.z0, R.z0);
          const b = Math.min(L.z1, R.z1);
          if (b - a >= 1.3) out.push({ ai: li, bi: ri, axis: 'z', coord: (L.x1 + R.x0) / 2, a, b });
        }
        if (Math.abs(L.z1 - R.z0) < EPS) {
          const a = Math.max(L.x0, R.x0);
          const b = Math.min(L.x1, R.x1);
          if (b - a >= 1.3) out.push({ ai: li, bi: ri, axis: 'x', coord: (L.z1 + R.z0) / 2, a, b });
        }
      }
    }
  }
  return out;
}

function placeStair(b: BuildingDefinition, from: FloorDefinition, to: FloorDefinition, order: number): StairInst {
  const W = b.footprint.width;
  const D = b.footprint.depth;
  const hw = W / 2;
  const hd = D / 2;
  const width = 1.4;
  const depth = Math.max(2.2, Math.min(3.2, D - 2.6));
  const rise = Math.max(2.4, to.elevationY - from.elevationY || from.height);
  const side = order % 2 === 0 ? -1 : 1;
  const cx = side * (hw - EXTERIOR_WALL / 2 - 0.4 - width / 2);
  const z0 = Math.min(-hd + 1.3, hd - 1.2 - depth);
  return {
    id: `stair-${b.id}-${from.floorIndex}`,
    fromFloor: from.floorIndex,
    toFloor: to.floorIndex,
    cx,
    cz: z0 + depth / 2,
    width,
    depth,
    rise,
    steps: Math.max(8, Math.round(rise / 0.2)),
  };
}

function roomIndexAt(rooms: RoomDefinition[], x: number, z: number): number {
  let best = -1;
  let bestD = Infinity;
  rooms.forEach((r, i) => {
    const q = roomRect(r);
    const dx = Math.max(q.x0 - x, 0, x - q.x1);
    const dz = Math.max(q.z0 - z, 0, z - q.z1);
    const d = Math.hypot(dx, dz);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

const ENTRY_ROOM_PREFERENCE = ['hall', 'grand_hall', 'living_room', 'nave', 'workshop', 'forge_area'];

function chooseEntranceX(rooms: RoomDefinition[], hw: number, hd: number): number {
  const front = rooms.filter((r) => roomRect(r).z1 >= hd - EPS);
  if (front.length === 0) return 0;
  let bestX = 0;
  let bestScore = Infinity;
  for (const r of front) {
    const q = roomRect(r);
    const lo = Math.max(-hw + 1.4, q.x0 + ENTRANCE_WIDTH / 2 + 0.5);
    const hi = Math.min(hw - 1.4, q.x1 - ENTRANCE_WIDTH / 2 - 0.5);
    let x: number;
    if (lo <= hi) x = Math.max(lo, Math.min(hi, 0));
    else x = (q.x0 + q.x1) / 2;
    const pref = ENTRY_ROOM_PREFERENCE.indexOf(r.type);
    const score = Math.abs(x) + (pref >= 0 ? 0 : 0.6) + (lo <= hi ? 0 : 3);
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  return bestX;
}

function windowSpecFor(b: BuildingDefinition, floorHeight: number): { width: number; height: number; sill: number } {
  if (b.buildingFunction === 'church') {
    const height = Math.min(2.4, floorHeight - 1.4);
    return { width: 1.0, height, sill: 1.0 };
  }
  return { width: 1.1, height: 1.3, sill: 0.95 };
}

const cache = new WeakMap<BuildingDefinition, BuildingGeometry>();

export function getBuildingGeometry(b: BuildingDefinition): BuildingGeometry {
  let g = cache.get(b);
  if (!g) {
    g = computeBuildingGeometry(b);
    cache.set(b, g);
  }
  return g;
}

export function computeBuildingGeometry(b: BuildingDefinition): BuildingGeometry {
  const W = b.footprint.width;
  const D = b.footprint.depth;
  const hw = W / 2;
  const hd = D / 2;
  const floorDefs = b.floors
    .filter((f) => f.floorIndex >= 0)
    .slice()
    .sort((p, q) => p.floorIndex - q.floorIndex);

  // ---- escadas ----
  const stairs: StairInst[] = [];
  for (let i = 0; i < floorDefs.length - 1; i++) {
    stairs.push(placeStair(b, floorDefs[i], floorDefs[i + 1], i));
  }

  const ground = floorDefs.find((f) => f.floorIndex === 0) ?? floorDefs[0];
  const entranceX = ground ? chooseEntranceX(ground.rooms, hw, hd) : 0;
  const entrance = { x: entranceX, z: hd, width: ENTRANCE_WIDTH, height: ENTRANCE_HEIGHT };
  const winSeedBase = b.id.split('').reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7);

  const floors: FloorGeometry[] = floorDefs.map((fd) => {
    const datumY = b.foundationHeight + fd.elevationY;
    const H = fd.height;
    const pieces: BoxPiece[] = [];
    const openings: OpeningInst[] = [];
    let pid = 0;
    const addPiece = (p: Omit<BoxPiece, 'id' | 'floorIndex' | 'blocks' | 'visible'> & { blocks?: boolean; visible?: boolean }) => {
      const blocks = p.blocks ?? (p.kind !== 'frame' && p.y0 < PLAYER_HEIGHT);
      pieces.push({
        ...p,
        id: `${b.id}-f${fd.floorIndex}-p${pid++}`,
        floorIndex: fd.floorIndex,
        blocks,
        visible: p.visible ?? true,
      });
    };

    const ownStairs = stairs.filter((s) => s.fromFloor === fd.floorIndex);
    const arrivingStairs = stairs.filter((s) => s.toFloor === fd.floorIndex);
    // áreas livres de parede: a escada, a aproximação por baixo (andar de partida) e o patamar (andar de chegada)
    const stairCutRects: Rect[] = [
      ...ownStairs.map((s): Rect => ({ x0: s.cx - s.width / 2 - 0.2, x1: s.cx + s.width / 2 + 0.2, z0: s.cz - s.depth / 2 - 1.0, z1: s.cz + s.depth / 2 + 0.2 })),
      ...arrivingStairs.map((s): Rect => ({ x0: s.cx - s.width / 2 - 0.2, x1: s.cx + s.width / 2 + 0.2, z0: s.cz - s.depth / 2 - 0.2, z1: s.cz + s.depth / 2 + 1.2 })),
    ];

    // ---- pisos ----
    let slabs: Rect[] = fd.rooms.map(roomRect);
    for (const s of arrivingStairs) {
      const hole = stairRect(s, 0);
      slabs = slabs.flatMap((r) => subtractRect(r, hole));
    }

    // ---- paredes interiores + portas ----
    const runs = buildInteriorRuns(fd.rooms, hw, hd);
    const adjacency = buildAdjacency(fd.rooms);

    // sala raiz para BFS
    let rootIdx = 0;
    if (fd.floorIndex === 0 || arrivingStairs.length === 0) {
      rootIdx = roomIndexAt(fd.rooms, entranceX, hd - 0.4);
    } else {
      const s = arrivingStairs[0];
      rootIdx = roomIndexAt(fd.rooms, s.cx, s.cz + s.depth / 2 + 0.6);
    }
    if (rootIdx < 0) rootIdx = 0;

    interface DoorPick {
      axis: 'x' | 'z';
      coord: number;
      pos: number;
    }
    const doors: DoorPick[] = [];
    const expandRect = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, x1: r.x1 + m, z0: r.z0 - m, z1: r.z1 + m });
    const doorSpanFree = (axis: 'x' | 'z', coord: number, pos: number, strict: boolean): boolean => {
      const half = INTERIOR_DOOR_WIDTH / 2 + 0.1;
      const probe: Rect =
        axis === 'x'
          ? { x0: pos - half, x1: pos + half, z0: coord - 0.3, z1: coord + 0.3 }
          : { x0: coord - 0.3, x1: coord + 0.3, z0: pos - half, z1: pos + half };
      // portas ficam longe das escadas (e dos guarda-corpos); se não houver jeito, relaxa
      if (stairCutRects.some((r) => rectsIntersect(expandRect(r, strict ? 0.9 : 0), probe))) return false;
      return !doors.some((d) => d.axis === axis && Math.abs(d.coord - coord) < 0.3 && Math.abs(d.pos - pos) < INTERIOR_DOOR_WIDTH + 0.2);
    };
    const pickDoor = (adj: Adjacency): boolean => {
      const lo = adj.a + INTERIOR_DOOR_WIDTH / 2 + 0.25;
      const hi = adj.b - INTERIOR_DOOR_WIDTH / 2 - 0.25;
      if (hi < lo) return false;
      const fractions = [0.5, 0.35, 0.65, 0.2, 0.8, 0.0, 1.0];
      for (const f of fractions) {
        const pos = lo + (hi - lo) * f;
        if (doorSpanFree(adj.axis, adj.coord, pos, true)) {
          doors.push({ axis: adj.axis, coord: adj.coord, pos });
          return true;
        }
      }
      // sem posição folgada: escolhe a que fica mais longe das escadas
      let best: number | null = null;
      let bestClear = -1;
      for (const f of fractions) {
        const pos = lo + (hi - lo) * f;
        if (!doorSpanFree(adj.axis, adj.coord, pos, false)) continue;
        const px = adj.axis === 'x' ? pos : adj.coord;
        const pz = adj.axis === 'x' ? adj.coord : pos;
        let clear = 99;
        for (const r of stairCutRects) {
          const dx = Math.max(r.x0 - px, 0, px - r.x1);
          const dz = Math.max(r.z0 - pz, 0, pz - r.z1);
          clear = Math.min(clear, Math.hypot(dx, dz));
        }
        if (clear > bestClear) {
          bestClear = clear;
          best = pos;
        }
      }
      if (best === null) return false;
      doors.push({ axis: adj.axis, coord: adj.coord, pos: best });
      return true;
    };

    const reached = new Set<number>([rootIdx]);
    const sortedAdj = adjacency.slice().sort((p, q) => q.b - q.a - (p.b - p.a));
    let progress = true;
    while (progress) {
      progress = false;
      for (const adj of sortedAdj) {
        const aIn = reached.has(adj.ai);
        const bIn = reached.has(adj.bi);
        if (aIn === bIn) continue;
        if (pickDoor(adj)) {
          reached.add(aIn ? adj.bi : adj.ai);
          progress = true;
        }
      }
    }

    // portas interiores -> peças de parede
    for (const run of runs) {
      const cuts: Span[] = [];
      for (const d of doors) {
        if (d.axis !== run.axis || Math.abs(d.coord - run.coord) > 0.25) continue;
        if (d.pos < run.a - 0.01 || d.pos > run.b + 0.01) continue;
        cuts.push([d.pos - INTERIOR_DOOR_WIDTH / 2, d.pos + INTERIOR_DOOR_WIDTH / 2]);
        const cx = run.axis === 'x' ? d.pos : run.coord;
        const cz = run.axis === 'x' ? run.coord : d.pos;
        openings.push({
          id: `${b.id}-f${fd.floorIndex}-door-${openings.length}`,
          kind: 'door',
          floorIndex: fd.floorIndex,
          exterior: false,
          cx,
          cz,
          axis: run.axis,
          width: INTERIOR_DOOR_WIDTH,
          height: INTERIOR_DOOR_HEIGHT,
          sill: 0,
          nx: 0,
          nz: 0,
        });
        // verga
        addPiece({
          kind: 'lintel',
          exterior: false,
          cx,
          cz,
          sx: run.axis === 'x' ? INTERIOR_DOOR_WIDTH : INTERIOR_WALL,
          sz: run.axis === 'x' ? INTERIOR_WALL : INTERIOR_DOOR_WIDTH,
          y0: INTERIOR_DOOR_HEIGHT,
          y1: H,
        });
      }
      // escadas cortam paredes que as atravessam
      for (const r of stairCutRects) {
        if (run.axis === 'x' && run.coord > r.z0 && run.coord < r.z1) cuts.push([r.x0, r.x1]);
        if (run.axis === 'z' && run.coord > r.x0 && run.coord < r.x1) cuts.push([r.z0, r.z1]);
      }
      for (const [s0, s1] of subtractSpans([run.a, run.b], cuts)) {
        const len = s1 - s0;
        const mid = (s0 + s1) / 2;
        addPiece({
          kind: 'wall',
          exterior: false,
          cx: run.axis === 'x' ? mid : run.coord,
          cz: run.axis === 'x' ? run.coord : mid,
          sx: run.axis === 'x' ? len : INTERIOR_WALL,
          sz: run.axis === 'x' ? INTERIOR_WALL : len,
          y0: 0,
          y1: H,
        });
      }
    }

    // ---- paredes externas + entrada + janelas ----
    const win = windowSpecFor(b, H);
    const sides: Array<{ side: 'north' | 'south' | 'east' | 'west'; axis: 'x' | 'z'; coord: number; len: number; nx: number; nz: number }> = [
      { side: 'north', axis: 'x', coord: -hd, len: W, nx: 0, nz: -1 },
      { side: 'south', axis: 'x', coord: hd, len: W, nx: 0, nz: 1 },
      { side: 'west', axis: 'z', coord: -hw, len: D, nx: -1, nz: 0 },
      { side: 'east', axis: 'z', coord: hw, len: D, nx: 1, nz: 0 },
    ];

    sides.forEach((sd, sIdx) => {
      const half = sd.len / 2;
      // intervalo coberto pela parede (N/S cobrem os cantos)
      const base: Span = sd.axis === 'x' ? [-half - EXTERIOR_WALL / 2, half + EXTERIOR_WALL / 2] : [-half + EXTERIOR_WALL / 2, half - EXTERIOR_WALL / 2];
      const cuts: Span[] = [];
      const placed: Array<{ pos: number; width: number; height: number; sill: number; kind: 'door' | 'window' }> = [];

      if (sd.side === 'south' && fd.floorIndex === 0) {
        placed.push({ pos: entranceX, width: ENTRANCE_WIDTH, height: ENTRANCE_HEIGHT, sill: 0, kind: 'door' });
      }

      // janelas
      const n = Math.max(0, Math.min(4, Math.floor((sd.len - 1.6) / 3.4)));
      for (let i = 0; i < n; i++) {
        const pos = -half + ((i + 0.5) * sd.len) / n;
        // evita porta de entrada
        if (sd.side === 'south' && fd.floorIndex === 0 && Math.abs(pos - entranceX) < ENTRANCE_WIDTH / 2 + win.width / 2 + 0.5) continue;
        // evita encontro com paredes interiores
        const meetsWall = runs.some((r) => {
          if (r.axis === sd.axis) return false;
          if (Math.abs(r.coord - pos) >= win.width / 2 + 0.35) return false;
          // a parede interna precisa chegar até esta parede externa
          const reachLow = sd.coord < 0;
          return reachLow ? r.a <= sd.coord + 0.35 : r.b >= sd.coord - 0.35;
        });
        if (meetsWall) continue;
        // evita escadas encostadas na parede lateral
        if (sd.axis === 'z' && stairCutRects.some((r) => pos > r.z0 - 0.5 && pos < r.z1 + 0.5 && Math.abs(sd.coord - (r.x0 + r.x1) / 2) < 2.6)) continue;
        // alguns vãos ficam fechados para variar (determinístico)
        const h = (winSeedBase + sIdx * 131 + i * 17 + fd.floorIndex * 53) % 11;
        if (b.isAbandoned && h === 0) continue;
        placed.push({ pos, width: win.width, height: win.height, sill: win.sill, kind: 'window' });
      }

      for (const o of placed) cuts.push([o.pos - o.width / 2, o.pos + o.width / 2]);

      const emit = (s0: number, s1: number, y0: number, y1: number, kind: PieceKind) => {
        if (y1 - y0 < 0.02 || s1 - s0 < 0.02) return;
        const mid = (s0 + s1) / 2;
        addPiece({
          kind,
          exterior: true,
          cx: sd.axis === 'x' ? mid : sd.coord,
          cz: sd.axis === 'x' ? sd.coord : mid,
          sx: sd.axis === 'x' ? s1 - s0 : EXTERIOR_WALL,
          sz: sd.axis === 'x' ? EXTERIOR_WALL : s1 - s0,
          y0,
          y1,
        });
      };

      for (const [s0, s1] of subtractSpans(base, cuts)) emit(s0, s1, 0, H, 'wall');

      for (const o of placed) {
        const o0 = o.pos - o.width / 2;
        const o1 = o.pos + o.width / 2;
        if (o.sill > 0) emit(o0, o1, 0, o.sill, 'sill');
        emit(o0, o1, o.sill + o.height, H, 'lintel');
        const cx = sd.axis === 'x' ? o.pos : sd.coord;
        const cz = sd.axis === 'x' ? sd.coord : o.pos;
        openings.push({
          id: `${b.id}-f${fd.floorIndex}-${o.kind}-${openings.length}`,
          kind: o.kind,
          floorIndex: fd.floorIndex,
          exterior: true,
          cx,
          cz,
          axis: sd.axis,
          width: o.width,
          height: o.height,
          sill: o.sill,
          nx: sd.nx,
          nz: sd.nz,
        });
        if (o.kind === 'window') {
          addPiece({
            kind: 'glass',
            exterior: true,
            cx,
            cz,
            sx: sd.axis === 'x' ? o.width : 0.06,
            sz: sd.axis === 'x' ? 0.06 : o.width,
            y0: o.sill,
            y1: o.sill + o.height,
            blocks: true,
          });
        }
      }
    });

    // ---- escadas: guarda-corpos e travas de colisão ----
    for (const s of ownStairs) {
      // no andar de partida: laterais (só colisão) e fim superior
      for (const sign of [-1, 1]) {
        addPiece({ kind: 'rail', exterior: false, cx: s.cx + sign * (s.width / 2 + 0.05), cz: s.cz, sx: 0.1, sz: s.depth, y0: 0, y1: 1.0, blocks: true, visible: false });
      }
      addPiece({ kind: 'rail', exterior: false, cx: s.cx, cz: s.cz + s.depth / 2 + 0.05, sx: s.width + 0.2, sz: 0.1, y0: 0, y1: 1.0, blocks: true, visible: false });
    }
    for (const s of arrivingStairs) {
      // no andar de chegada: guarda-corpo ao redor do vão (exceto a borda superior, por onde se sobe)
      for (const sign of [-1, 1]) {
        addPiece({ kind: 'rail', exterior: false, cx: s.cx + sign * (s.width / 2 + 0.05), cz: s.cz, sx: 0.08, sz: s.depth, y0: 0, y1: 1.0, blocks: true });
      }
      addPiece({ kind: 'rail', exterior: false, cx: s.cx, cz: s.cz - s.depth / 2 - 0.05, sx: s.width + 0.2, sz: 0.08, y0: 0, y1: 1.0, blocks: true });
    }

    return { floorIndex: fd.floorIndex, datumY, height: H, slabs, pieces, openings };
  });

  // anexo lateral (galpão): sólido, só colisão (o desenho é feito pelo renderer)
  if (b.annex && floors[0]) {
    const sign = b.annex.side === 'east' ? 1 : -1;
    floors[0].pieces.push({
      id: `${b.id}-annex`,
      kind: 'wall',
      floorIndex: floors[0].floorIndex,
      exterior: true,
      cx: sign * (hw + b.annex.width / 2 - 0.1),
      cz: 0,
      sx: b.annex.width,
      sz: b.annex.depth,
      y0: 0,
      y1: 2.8,
      blocks: true,
      visible: false,
    });
  }

  const topDef = floorDefs[floorDefs.length - 1];
  const roofBaseY = topDef ? b.foundationHeight + topDef.elevationY + topDef.height : b.foundationHeight + 3;

  return {
    buildingId: b.id,
    width: W,
    depth: D,
    floors,
    stairs,
    entrance,
    roofBaseY,
    topFloorIndex: topDef ? topDef.floorIndex : 0,
  };
}

export function floorGeometry(g: BuildingGeometry, floorIndex: number): FloorGeometry | undefined {
  return g.floors.find((f) => f.floorIndex === floorIndex);
}

/** y (relativo à origem do prédio) da superfície onde se pisa no andar indicado */
export function floorTopY(g: BuildingGeometry, floorIndex: number): number {
  const f = floorGeometry(g, floorIndex) ?? g.floors[0];
  return (f ? f.datumY : 0) + FLOOR_SLAB_THICKNESS;
}
