import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type {
  TerrainCorridorModifier,
  TerrainModifier,
  TerrainPadModifier,
  WaterBody,
} from '../schemas/LocationDefinition.schema';
import type { InterpretedWorldPlan } from './WorldInterpreter';
type BuildingPlanSpec = InterpretedWorldPlan['buildings'][number];
import type { TerrainField } from '../terrain/TerrainField';
import { BUILDING_FRONT_EXTENSION, planBuildingFootprint } from '../architecture/BuildingGenerator';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import { pickCityTemplate } from './cityTemplates';

export interface StreetPolyline {
  id: string;
  kind: 'main_road' | 'secondary_path';
  width: number;
  points: Array<{ x: number; y: number; z: number }>;
}

export interface PlannedLot {
  /** id do prédio (estável): usado para gerar o prédio e ligar POIs e estradas */
  id: string;
  spec: BuildingPlanSpec;
  /** pegada real do prédio (largura já inclui o anexo) */
  footprint: { width: number; depth: number; annexWidth: number; annexShift: number };
  centerX: number;
  centerZ: number;
  targetHeight: number;
  width: number;
  depth: number;
  rotationY: number; // local +Z faces the street
  pad: TerrainPadModifier;
  streetPoint: { x: number; y: number; z: number };
}

export interface SettlementPlanResult {
  plazaCenter: { x: number; y: number; z: number };
  streets: StreetPolyline[];
  lots: PlannedLot[];
  modifiers: TerrainModifier[];
  /** prédios pedidos que não couberam em lugar nenhum (nunca são postos sobre rua) */
  omitted: BuildingPlanSpec[];
}

export interface PlanSettlementOptions {
  /** id do prédio a partir do índice (na ordem final dos lotes) */
  buildingId?: (index: number) => string;
  /** seed usada pelo BuildingGenerator (precisa ser a mesma da geração) */
  buildingSeed?: string;
  /** cidade maior: praça mais ampla */
  isTown?: boolean;
  /** bioma para selecionar template de malha viária urbana */
  biome?: BiomeType;
}

function distToWater(x: number, z: number, waterBodies: WaterBody[]): number {
  let minDist = Infinity;
  for (const wb of waterBodies) {
    for (let i = 0; i < wb.points.length - 1; i++) {
      const a = wb.points[i];
      const b = wb.points[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const d = Math.hypot(x - px, z - pz) - wb.width * 0.5;
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

function smoothHeights(points: Array<{ x: number; y: number; z: number }>, passes = 2): Array<{ x: number; y: number; z: number }> {
  let current = points.map((p) => ({ ...p }));
  for (let pass = 0; pass < passes; pass++) {
    const next = current.map((p, idx) => {
      if (idx === 0 || idx === current.length - 1) return { ...p };
      const avgY = (current[idx - 1].y + current[idx].y * 2 + current[idx + 1].y) / 4;
      return { ...p, y: avgY };
    });
    current = next;
  }
  return current;
}

export function planSettlement(
  seed: string,
  terrain: TerrainField,
  waterBodies: WaterBody[],
  buildingSpecs: BuildingPlanSpec[],
  isInterior: boolean,
  options: PlanSettlementOptions = {},
): SettlementPlanResult {
  const rng = createSeededRng(deriveSeed(seed, 'settlement-planner'));
  const idOf = options.buildingId ?? ((i: number) => `bldg-${i}`);
  const bSeed = options.buildingSeed ?? seed;

  if (isInterior) {
    const centerH = terrain.heightAt(0, 0);
    // Invariante: um local de escopo 'interior' representa um único prédio; nunca empilha prédios em (0,0).
    const singleInteriorSpec = buildingSpecs.slice(0, 1);
    const lots: PlannedLot[] = singleInteriorSpec.map((spec, idx) => {
      const id = idOf(idx);
      const fp = planBuildingFootprint(bSeed, id, spec.buildingFunction);
      const width = fp.width + 1;
      const depth = fp.depth + 1;
      const pad: TerrainPadModifier = {
        kind: 'pad',
        id: `pad-interior-${idx}`,
        centerX: 0,
        centerZ: 0,
        width,
        depth,
        rotationY: 0,
        targetHeight: centerH,
        margin: 2,
        falloff: 4,
        surface: 'pad',
      };
      return {
        id,
        spec,
        footprint: fp,
        centerX: 0,
        centerZ: 0,
        targetHeight: centerH,
        width,
        depth,
        rotationY: 0,
        pad,
        streetPoint: { x: 0, y: centerH, z: fp.depth / 2 + 3 },
      };
    });
    return {
      plazaCenter: { x: 0, y: centerH, z: 0 },
      streets: [],
      lots,
      modifiers: lots.map((l) => l.pad),
      omitted: buildingSpecs.slice(1),
    };
  }

  // Caso especial: estrutura única no exterior (ex.: Mansão no pântano, Laboratório isolado, Cabana na floresta)
  if (buildingSpecs.length === 1) {
    let bestSpot = { x: 0, z: 0, slope: Infinity, height: terrain.heightAt(0, 0) };
    for (let x = -24; x <= 24; x += 8) {
      for (let z = -24; z <= 24; z += 8) {
        if (distToWater(x, z, waterBodies) < 10) continue;
        const s = terrain.sampleAt(x, z);
        if (s.slope < bestSpot.slope) {
          bestSpot = { x, z, slope: s.slope, height: s.height };
        }
      }
    }
    const spec = buildingSpecs[0];
    const id = idOf(0);
    const fp = planBuildingFootprint(bSeed, id, spec.buildingFunction);
    const cx = bestSpot.x;
    const cz = bestSpot.z;
    const h = bestSpot.height;
    const doorZ = cz + fp.depth / 2 + BUILDING_FRONT_EXTENSION + 2.5;
    const courtyardCenter = { x: cx, y: h, z: doorZ + 4 };

    const roadRaw: Array<{ x: number; y: number; z: number }> = [];
    for (let step = 0; step <= 60; step += 6) {
      const rz = doorZ + 2 + step;
      const rx = cx + Math.sin(step * 0.06) * 4.5;
      roadRaw.push({ x: rx, y: step === 0 ? h : terrain.baseHeightAt(rx, rz), z: rz });
    }
    const approachPoints = smoothHeights(roadRaw, 2);
    const approachStreet: StreetPolyline = {
      id: 'street-main',
      kind: 'main_road',
      width: 4.2,
      points: approachPoints,
    };
    const corridor: TerrainCorridorModifier = {
      kind: 'corridor',
      id: 'corridor-street-main',
      points: approachPoints,
      width: approachStreet.width,
      shoulder: 1.5,
      falloff: 4.5,
    };
    const pad: TerrainPadModifier = {
      kind: 'pad',
      id: 'pad-bldg-0',
      centerX: cx + fp.annexShift,
      centerZ: cz,
      width: fp.width + 3.0,
      depth: fp.depth + BUILDING_FRONT_EXTENSION + 3.0,
      rotationY: 0,
      targetHeight: h,
      margin: 2.0,
      falloff: 6.0,
      surface: 'pad',
    };
    const lot: PlannedLot = {
      id,
      spec,
      footprint: fp,
      centerX: cx,
      centerZ: cz,
      targetHeight: h,
      width: pad.width,
      depth: pad.depth,
      rotationY: 0,
      pad,
      streetPoint: approachPoints[0],
    };
    return {
      plazaCenter: courtyardCenter,
      streets: [approachStreet],
      lots: [lot],
      modifiers: [corridor, pad],
      omitted: [],
    };
  }

  // 1. Find flattest point for the plaza
  let bestPlaza = { x: 0, z: 0, slope: Infinity, height: terrain.heightAt(0, 0) };
  for (let x = -32; x <= 32; x += 8) {
    for (let z = -32; z <= 32; z += 8) {
      if (distToWater(x, z, waterBodies) < 8) continue;
      const s = terrain.sampleAt(x, z);
      if (s.slope < bestPlaza.slope) {
        bestPlaza = { x, z, slope: s.slope, height: s.height };
      }
    }
  }
  const plazaCenter = { x: bestPlaza.x, y: bestPlaza.height, z: bestPlaza.z };

  const plazaSize = options.isTown ? 18 : 14;
  const plazaPad: TerrainPadModifier = {
    kind: 'pad',
    id: 'pad-plaza',
    centerX: plazaCenter.x,
    centerZ: plazaCenter.z,
    width: plazaSize,
    depth: plazaSize,
    rotationY: 0,
    targetHeight: plazaCenter.y,
    margin: 2,
    falloff: 5,
    surface: 'plaza',
  };

  // 2. Curved main street passing through the plaza
  const mainAngle = rng() * Math.PI;
  const dirX = Math.cos(mainAngle);
  const dirZ = Math.sin(mainAngle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const curveAmp = (rng() - 0.5) * 14;

  const mainRawPoints: Array<{ x: number; y: number; z: number }> = [];
  for (let t = -80; t <= 80; t += 10) {
    const bend = Math.sin((t / 80) * Math.PI) * curveAmp;
    const x = plazaCenter.x + dirX * t + perpX * bend;
    const z = plazaCenter.z + dirZ * t + perpZ * bend;
    mainRawPoints.push({ x, y: terrain.baseHeightAt(x, z), z });
  }
  const mainPoints = smoothHeights(mainRawPoints, 3);
  const streets: StreetPolyline[] = [
    {
      id: 'street-main',
      kind: 'main_road',
      width: 5.0,
      points: mainPoints,
    },
  ];

  // 3. Em cidade (`isTown`), usa template de malha viária medieval compatível com o bioma; em vila, 1 a 3 ramais
  if (options.isTown) {
    const template = pickCityTemplate(options.biome ?? 'temperate_forest', rng);
    const cosA = Math.cos(mainAngle);
    const sinA = Math.sin(mainAngle);
    template.branches.forEach((br, idx) => {
      const pts = br.points.map(([tx, tz]) => {
        const x = plazaCenter.x + tx * cosA - tz * sinA;
        const z = plazaCenter.z + tx * sinA + tz * cosA;
        return { x, y: terrain.baseHeightAt(x, z), z };
      });
      streets.push({
        id: `street-tpl-${template.id}-${idx}`,
        kind: br.kind,
        width: br.width,
        points: smoothHeights(pts, 2),
      });
    });
  } else {
    const branchCount = 1 + Math.floor(rng() * 3); // 1..3
    for (let b = 0; b < branchCount; b++) {
      const anchorIdx = Math.min(mainPoints.length - 3, Math.max(2, Math.floor((mainPoints.length / (branchCount + 1)) * (b + 1))));
      const anchor = mainPoints[anchorIdx];
      const side = b % 2 === 0 ? 1 : -1;
      const bAngle = mainAngle + side * (Math.PI * 0.42 + (rng() - 0.5) * 0.3);
      const bDirX = Math.cos(bAngle);
      const bDirZ = Math.sin(bAngle);
      const branchRaw: Array<{ x: number; y: number; z: number }> = [];
      for (let d = 0; d <= 50; d += 10) {
        const x = anchor.x + bDirX * d;
        const z = anchor.z + bDirZ * d;
        branchRaw.push({ x, y: terrain.baseHeightAt(x, z), z });
      }
      streets.push({
        id: `street-branch-${b}`,
        kind: 'secondary_path',
        width: 3.5,
        points: smoothHeights(branchRaw, 2),
      });
    }
  }

  // Build corridor modifiers for streets
  const corridorModifiers: TerrainCorridorModifier[] = streets.map((st) => ({
    kind: 'corridor',
    id: `corridor-${st.id}`,
    points: st.points,
    width: st.width,
    shoulder: 1.5,
    falloff: 4.0,
  }));

  // 4. Ordem de colocação: taverna/igreja (de frente para a praça), ferraria, depois o resto
  const sortedSpecs = [...buildingSpecs].sort((a, b) => {
    const rank = (fn: string) => (fn === 'tavern' || fn === 'church' ? 0 : fn === 'smithy' ? 1 : 2);
    return rank(a.buildingFunction) - rank(b.buildingFunction);
  });

  // ---------- helpers geométricos ----------
  interface Obb {
    cx: number;
    cz: number;
    hw: number;
    hd: number;
    rot: number;
  }
  const obbOf = (cx: number, cz: number, rot: number, w: number, d: number, shift = 0): Obb => {
    // inclui a frente (degraus/varanda/placa): o centro do OBB avança metade da extensão;
    // `shift` desloca o retângulo (corpo + anexo) para o lado do anexo
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    return {
      cx: cx + Math.cos(rot) * shift + fx * (BUILDING_FRONT_EXTENSION / 2),
      cz: cz - Math.sin(rot) * shift + fz * (BUILDING_FRONT_EXTENSION / 2),
      hw: w / 2,
      hd: (d + BUILDING_FRONT_EXTENSION) / 2,
      rot,
    };
  };
  const distPointToObb = (px: number, pz: number, o: Obb): number => {
    const dx = px - o.cx;
    const dz = pz - o.cz;
    const c = Math.cos(o.rot);
    const sn = Math.sin(o.rot);
    const lx = dx * c - dz * sn;
    const lz = dx * sn + dz * c;
    return Math.hypot(Math.max(Math.abs(lx) - o.hw, 0), Math.max(Math.abs(lz) - o.hd, 0));
  };
  const obbOverlap = (a: Obb, b: Obb, margin: number): boolean => {
    const axes = [
      { x: Math.cos(a.rot), z: -Math.sin(a.rot) },
      { x: Math.sin(a.rot), z: Math.cos(a.rot) },
      { x: Math.cos(b.rot), z: -Math.sin(b.rot) },
      { x: Math.sin(b.rot), z: Math.cos(b.rot) },
    ];
    const radiusOn = (o: Obb, ax: { x: number; z: number }) => {
      const ux = Math.cos(o.rot);
      const uz = -Math.sin(o.rot);
      const vx = Math.sin(o.rot);
      const vz = Math.cos(o.rot);
      return (o.hw + margin / 2) * Math.abs(ux * ax.x + uz * ax.z) + (o.hd + margin / 2) * Math.abs(vx * ax.x + vz * ax.z);
    };
    for (const ax of axes) {
      const dist = Math.abs((b.cx - a.cx) * ax.x + (b.cz - a.cz) * ax.z);
      if (dist > radiusOn(a, ax) + radiusOn(b, ax)) return false; // eixo separador
    }
    return true;
  };

  // amostras densas (1 m) de todas as ruas, para medir distância à rua mais próxima
  interface StreetSample {
    x: number;
    z: number;
    half: number;
  }
  const streetSamples: StreetSample[] = [];
  const addStreetSamples = (st: StreetPolyline) => {
    for (let i = 0; i < st.points.length - 1; i++) {
      const a = st.points[i];
      const b = st.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(len / 1));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        streetSamples.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, half: st.width / 2 });
      }
    }
  };
  streets.forEach(addStreetSamples);

  interface Candidate {
    sx: number;
    sy: number;
    sz: number;
    nx: number; // normal apontando da rua para o lote
    nz: number;
    streetHalf: number;
    plaza: boolean;
    sortKey: number;
  }
  const makeStreetCandidates = (list: StreetPolyline[]): Candidate[] => {
    const out: Candidate[] = [];
    for (const st of list) {
      // reamostra por comprimento de arco a cada 4 m
      const dense: Array<{ x: number; y: number; z: number; tx: number; tz: number }> = [];
      for (let i = 0; i < st.points.length - 1; i++) {
        const a = st.points[i];
        const b = st.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const n = Math.max(1, Math.ceil(len / 4));
        for (let k = 0; k < n; k++) {
          const t = k / n;
          dense.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tx: (b.x - a.x) / len, tz: (b.z - a.z) / len });
        }
      }
      for (const p of dense) {
        const d = Math.hypot(p.x - plazaCenter.x, p.z - plazaCenter.z);
        if (d < 8) continue;
        for (const side of [1, -1]) {
          out.push({
            sx: p.x,
            sy: p.y,
            sz: p.z,
            nx: -p.tz * side,
            nz: p.tx * side,
            streetHalf: st.width / 2,
            plaza: false,
            sortKey: d + rng() * 6,
          });
        }
      }
    }
    return out.sort((a, b) => a.sortKey - b.sortKey);
  };

  const lots: PlannedLot[] = [];
  const pads: TerrainPadModifier[] = [plazaPad];
  const lotObbs: Obb[] = [];
  const omitted: BuildingPlanSpec[] = [];
  const idxById = new Map<string, number>();
  const BOUND = 105;

  // Para cada especificação, tenta colocar o prédio em algum candidato válido.
  const tryPlace = (
    spec: BuildingPlanSpec,
    idx: number,
    fp: { width: number; depth: number; annexWidth: number; annexShift: number },
    candidates: Candidate[],
  ): PlannedLot | null => {
    const setback = 1.6 + rng() * 1.0;
    const jitterAngle = ((rng() - 0.5) * 10 * Math.PI) / 180;
    const isPlazaFacing = spec.buildingFunction === 'tavern' || spec.buildingFunction === 'church';
    const plazaMinDist = isPlazaFacing ? 8.0 : 9.5;

    const attempt = (cx: number, cz: number, baseRot: number, cand: Candidate | null, streetPoint: { x: number; y: number; z: number }): PlannedLot | null => {
      if (Math.abs(cx) > BOUND || Math.abs(cz) > BOUND) return null;
      const rot = baseRot + jitterAngle;
      const obb = obbOf(cx, cz, rot, fp.width, fp.depth, fp.annexShift);

      // praça
      if (distPointToObb(plazaCenter.x, plazaCenter.z, obb) < plazaMinDist) return null;
      // qualquer rua (a própria incluída): a frente já está dentro do OBB
      for (const sm of streetSamples) {
        if (distPointToObb(sm.x, sm.z, obb) < sm.half + 1.2) return null;
      }
      // água e declive em 9 pontos da pegada
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      let maxSlope = 0;
      for (const fx of [-1, 0, 1]) {
        for (const fz of [-1, 0, 1]) {
          const lx = fp.annexShift + fx * (fp.width / 2);
          const lz = fz * (fp.depth / 2);
          const wx = cx + lx * c + lz * sn;
          const wz = cz - lx * sn + lz * c;
          if (distToWater(wx, wz, waterBodies) < 4) return null;
          maxSlope = Math.max(maxSlope, terrain.sampleAt(wx, wz).slope);
        }
      }
      if (maxSlope > 0.48) return null;
      // outros prédios (4.2 m de folga entre OBBs incluindo beirais e anexos)
      if (lotObbs.some((o) => obbOverlap(o, obb, 4.2))) return null;

      const baseH = terrain.baseHeightAt(cx, cz);
      const h = cand ? (baseH + cand.sy) / 2 : baseH;
      const pad: TerrainPadModifier = {
        kind: 'pad',
        id: `pad-bldg-${idx}`,
        centerX: cx + Math.cos(rot) * fp.annexShift,
        centerZ: cz - Math.sin(rot) * fp.annexShift,
        width: fp.width + 0.6,
        depth: fp.depth + BUILDING_FRONT_EXTENSION * 0.7,
        rotationY: rot,
        targetHeight: h,
        margin: 1.2,
        falloff: 5.5,
        surface: 'pad',
      };
      lotObbs.push(obb);
      pads.push(pad);
      idxById.set(idOf(idx), idx);
      return {
        id: idOf(idx),
        spec,
        footprint: fp,
        centerX: cx,
        centerZ: cz,
        targetHeight: h,
        width: pad.width,
        depth: pad.depth,
        rotationY: rot,
        pad,
        streetPoint,
      };
    };

    // taverna e igreja: de frente para a praça
    if (isPlazaFacing) {
      const start = rng() * Math.PI * 2;
      for (let k = 0; k < 24; k++) {
        const a = start + (k * Math.PI * 2) / 24;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        const dist = 10.5 + BUILDING_FRONT_EXTENSION + fp.depth / 2;
        const cx = plazaCenter.x + dx * dist;
        const cz = plazaCenter.z + dz * dist;
        const rot = Math.atan2(-dx, -dz);
        const sp = { x: plazaCenter.x + dx * 8, y: plazaCenter.y, z: plazaCenter.z + dz * 8 };
        const lot = attempt(cx, cz, rot, null, sp);
        if (lot) return lot;
      }
    }

    for (const cand of candidates) {
      const offset = cand.streetHalf + setback + BUILDING_FRONT_EXTENSION + fp.depth / 2;
      const cx = cand.sx + cand.nx * offset;
      const cz = cand.sz + cand.nz * offset;
      // a porta (+Z local) olha para a rua: direção (-nx, -nz)
      const rot = Math.atan2(-cand.nx, -cand.nz);
      const lot = attempt(cx, cz, rot, cand, { x: cand.sx, y: cand.sy, z: cand.sz });
      if (lot) return lot;
    }
    return null;
  };

  let candidates = makeStreetCandidates(streets);
  const unplaced: Array<{ spec: BuildingPlanSpec; idx: number; fp: { width: number; depth: number; annexWidth: number; annexShift: number } }> = [];

  sortedSpecs.forEach((spec, idx) => {
    const fp = planBuildingFootprint(bSeed, idOf(idx), spec.buildingFunction);
    const lot = tryPlace(spec, idx, fp, candidates);
    if (lot) lots.push(lot);
    else unplaced.push({ spec, idx, fp });
  });

  // Faltou lote: cria novos ramais (até 3) e tenta de novo, em vez de jogar prédio sobre a rua.
  let extra = 0;
  while (unplaced.length > 0 && extra < 3) {
    const base = streets[extra % streets.length];
    const ai = Math.min(base.points.length - 2, Math.max(1, Math.floor(base.points.length * (0.25 + 0.25 * extra))));
    const anchor = base.points[ai];
    const sideSign = extra % 2 === 0 ? -1 : 1;
    const tx = base.points[ai + 1].x - base.points[ai].x;
    const tz = base.points[ai + 1].z - base.points[ai].z;
    const baseAngle = Math.atan2(tz, tx) + sideSign * (Math.PI * 0.5 + (rng() - 0.5) * 0.3);
    const raw: Array<{ x: number; y: number; z: number }> = [];
    for (let d = 0; d <= 70; d += 10) {
      const x = anchor.x + Math.cos(baseAngle) * d;
      const z = anchor.z + Math.sin(baseAngle) * d;
      raw.push({ x, y: terrain.baseHeightAt(x, z), z });
    }
    const st: StreetPolyline = { id: `street-extra-${extra}`, kind: 'secondary_path', width: 3.5, points: smoothHeights(raw, 2) };
    streets.push(st);
    corridorModifiers.push({ kind: 'corridor', id: `corridor-${st.id}`, points: st.points, width: st.width, shoulder: 1.5, falloff: 4.0 });
    addStreetSamples(st);
    candidates = makeStreetCandidates([st]);
    for (let i = unplaced.length - 1; i >= 0; i--) {
      const u = unplaced[i];
      const lot = tryPlace(u.spec, u.idx, u.fp, candidates);
      if (lot) {
        lots.push(lot);
        unplaced.splice(i, 1);
      }
    }
    extra++;
  }
  for (const u of unplaced) omitted.push(u.spec);

  // mesma ordem dos índices (id estável)
  lots.sort((a, b) => (idxById.get(a.id) ?? 0) - (idxById.get(b.id) ?? 0));

  return {
    plazaCenter,
    streets,
    lots,
    modifiers: [...corridorModifiers, ...pads],
    omitted,
  };
}
