import { z } from 'zod';
import { Vec3Schema } from './BuildingDefinition.schema';
import { BiomeTypeSchema } from './WorldBrief.schema';

export const PrefabKindSchema = z.enum([
  'landmark',
  'building_cluster',
  'wall_segment',
  'gate',
  'bridge',
  'pier',
  'camp',
  'cemetery',
  'ruin',
  'plaza_center',
]);
export type PrefabKind = z.infer<typeof PrefabKindSchema>;

export const PrefabPartSchema = z.object({
  id: z.string(),
  kind: z.string(),
  offset: Vec3Schema,
  rotationY: z.number().default(0),
  scale: z.number().positive().default(1),
});
export type PrefabPart = z.infer<typeof PrefabPartSchema>;

export const PrefabDefinitionSchema = z.object({
  slug: z.string(),
  name: z.string(),
  kind: PrefabKindSchema,
  description: z.string().default(''),
  footprint: z.object({
    width: z.number().positive(),
    depth: z.number().positive(),
  }),
  allowedBiomes: z.array(BiomeTypeSchema).default([]),
  tags: z.array(z.string()).default([]),
  parts: z.array(PrefabPartSchema).default([]),
});
export type PrefabDefinition = z.infer<typeof PrefabDefinitionSchema>;
