import { z } from 'zod';
import { BiomeTypeSchema } from './WorldBrief.schema';
import { BuildingDefinitionSchema, Vec3Schema } from './BuildingDefinition.schema';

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
  buildings: z.array(BuildingDefinitionSchema),
  roads: z.array(RoadSegmentSchema),
  waterBodies: z.array(WaterBodySchema),
  vegetation: z.array(VegetationInstanceSchema),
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
