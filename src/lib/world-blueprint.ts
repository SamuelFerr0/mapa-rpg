import type { Npc2DProfile } from './npc-2d';
import type { PointOfInterest } from './world-state';

export type GenerationMode = 'diorama' | 'continuous_world';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type WeatherType = 'clear' | 'fog' | 'rain' | 'storm';

export const OPEN_WORLD_LIMIT = 120;
export const MAX_WORLD_OBJECTS = 900;

export interface WorldAtmosphere {
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  backgroundColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  fov: number;
}

export interface WorldRegion {
  id: string;
  name: string;
  biome: 'village' | 'forest' | 'farmland' | 'lake' | 'ruins' | 'cave' | 'swamp' | 'mountain';
  center: { x: number; z: number };
  radius: number;
  discovered: boolean;
}

export interface WorldLandmark {
  id: string;
  name: string;
  kind: 'tower' | 'church' | 'windmill' | 'castle' | 'great_tree' | 'ruin';
  position: { x: number; y: number; z: number };
  height: number;
  visibilityRadius: number;
  framedBy?: string;
}

export interface WorldRoad {
  id: string;
  name: string;
  kind: 'main_road' | 'trail' | 'bridge';
  material: 'dirt' | 'stone' | 'wood';
  points: Array<{ x: number; z: number }>;
  width: number;
}

export interface WorldWaterBody {
  id: string;
  name: string;
  kind: 'lake' | 'river' | 'swamp';
  center: { x: number; z: number };
  dimensions: { x: number; z: number };
}

export interface WorldBuildingSpec {
  id: string;
  name: string;
  role: 'church' | 'house' | 'windmill' | 'farmhouse' | 'smithy' | 'tavern' | 'tower' | 'ruin' | 'arch' | 'cave_entrance';
  position: { x: number; y: number; z: number };
  rotationY: number;
  material: 'wood' | 'stone' | 'brick' | 'plaster';
  color?: string;
  scale?: { x: number; y: number; z: number };
  hasInterior?: boolean;
}

export interface WorldBlueprint {
  id: string;
  name: string;
  seed: number;
  mode: GenerationMode;
  dimensions: { width: number; depth: number };
  atmosphere: WorldAtmosphere;
  regions: WorldRegion[];
  roads: WorldRoad[];
  waterBodies: WorldWaterBody[];
  buildings: WorldBuildingSpec[];
  landmarks: WorldLandmark[];
  npcs: Npc2DProfile[];
  pointsOfInterest: PointOfInterest[];
  narrativeHooks: Array<{ id: string; title: string; content: string; regionId: string }>;
}
