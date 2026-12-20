import { z } from 'zod';
import { LocationDefinitionSchema } from './LocationDefinition.schema';

export const WorldDefinitionSchema = z.object({
  schemaVersion: z.literal(4),
  id: z.string(),
  campaignId: z.string(),
  name: z.string(),
  seed: z.string(),
  activeLocationId: z.string(),
  locations: z.record(z.string(), LocationDefinitionSchema),
  updatedAt: z.string(),
});
export type WorldDefinition = z.infer<typeof WorldDefinitionSchema>;

/**
 * Migrates saved WorldDefinition payloads from older schema versions (e.g. v3 -> v4).
 */
export function migrateWorldDefinition(raw: unknown): WorldDefinition {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid WorldDefinition payload');
  }
  const obj = raw as Record<string, unknown>;
  const version = Number(obj.schemaVersion ?? 3);
  if (version <= 3) {
    const rawLocations = (obj.locations && typeof obj.locations === 'object' ? obj.locations : {}) as Record<string, Record<string, unknown>>;
    const migratedLocations: Record<string, unknown> = {};
    for (const [k, loc] of Object.entries(rawLocations)) {
      migratedLocations[k] = {
        ...loc,
        terrainModifiers: Array.isArray(loc.terrainModifiers) ? loc.terrainModifiers : [],
      };
    }
    return WorldDefinitionSchema.parse({
      ...obj,
      schemaVersion: 4,
      locations: migratedLocations,
    });
  }
  return WorldDefinitionSchema.parse(obj);
}

