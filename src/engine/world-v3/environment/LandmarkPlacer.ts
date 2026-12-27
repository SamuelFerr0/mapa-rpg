import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
import type { PointOfInterest, RoadSegment, WaterBody } from '../schemas/LocationDefinition.schema';
import type { BiomeType } from '../schemas/WorldBrief.schema';
import type { WorldPlan } from '../schemas/WorldPlan.schema';
import type { TerrainField } from '../terrain/TerrainField';
import type { WorldPropInstance } from './PropGenerator';

export interface PlaceLandmarksInput {
  seed: string;
  locationId: string;
  biome: BiomeType;
  description: string;
  plan?: WorldPlan;
  terrain: TerrainField;
  buildings: BuildingDefinition[];
  roads: RoadSegment[];
  waterBodies: WaterBody[];
  plazaCenter: { x: number; y: number; z: number };
  wantsSettlement: boolean;
  isTown: boolean;
}

export interface PlaceLandmarksResult {
  props: WorldPropInstance[];
  pois: PointOfInterest[];
}

function insideAnyBuilding(x: number, z: number, buildings: BuildingDefinition[], margin = 3.0): boolean {
  for (const b of buildings) {
    const dx = x - b.position.x;
    const dz = z - b.position.z;
    const c = Math.cos(b.rotationY);
    const s = Math.sin(b.rotationY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const extraW = b.annex ? b.annex.width : 0;
    if (
      Math.abs(lx) <= b.footprint.width * 0.5 + extraW + margin &&
      Math.abs(lz) <= b.footprint.depth * 0.5 + 3.0 + margin
    ) {
      return true;
    }
  }
  return false;
}

function segmentsIntersect2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): { x: number; z: number } | null {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / denom;
  const u = ((cx - ax) * rZ - (cz - az) * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: ax + t * rX, z: az + t * rZ };
  }
  return null;
}

/**
 * Posiciona prefabs e landmarks prontos (pontes automáticas em cruzamentos rua×rio,
 * muralha/portão quando `features.walls`, moinho, cemitério, cais costeiro, acampamento e círculo de pedras).
 */
export function placeLandmarks(input: PlaceLandmarksInput): PlaceLandmarksResult {
  const rng = createSeededRng(deriveSeed(input.seed, 'landmarks'));
  const props: WorldPropInstance[] = [];
  const pois: PointOfInterest[] = [];
  const text = `${input.description} ${(input.plan?.landmarks ?? []).join(' ')}`.toLowerCase();

  // 1. Pontes automáticas onde estradas cruzam rios/riachos
  const placedBridges: Array<{ x: number; z: number }> = [];
  for (const road of input.roads) {
    if (road.kind !== 'main_road' && road.kind !== 'secondary_path') continue;
    for (const wb of input.waterBodies) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const ra = road.points[i];
        const rb = road.points[i + 1];
        for (let j = 0; j < wb.points.length - 1; j++) {
          const wa = wb.points[j];
          const wbP = wb.points[j + 1];
          const hit = segmentsIntersect2D(ra.x, ra.z, rb.x, rb.z, wa.x, wa.z, wbP.x, wbP.z);
          if (!hit) continue;
          if (placedBridges.some((b) => Math.hypot(b.x - hit.x, b.z - hit.z) < 8)) continue;
          placedBridges.push(hit);
          const rotY = Math.atan2(rb.x - ra.x, rb.z - ra.z);
          const y = Math.max(wb.waterLevel + 0.15, input.terrain.heightAt(hit.x, hit.z));
          props.push({
            id: `prefab-bridge-${placedBridges.length}`,
            kind: 'proc:stone_bridge',
            position: { x: hit.x, y, z: hit.z },
            rotationY: rotY,
            scale: 1,
          });
          pois.push({
            id: `poi-bridge-${placedBridges.length}`,
            name: 'Ponte de Pedra',
            kind: 'bridge',
            position: { x: hit.x, y, z: hit.z },
            description: 'Ponte de pedra que atravessa o curso d’água.',
          });
        }
      }
    }
  }

  // 2. Muralha e portão quando solicitado (`features.walls` ou texto)
  const wantsWalls = Boolean(input.plan?.features.walls || /\b(muralha|muralhas|fortaleza|cercada por muros)\b/.test(text));
  if (wantsWalls && input.wantsSettlement && input.buildings.length >= 3) {
    const radius = input.isTown ? 48 : 38;
    const segments = 16;
    const cx = input.plazaCenter.x;
    const cz = input.plazaCenter.z;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const wx = cx + Math.cos(angle) * radius;
      const wz = cz + Math.sin(angle) * radius;
      const rotY = -angle + Math.PI / 2;
      // Portão ao sul (i === 4 -> angle = PI/2)
      const isGate = i === 4;
      const y = input.terrain.heightAt(wx, wz);
      props.push({
        id: isGate ? 'prefab-city-gate-south' : `prefab-wall-${i}`,
        kind: isGate ? 'proc:city_gate' : 'proc:wall_segment',
        position: { x: wx, y, z: wz },
        rotationY: rotY,
        scale: 1,
      });
      if (isGate) {
        pois.push({
          id: 'poi-city-gate',
          name: 'Portão da Cidade',
          kind: 'landmark',
          position: { x: wx, y, z: wz },
          description: 'Entrada principal pela muralha de pedra.',
        });
      }
    }
  }

  // 3. Cemitério junto à igreja/capela
  const church = input.buildings.find((b) => b.buildingFunction === 'church');
  if (church && input.biome !== 'urban') {
    const c = Math.cos(church.rotationY);
    const s = Math.sin(church.rotationY);
    const gx = church.position.x + (church.footprint.width * 0.5 + 8.5) * c;
    const gz = church.position.z - (church.footprint.width * 0.5 + 8.5) * s;
    if (!insideAnyBuilding(gx, gz, input.buildings, 2.5)) {
      const y = input.terrain.heightAt(gx, gz);
      props.push({
        id: 'prefab-cemetery',
        kind: 'proc:cemetery',
        position: { x: gx, y, z: gz },
        rotationY: church.rotationY,
        scale: 1,
      });
      pois.push({
        id: 'poi-cemetery',
        name: 'Cemitério',
        kind: 'landmark',
        position: { x: gx, y, z: gz },
        description: 'Pequeno cemitério murado ao lado do templo.',
      });
    }
  }

  // 4. Moinho de vento nos arredores de vilas/cidades rurais ou de planície
  if (
    input.wantsSettlement &&
    ['rural', 'plains', 'valley', 'temperate_forest'].includes(input.biome) &&
    input.buildings.length >= 4
  ) {
    const angle = rng() * Math.PI * 2;
    const dist = input.isTown ? 42 : 34;
    const mx = input.plazaCenter.x + Math.cos(angle) * dist;
    const mz = input.plazaCenter.z + Math.sin(angle) * dist;
    if (!insideAnyBuilding(mx, mz, input.buildings, 4.0)) {
      const y = input.terrain.heightAt(mx, mz);
      props.push({
        id: 'prefab-windmill',
        kind: 'proc:windmill',
        position: { x: mx, y, z: mz },
        rotationY: angle + Math.PI,
        scale: 1,
      });
      pois.push({
        id: 'poi-windmill',
        name: 'Moinho de Vento',
        kind: 'landmark',
        position: { x: mx, y, z: mz },
        description: 'Moinho de pedra e madeira que gira ao vento.',
      });
    }
  }

  // 5. Cais/Píer de madeira em bioma costeiro ou quando solicitado
  if ((input.biome === 'coast' || /\b(cais|porto|doca|pier|píer)\b/.test(text)) && input.waterBodies.length > 0) {
    const wb = input.waterBodies[0];
    const mid = wb.points[Math.floor(wb.points.length / 2)];
    if (mid) {
      props.push({
        id: 'prefab-wooden-pier',
        kind: 'proc:wooden_pier',
        position: { x: mid.x + wb.width * 0.45, y: wb.waterLevel + 0.12, z: mid.z },
        rotationY: Math.PI / 2,
        scale: 1,
      });
      pois.push({
        id: 'poi-wooden-pier',
        name: 'Cais de Madeira',
        kind: 'landmark',
        position: { x: mid.x + wb.width * 0.45, y: wb.waterLevel + 0.4, z: mid.z },
        description: 'Píer de madeira com barco atracado.',
      });
    }
  }

  // 6. Acampamento selvagem (`kind: 'wilderness'` ou texto)
  if (input.plan?.kind === 'wilderness' || /\b(acampamento|fogueira|tenda|camp)\b/.test(text)) {
    const cx = input.wantsSettlement ? input.plazaCenter.x + 36 : input.plazaCenter.x;
    const cz = input.wantsSettlement ? input.plazaCenter.z - 28 : input.plazaCenter.z;
    if (!insideAnyBuilding(cx, cz, input.buildings, 4.0)) {
      const y = input.terrain.heightAt(cx, cz);
      props.push({
        id: 'prefab-wilderness-camp',
        kind: 'proc:wilderness_camp',
        position: { x: cx, y, z: cz },
        rotationY: rng() * Math.PI * 2,
        scale: 1,
      });
      pois.push({
        id: 'poi-wilderness-camp',
        name: 'Acampamento',
        kind: 'camp',
        position: { x: cx, y, z: cz },
        description: 'Tendas montadas em torno de uma fogueira acesa.',
      });
    }
  }

  // 7. Círculo de pedras / ruína antiga
  if (/\b(ru[ií]na|c[ií]rculo de pedras|mon[oó]lito|santu[aá]rio|druida)\b/.test(text)) {
    const rx = input.wantsSettlement ? input.plazaCenter.x - 36 : input.plazaCenter.x + 14;
    const rz = input.wantsSettlement ? input.plazaCenter.z - 28 : input.plazaCenter.z - 14;
    if (!insideAnyBuilding(rx, rz, input.buildings, 4.5)) {
      const y = input.terrain.heightAt(rx, rz);
      props.push({
        id: 'prefab-stone-circle',
        kind: 'proc:stone_circle',
        position: { x: rx, y, z: rz },
        rotationY: 0,
        scale: 1,
      });
      pois.push({
        id: 'poi-stone-circle',
        name: 'Círculo de Pedras',
        kind: 'landmark',
        position: { x: rx, y, z: rz },
        description: 'Monólitos antigos cobertos de musgo.',
      });
    }
  }

  return { props, pois };
}
