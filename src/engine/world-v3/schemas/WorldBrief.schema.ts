import { z } from 'zod';

export const BiomeTypeSchema = z.enum([
  'temperate_forest',
  'dense_forest',
  'rural',
  'valley',
  'mountainous',
  'swamp',
  'plains',
  'rocky',
  'coast',
  'snowy',
  'urban',
  'blighted',
]);
export type BiomeType = z.infer<typeof BiomeTypeSchema>;

export const ArchitecturalStyleSchema = z.enum([
  'medieval_european',
  'gothic',
  'rural',
  'victorian',
  'colonial',
  'industrial',
  'contemporary',
  'abandoned',
  'dark_fantasy',
]);
export type ArchitecturalStyle = z.infer<typeof ArchitecturalStyleSchema>;

export const BuildingFunctionSchema = z.enum([
  'smithy',
  'church',
  'mansion',
  'rural_house',
  'tavern',
  'market_stall',
  'guardhouse',
  'warehouse',
  'tower',
  'ruin',
  'laboratory',
  'office',
  'shop',
  'clinic',
  'prison',
  'generic',
]);
export type BuildingFunction = z.infer<typeof BuildingFunctionSchema>;

export const SceneTransitionSchema = z.object({
  action: z.enum(['enter_new', 'return', 'stay', 'modify', 'none']),
  locationId: z.string().min(1),
  parentLocationId: z.string().optional(),
  scope: z.enum(['region', 'exterior', 'interior', 'battle']),
  name: z.string().min(1),
  description: z.string().min(1),
  biome: BiomeTypeSchema.optional(),
  requirements: z.array(z.string()).default([]),
});
export type SceneTransition = z.infer<typeof SceneTransitionSchema>;

export const WorldBriefSchema = z.object({
  campaignId: z.string().min(1),
  locationId: z.string().min(1),
  parentLocationId: z.string().optional(),
  scope: z.enum(['region', 'exterior', 'interior', 'battle']),
  name: z.string().min(1),
  description: z.string().min(1),
  biome: BiomeTypeSchema.optional(),
  architecturalStyle: ArchitecturalStyleSchema.optional(),
  requirements: z.array(z.string()).default([]),
  seed: z.string().optional(),
});
export type WorldBrief = z.infer<typeof WorldBriefSchema>;
