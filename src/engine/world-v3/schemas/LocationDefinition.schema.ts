import { z } from 'zod';
import { BiomeTypeSchema } from './WorldBrief.schema';
import { BuildingDefinitionSchema, Vec3Schema } from './BuildingDefinition.schema';
import { WorldPlanSchema } from './WorldPlan.schema';

export const RoadSegmentSchema = z.object({
  id: z.string(),
  kind: z.enum(['main_road', 'secondary_path', 'trail', 'cobble_plaza', 'bridge']),
  width: z.number().positive(),
  points: z.array(Vec3Schema).min(2),
  material: z.string(),
});
export type RoadSegment = z.infer<typeof RoadSegmentSchema>;

export const WaterBodySchema = z.object({
  id: z.string(),
  kind: z.enum(['river', 'stream', 'lake', 'marsh']),
  points: z.array(Vec3Schema).min(2),
  width: z.number().positive(),
  depth: z.number().positive(),
  waterLevel: z.number(),
});
export type WaterBody = z.infer<typeof WaterBodySchema>;

export const VegetationInstanceSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  kind: z.enum(['tree_old', 'tree_young', 'shrub', 'fern', 'grass', 'flower', 'rock', 'dead_wood']),
  position: Vec3Schema,
  rotationY: z.number(),
  scale: z.number().positive(),
});
export type VegetationInstance = z.infer<typeof VegetationInstanceSchema>;

export const PointOfInterestSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['plaza', 'building_entrance', 'landmark', 'bridge', 'camp', 'quest']),
  position: Vec3Schema,
  linkedLocationId: z.string().optional(),
  /** prédio do próprio local ao qual a entrada pertence (entrar = atravessar a porta, sem trocar de local) */
  buildingId: z.string().optional(),
  description: z.string(),
});
export type PointOfInterest = z.infer<typeof PointOfInterestSchema>;

export const NpcPlacementSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  position: Vec3Schema,
  portraitUrl: z.string().optional(),
  disposition: z.enum(['friendly', 'neutral', 'hostile']).default('neutral'),
});
export type NpcPlacement = z.infer<typeof NpcPlacementSchema>;

export const TerrainPadModifierSchema = z.object({
  kind: z.literal('pad'),
  id: z.string(),
  centerX: z.number(),
  centerZ: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
  rotationY: z.number(),
  targetHeight: z.number(),
  margin: z.number().min(0).default(1),
  falloff: z.number().positive().default(4),
  surface: z.enum(['pad', 'plaza']).default('pad'),
});
export type TerrainPadModifier = z.infer<typeof TerrainPadModifierSchema>;

export const TerrainCorridorModifierSchema = z.object({
  kind: z.literal('corridor'),
  id: z.string(),
  points: z.array(Vec3Schema).min(2),
  width: z.number().positive(),
  shoulder: z.number().min(0).default(1),
  falloff: z.number().positive().default(3),
});
export type TerrainCorridorModifier = z.infer<typeof TerrainCorridorModifierSchema>;

export const TerrainChannelModifierSchema = z.object({
  kind: z.literal('channel'),
  id: z.string(),
  points: z.array(Vec3Schema).min(2),
  width: z.number().positive(),
  depth: z.number().positive().default(1.2),
  bankWidth: z.number().positive().default(4),
  waterLevel: z.number(),
});
export type TerrainChannelModifier = z.infer<typeof TerrainChannelModifierSchema>;

export const TerrainModifierSchema = z.discriminatedUnion('kind', [
  TerrainPadModifierSchema,
  TerrainCorridorModifierSchema,
  TerrainChannelModifierSchema,
]);
export type TerrainModifier = z.infer<typeof TerrainModifierSchema>;

export const LocationDefinitionSchema = z.object({
  id: z.string(),
  parentLocationId: z.string().optional(),
  name: z.string(),
  scope: z.enum(['region', 'exterior', 'interior', 'battle']),
  biome: BiomeTypeSchema,
  seed: z.string(),
  bounds: z.object({
    width: z.number().positive(),
    depth: z.number().positive(),
    chunkSize: z.number().positive().default(64),
    chunkResolution: z.number().int().positive().default(129),
  }),
  spawnPoint: Vec3Schema,
  plan: WorldPlanSchema.optional(),
  terrainModifiers: z.array(TerrainModifierSchema).default([]),
  buildings: z.array(BuildingDefinitionSchema),
  roads: z.array(RoadSegmentSchema),
  waterBodies: z.array(WaterBodySchema),
  vegetation: z.array(VegetationInstanceSchema),
  props: z
    .array(
      z.object({
        id: z.string(),
        kind: z.string(),
        position: Vec3Schema,
        rotationY: z.number(),
        scale: z.number().positive().default(1),
      }),
    )
    .optional(),
  pointsOfInterest: z.array(PointOfInterestSchema),
  npcs: z.array(NpcPlacementSchema),
  atmosphere: z.object({
    timeOfDay: z.enum(['dawn', 'day', 'dusk', 'night']),
    weather: z.enum(['clear', 'overcast', 'mist', 'rain', 'snow']),
    fogColor: z.string(),
    fogDensity: z.number().min(0),
    ambientColor: z.string(),
    ambientIntensity: z.number().min(0),
    sunColor: z.string(),
    sunIntensity: z.number().min(0),
    sunPosition: Vec3Schema,
  }),
  playerModifications: z.array(z.object({
    id: z.string(),
    kind: z.enum(['add_prop', 'remove_prop', 'move_prop', 'state_change']),
    targetId: z.string(),
    payload: z.record(z.string(), z.unknown()),
    timestamp: z.string(),
  })).default([]),
});
export type LocationDefinition = z.infer<typeof LocationDefinitionSchema>;
