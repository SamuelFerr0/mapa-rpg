import { BUILDING_FRONT_EXTENSION } from '../architecture/BuildingGenerator';
import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { RoadSegment, WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import type { TerrainField } from '../terrain/TerrainField';

export interface WorldPropInstance {
  id: string;
  kind: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  scale: number;
}

function insideAnyBuilding(x: number, z: number, buildings: BuildingDefinition[], margin = 0.8): boolean {
  for (const b of buildings) {
    const dx = x - b.position.x;
    const dz = z - b.position.z;
    const c = Math.cos(b.rotationY);
    const s = Math.sin(b.rotationY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const annexExtra = b.annex ? b.annex.width : 0;
    if (
      Math.abs(lx) <= b.footprint.width / 2 + annexExtra + margin &&
      Math.abs(lz) <= b.footprint.depth / 2 + BUILDING_FRONT_EXTENSION + margin
    ) {
      return true;
    }
  }
  return false;
}

function distToRoads(x: number, z: number, roads: RoadSegment[]): number {
  let minDist = Infinity;
  for (const r of roads) {
    for (let i = 0; i < r.points.length; i++) {
      const p = r.points[i];
      const d = Math.hypot(x - p.x, z - p.z) - r.width / 2;
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

function distToWater(x: number, z: number, waterBodies: WaterBody[]): number {
  let minDist = Infinity;
  for (const w of waterBodies) {
    for (let i = 0; i < w.points.length; i++) {
      const p = w.points[i];
      const d = Math.hypot(x - p.x, z - p.z) - w.width / 2;
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

export interface GenerateVillagePropsOptions {
  isTown?: boolean;
  hasMarket?: boolean;
}

export function generateVillageProps(
  seed: string,
  terrain: TerrainField,
  buildings: BuildingDefinition[],
  roads: RoadSegment[],
  waterBodies: WaterBody[],
  plazaCenter: { x: number; y: number; z: number },
  biome?: BiomeType,
  options: GenerateVillagePropsOptions = {},
): WorldPropInstance[] {
  const rng = createSeededRng(deriveSeed(seed, 'village-props'));
  const props: WorldPropInstance[] = [];
  const isTown = Boolean(options.isTown);
  const hasMarket = Boolean(options.hasMarket);

  const canPlace = (x: number, z: number, roadClearance = 0.8): boolean => {
    if (insideAnyBuilding(x, z, buildings, 0.8)) return false;
    if (distToRoads(x, z, roads) < roadClearance) return false;
    if (distToWater(x, z, waterBodies) < 1.0) return false;
    return true;
  };

  // 1. Centro da praça (apenas em vilas/assentamentos com >= 3 prédios): fonte em cidade, fogueira na neve, poço em vila
  if (buildings.length >= 3) {
    const centerKind = biome === 'snowy' ? 'campfire' : isTown ? 'proc:fountain' : 'well';
    const wellX = plazaCenter.x;
    const wellZ = plazaCenter.z;
    if (!insideAnyBuilding(wellX, wellZ, buildings, 1.4) && distToWater(wellX, wellZ, waterBodies) > 1.5) {
      props.push({
        id: `prop-plaza-${centerKind.replace(':', '-')}`,
        kind: centerKind,
        position: { x: wellX, y: terrain.heightAt(wellX, wellZ), z: wellZ },
        rotationY: 0,
        scale: 1,
      });
      const benchRadius = isTown ? 4.2 : 3.2;
      for (let i = 0; i < 2; i++) {
        const angle = i * Math.PI + 0.4;
        const bx = wellX + Math.cos(angle) * benchRadius;
        const bz = wellZ + Math.sin(angle) * benchRadius;
        if (!insideAnyBuilding(bx, bz, buildings, 0.8)) {
          props.push({
            id: `prop-plaza-bench-${i}`,
            kind: 'bench',
            position: { x: bx, y: terrain.heightAt(bx, bz), z: bz },
            rotationY: -angle + Math.PI / 2,
            scale: 1,
          });
        }
      }
      if (isTown) {
        const nbx = wellX + 5.2;
        const nbz = wellZ - 3.6;
        if (!insideAnyBuilding(nbx, nbz, buildings, 1.0) && distToWater(nbx, nbz, waterBodies) > 1.5) {
          props.push({
            id: 'prop-plaza-notice-board',
            kind: 'proc:notice_board',
            position: { x: nbx, y: terrain.heightAt(nbx, nbz), z: nbz },
            rotationY: Math.atan2(wellX - nbx, wellZ - nbz),
            scale: 1,
          });
        }
      }
      if (hasMarket && biome !== 'snowy') {
        const stallAngles = [0.65, 2.5, -0.65, -2.5];
        const stallRadius = isTown ? 7.2 : 6.0;
        const maxStalls = isTown ? 4 : 2;
        let placed = 0;
        for (let i = 0; i < stallAngles.length && placed < maxStalls; i++) {
          const a = stallAngles[i];
          const sx = wellX + Math.cos(a) * stallRadius;
          const sz = wellZ + Math.sin(a) * stallRadius;
          if (!insideAnyBuilding(sx, sz, buildings, 1.8) && distToWater(sx, sz, waterBodies) > 1.5) {
            props.push({
              id: `prop-market-stall-${placed}`,
              kind: 'proc:market_stall',
              position: { x: sx, y: terrain.heightAt(sx, sz), z: sz },
              rotationY: Math.atan2(wellX - sx, wellZ - sz),
              scale: 1,
            });
            placed++;
          }
        }
      }
    }
  }

  // 2. Postes/lampiões a cada ~18 m na rua principal (lados alternados)
  const mainRoad = roads.find((r) => r.kind === 'main_road');
  if (mainRoad && mainRoad.points.length >= 2) {
    let accDist = 0;
    let lampIdx = 0;
    for (let i = 1; i < mainRoad.points.length; i++) {
      const a = mainRoad.points[i - 1];
      const b = mainRoad.points[i];
      accDist += Math.hypot(b.x - a.x, b.z - a.z);
      if (accDist >= 18) {
        accDist = 0;
        const tx = b.x - a.x;
        const tz = b.z - a.z;
        const len = Math.hypot(tx, tz) || 1;
        const side = lampIdx % 2 === 0 ? 1 : -1;
        const nx = (-tz / len) * side;
        const nz = (tx / len) * side;
        const offset = mainRoad.width / 2 + 1.1;
        const lx = b.x + nx * offset;
        const lz = b.z + nz * offset;
        if (canPlace(lx, lz, 0.8)) {
          props.push({
            id: `prop-lamp-${lampIdx}`,
            kind: 'lamp_post',
            position: { x: lx, y: terrain.heightAt(lx, lz), z: lz },
            rotationY: Math.atan2(-nx, -nz),
            scale: 1,
          });
        }
        lampIdx += 1;
      }
    }
  }

  // 3. Props junto das casas/taverna/ferraria (carroça, pilha de lenha, cercas)
  buildings.forEach((b, idx) => {
    const c = Math.cos(b.rotationY);
    const s = Math.sin(b.rotationY);
    const localOffsets = [
      { lx: b.footprint.width / 2 + 1.8, lz: b.footprint.depth * 0.15, kind: idx % 3 === 0 ? 'cart' : 'woodpile' },
      { lx: -(b.footprint.width / 2 + 1.6), lz: -b.footprint.depth * 0.25, kind: 'fence' },
    ];
    for (const o of localOffsets) {
      if (rng() > 0.65) continue;
      const wx = b.position.x + o.lx * c + o.lz * s;
      const wz = b.position.z - o.lx * s + o.lz * c;
      if (canPlace(wx, wz, 0.85)) {
        props.push({
          id: `prop-bldg-${idx}-${o.kind}`,
          kind: o.kind,
          position: { x: wx, y: terrain.heightAt(wx, wz), z: wz },
          rotationY: b.rotationY,
          scale: 1,
        });
      }
    }
  });

  return props;
}
