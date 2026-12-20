import { z } from 'zod';
import {
  ArchitecturalStyleSchema,
  BiomeTypeSchema,
  BuildingFunctionSchema,
} from './WorldBrief.schema';

export const WorldPlanBuildingSchema = z.object({
  function: BuildingFunctionSchema,
  name: z.string().max(120),
  count: z.number().int().min(1).max(24),
  floors: z.number().int().min(1).max(5).optional(),
});

export const WorldPlanSchema = z.object({
  kind: z.enum(['settlement', 'wilderness', 'structure_interior', 'single_structure']),
  biome: BiomeTypeSchema,
  style: ArchitecturalStyleSchema,
  timeOfDay: z.enum(['dawn', 'day', 'dusk', 'night']),
  weather: z.enum(['clear', 'overcast', 'mist', 'rain', 'snow']),
  size: z.enum(['hamlet', 'village', 'town']),
  buildings: z
    .array(WorldPlanBuildingSchema)
    .refine((list) => list.reduce((sum, item) => sum + item.count, 0) <= 24, {
      message: 'Total building count must be <= 24',
    }),
  features: z.object({
    plaza: z.boolean(),
    river: z.boolean(),
    bridge: z.boolean(),
    walls: z.boolean(),
    market: z.boolean(),
  }),
  landmarks: z.array(z.string().max(120)).max(12).default([]),
  mood: z.string().max(120),
  propThemes: z.array(z.string().max(120)).max(12).default([]),
  source: z.enum(['ai', 'fallback']).default('ai'),
});

export type WorldPlan = z.infer<typeof WorldPlanSchema>;
