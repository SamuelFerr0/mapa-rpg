import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type { BuildingDefinition, FurniturePlacement } from '../schemas/BuildingDefinition.schema';
import type { ArchitecturalStyle, BuildingFunction } from '../schemas/WorldBrief.schema';
import { getStyleProfile } from './ArchitecturalStyles';
import { generateFloorPlans } from './FloorPlanGenerator';
import { furnishRoom } from './InteriorFurnisher';

export interface BuildingRequest {
  id: string;
  name: string;
  buildingFunction: BuildingFunction;
  style: ArchitecturalStyle;
  position: { x: number; y: number; z: number };
  rotationY?: number;
  floorCount?: number;
  hasBasement?: boolean;
}

const WALL_TINTS = ['#e8dec8', '#d9cbb3', '#cbbba0', '#dfd2be', '#c7b89e', '#e2d7c5'];
const ROOF_TINTS = ['#7a3b2e', '#5e352b', '#4a3d35', '#6b4432', '#3c434d', '#874636'];

function getFootprintForFunction(
  fn: BuildingFunction,
  rng: () => number,
): { width: number; depth: number; defaultFloors: number } {
  switch (fn) {
    case 'mansion':
      return { width: 20 + Math.round(rng() * 4), depth: 14 + Math.round(rng() * 3), defaultFloors: 2 };
    case 'church':
      return { width: 11 + Math.round(rng() * 2), depth: 18 + Math.round(rng() * 3), defaultFloors: 1 };
    case 'smithy':
      return { width: 10 + Math.round(rng() * 2), depth: 8 + Math.round(rng() * 2), defaultFloors: 1 };
    case 'tavern':
      return { width: 13 + Math.round(rng() * 2), depth: 10 + Math.round(rng() * 2), defaultFloors: 2 };
    case 'laboratory':
      return { width: 14 + Math.round(rng() * 3), depth: 10 + Math.round(rng() * 2), defaultFloors: 1 };
    case 'rural_house':
    default:
      return {
        width: 6 + Math.round(rng() * 6),
        depth: 6 + Math.round(rng() * 4),
        defaultFloors: rng() < 0.35 ? 2 : 1,
      };
  }
}

interface RolledShape {
  width: number;
  depth: number;
  defaultFloors: number;
  /** sorteio do telhado (só rural_house/generic); null nos demais */
  roofRoll: number | null;
  annex?: { width: number; depth: number; side: 'east' | 'west' };
}

/**
 * Sorteia a forma do prédio. A ORDEM das chamadas ao `rng` é a mesma do gerador antigo
 * (pegada -> telhado -> anexo), então o resultado de seeds já existentes não muda.
 */
function rollShape(fn: BuildingFunction, rng: () => number): RolledShape {
  const { width, depth, defaultFloors } = getFootprintForFunction(fn, rng);
  const roofRoll = fn === 'rural_house' || fn === 'generic' ? rng() : null;
  const hasAnnex = (fn === 'rural_house' || fn === 'tavern') && rng() < 0.35;
  const annex = hasAnnex
    ? {
        width: 3.5 + Math.round(rng() * 1.5),
        depth: 4 + Math.round(rng() * 2),
        side: (rng() < 0.5 ? 'east' : 'west') as 'east' | 'west',
      }
    : undefined;
  return { width, depth, defaultFloors, roofRoll, annex };
}

/** Quanto o prédio avança à frente da fachada (degraus, varanda, placa) para reservar espaço. */
export const BUILDING_FRONT_EXTENSION = 2.3;

/**
 * Pegada real do prédio ANTES de gerá-lo, para o planejador reservar lotes do tamanho certo.
 * `width` já inclui o anexo (conservador: simétrico).
 */
export function planBuildingFootprint(
  seed: string,
  id: string,
  fn: BuildingFunction,
): { width: number; depth: number; annexWidth: number; annexShift: number } {
  const rng = createSeededRng(deriveSeed(seed, id));
  const shape = rollShape(fn, rng);
  const annexWidth = shape.annex ? shape.annex.width : 0;
  // 'east' = +X local. O retângulo total (corpo + anexo) fica deslocado para o lado do anexo.
  const annexShift = shape.annex ? (shape.annex.side === 'east' ? 1 : -1) * (shape.annex.width / 2) : 0;
  return { width: shape.width + annexWidth, depth: shape.depth, annexWidth, annexShift };
}

export function generateBuilding(seed: string, req: BuildingRequest): BuildingDefinition {
  const rng = createSeededRng(deriveSeed(seed, req.id));
  const styleProfile = getStyleProfile(req.style);
  const shape = rollShape(req.buildingFunction, rng);
  const { width, depth, defaultFloors } = shape;
  const floorCount = req.floorCount ?? defaultFloors;
  const hasBasement = req.hasBasement ?? (req.buildingFunction === 'mansion');

  const floors = generateFloorPlans(
    seed,
    req.id,
    req.buildingFunction,
    req.style,
    width,
    depth,
    floorCount,
    hasBasement,
  );

  for (const floor of floors) {
    for (const room of floor.rooms) {
      room.furniture = furnishRoom(seed, room);
    }
  }

  const roofType =
    req.buildingFunction === 'church'
      ? 'spire'
      : shape.roofRoll !== null
        ? shape.roofRoll < 0.5
          ? 'gable'
          : 'hip'
        : styleProfile.roofType;

  const annex = shape.annex;

  const exteriorProps: FurniturePlacement[] = [];
  if (req.buildingFunction === 'smithy') {
    exteriorProps.push({
      id: `ext-${req.id}-barrel`,
      assetId: 'Barrel_03',
      role: 'quench_barrel',
      position: { x: width * 0.5 + 1.1, y: 0, z: depth * 0.25 },
      rotationY: 0,
      scale: 1,
    });
  } else if (req.buildingFunction === 'tavern' || req.buildingFunction === 'rural_house') {
    if (rng() < 0.7) {
      exteriorProps.push({
        id: `ext-${req.id}-crate`,
        assetId: rng() < 0.5 ? 'wooden_crate_01' : 'Barrel_01',
        role: 'exterior_storage',
        position: { x: -width * 0.5 - 0.9, y: 0, z: depth * 0.3 },
        rotationY: rng() * Math.PI,
        scale: 1,
      });
    }
  }

  return {
    id: req.id,
    name: req.name,
    buildingFunction: req.buildingFunction,
    style: req.style,
    position: req.position,
    rotationY: req.rotationY ?? 0,
    footprint: { width, depth },
    foundationHeight: 0.45,
    hasBasement,
    roofType,
    roofMaterial: styleProfile.roofMaterial,
    wallMaterial: styleProfile.wallMaterial,
    trimMaterial: styleProfile.trimMaterial,
    hasChimney: req.buildingFunction === 'smithy' || req.buildingFunction === 'mansion' || req.buildingFunction === 'rural_house' || req.buildingFunction === 'tavern',
    hasBellTower: req.buildingFunction === 'church',
    wallTint: WALL_TINTS[Math.floor(rng() * WALL_TINTS.length)],
    roofTint: ROOF_TINTS[Math.floor(rng() * ROOF_TINTS.length)],
    hasPorch: (req.buildingFunction === 'rural_house' || req.buildingFunction === 'tavern') && rng() < 0.5,
    hasHalfTimber: req.style === 'medieval_european' || req.style === 'rural',
    hasSign: req.buildingFunction === 'tavern' || req.buildingFunction === 'smithy',
    isAbandoned: req.style === 'abandoned',
    annex,
    floors,
    exteriorProps,
  };
}
