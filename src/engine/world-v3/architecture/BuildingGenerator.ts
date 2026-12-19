import type { BuildingDefinition } from '../schemas/BuildingDefinition.schema';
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

function getFootprintForFunction(fn: BuildingFunction): { width: number; depth: number; defaultFloors: number } {
  switch (fn) {
    case 'mansion':
      return { width: 22, depth: 16, defaultFloors: 2 };
    case 'church':
      return { width: 12, depth: 20, defaultFloors: 1 };
    case 'smithy':
      return { width: 11, depth: 9, defaultFloors: 1 };
    case 'tavern':
      return { width: 14, depth: 11, defaultFloors: 2 };
    case 'rural_house':
    default:
      return { width: 9, depth: 8, defaultFloors: 1 };
  }
}

export function generateBuilding(seed: string, req: BuildingRequest): BuildingDefinition {
  const styleProfile = getStyleProfile(req.style);
  const { width, depth, defaultFloors } = getFootprintForFunction(req.buildingFunction);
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
    roofType: req.buildingFunction === 'church' ? 'spire' : styleProfile.roofType,
    roofMaterial: styleProfile.roofMaterial,
    wallMaterial: styleProfile.wallMaterial,
    trimMaterial: styleProfile.trimMaterial,
    hasChimney: req.buildingFunction === 'smithy' || req.buildingFunction === 'mansion' || req.buildingFunction === 'rural_house',
    hasBellTower: req.buildingFunction === 'church',
    floors,
    exteriorProps:
      req.buildingFunction === 'smithy'
        ? [
            {
              id: `ext-${req.id}-barrel`,
              assetId: 'Barrel_03',
              role: 'quench_barrel',
              position: { x: width * 0.5 + 1.2, y: 0, z: 1.5 },
              rotationY: 0,
              scale: 1,
            },
            {
              id: `ext-${req.id}-crate`,
              assetId: 'wooden_crate_01',
              role: 'coal_crate',
              position: { x: width * 0.5 + 1.2, y: 0, z: -1.5 },
              rotationY: 0.4,
              scale: 1,
            },
          ]
        : [],
  };
}
