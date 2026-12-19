import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import { LocationDefinitionSchema } from '../schemas/LocationDefinition.schema';

export interface ValidationReport {
  valid: boolean;
  errors: string[];
  stats: {
    buildingCount: number;
    totalRooms: number;
    totalVegetation: number;
    totalRoads: number;
  };
}

export function validateLocationDefinition(location: LocationDefinition): ValidationReport {
  const errors: string[] = [];
  const parsed = LocationDefinitionSchema.safeParse(location);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.')}: ${issue.message}`);
    }
  }

  let totalRooms = 0;
  for (const b of location.buildings) {
    for (const f of b.floors) {
      totalRooms += f.rooms.length;
      for (const r of f.rooms) {
        if (r.bounds.width <= 0 || r.bounds.depth <= 0) {
          errors.push(`Room ${r.id} has invalid dimensions`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      buildingCount: location.buildings.length,
      totalRooms,
      totalVegetation: location.vegetation.length,
      totalRoads: location.roads.length,
    },
  };
}
