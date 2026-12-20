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
    case 'rural_house':
    default:
      return {
        width: 6 + Math.round(rng() * 6),
        depth: 6 + Math.round(rng() * 4),
        defaultFloors: rng() < 0.35 ? 2 : 1,
      };
  }
}

export function generateBuilding(seed: string, req: BuildingRequest): BuildingDefinition {
  const rng = createSeededRng(deriveSeed(seed, req.id));
  const styleProfile = getStyleProfile(req.style);
  const { width, depth, defaultFloors } = getFootprintForFunction(req.buildingFunction, rng);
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
      : req.buildingFunction === 'rural_house' || req.buildingFunction === 'generic'
        ? rng() < 0.5
          ? 'gable'
          : 'hip'
        : styleProfile.roofType;

  const hasAnnex = (req.buildingFunction === 'rural_house' || req.buildingFunction === 'tavern') && rng() < 0.35;
  const annex = hasAnnex
    ? {
        width: 3.5 + Math.round(rng() * 1.5),
        depth: 4 + Math.round(rng() * 2),
        side: (rng() < 0.5 ? 'east' : 'west') as 'east' | 'west',
      }
    : undefined;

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
