import { z } from 'zod';
import { ArchitecturalStyleSchema, BuildingFunctionSchema } from './WorldBrief.schema';

export const Vec3Schema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
});
export type Vec3 = z.infer<typeof Vec3Schema>;

export const RoomTypeSchema = z.enum([
  'hall',
  'corridor',
  'forge_area',
  'storage',
  'nave',
  'sanctuary',
  'sacristy',
  'library',
  'grand_hall',
  'kitchen',
  'bedroom',
  'bathroom',
  'stairwell',
  'basement',
  'attic',
  'living_room',
  'workshop',
  'cellar',
  'lab',
  'sample_room',
  'cold_room',
  'reception',
  'exam_room',
  'cell',
  'office_floor',
  'manager_office',
  'shop_floor',
]);
export type RoomType = z.infer<typeof RoomTypeSchema>;

export const OpeningSchema = z.object({
  id: z.string(),
  kind: z.enum(['door', 'window', 'archway']),
  wallSide: z.enum(['north', 'south', 'east', 'west']),
  offsetAlongWall: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  sillHeight: z.number().min(0).default(0),
  connectsToRoomId: z.string().optional(),
});
export type Opening = z.infer<typeof OpeningSchema>;

export const FurniturePlacementSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  role: z.string(),
  position: Vec3Schema,
  rotationY: z.number(),
  scale: z.number().positive().default(1),
});
export type FurniturePlacement = z.infer<typeof FurniturePlacementSchema>;

export const RoomDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: RoomTypeSchema,
  floorIndex: z.number().int(),
  bounds: z.object({
    x: z.number(),
    z: z.number(),
    width: z.number().positive(),
    depth: z.number().positive(),
  }),
  height: z.number().positive(),
  connectedRoomIds: z.array(z.string()),
  openings: z.array(OpeningSchema),
  furniture: z.array(FurniturePlacementSchema),
  floorMaterial: z.string(),
  wallMaterial: z.string(),
});
export type RoomDefinition = z.infer<typeof RoomDefinitionSchema>;

export const StairDefinitionSchema = z.object({
  id: z.string(),
  fromFloor: z.number().int(),
  toFloor: z.number().int(),
  position: Vec3Schema,
  rotationY: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
  height: z.number().positive(),
  steps: z.number().int().min(4),
});
export type StairDefinition = z.infer<typeof StairDefinitionSchema>;

export const FloorDefinitionSchema = z.object({
  floorIndex: z.number().int(),
  elevationY: z.number(),
  height: z.number().positive(),
  rooms: z.array(RoomDefinitionSchema),
  stairs: z.array(StairDefinitionSchema),
});
export type FloorDefinition = z.infer<typeof FloorDefinitionSchema>;

export const BuildingDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  buildingFunction: BuildingFunctionSchema,
  style: ArchitecturalStyleSchema,
  position: Vec3Schema,
  rotationY: z.number(),
  footprint: z.object({
    width: z.number().positive(),
    depth: z.number().positive(),
  }),
  foundationHeight: z.number().min(0),
  hasBasement: z.boolean().default(false),
  roofType: z.enum(['gable', 'hip', 'spire', 'flat', 'gambrel']),
  roofMaterial: z.string(),
  wallMaterial: z.string(),
  trimMaterial: z.string(),
  hasChimney: z.boolean().default(false),
  hasBellTower: z.boolean().default(false),
  wallTint: z.string().optional(),
  roofTint: z.string().optional(),
  hasPorch: z.boolean().default(false),
  hasHalfTimber: z.boolean().default(false),
  hasSign: z.boolean().default(false),
  isAbandoned: z.boolean().default(false),
  annex: z
    .object({
      width: z.number().positive(),
      depth: z.number().positive(),
      side: z.enum(['east', 'west']),
    })
    .optional(),
  floors: z.array(FloorDefinitionSchema).min(1),
  exteriorProps: z.array(FurniturePlacementSchema).default([]),
});
export type BuildingDefinition = z.infer<typeof BuildingDefinitionSchema>;
