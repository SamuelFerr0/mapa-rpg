import type { ArchitecturalStyle } from '../schemas/WorldBrief.schema';

export interface StyleProfile {
  id: ArchitecturalStyle;
  wallMaterial: string;
  roofMaterial: string;
  trimMaterial: string;
  floorMaterial: string;
  roofType: 'gable' | 'hip' | 'spire' | 'flat' | 'gambrel';
  wallColor: string;
  roofColor: string;
  trimColor: string;
  floorHeight: number;
}

export const ARCHITECTURAL_STYLES: Record<ArchitecturalStyle, StyleProfile> = {
  medieval_european: {
    id: 'medieval_european',
    wallMaterial: 'plastered_wall',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'wood_planks',
    floorMaterial: 'wood_planks',
    roofType: 'gable',
    wallColor: '#d8ceb8',
    roofColor: '#7a3b2e',
    trimColor: '#4a3525',
    floorHeight: 3.4,
  },
  gothic: {
    id: 'gothic',
    wallMaterial: 'rock_face',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'mossy_cobblestone',
    floorMaterial: 'cobblestone_floor_04',
    roofType: 'spire',
    wallColor: '#56585c',
    roofColor: '#2c3038',
    trimColor: '#36383d',
    floorHeight: 4.2,
  },
  rural: {
    id: 'rural',
    wallMaterial: 'wood_planks',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'bark_willow',
    floorMaterial: 'wood_planks',
    roofType: 'gable',
    wallColor: '#8b6c4a',
    roofColor: '#6e583b',
    trimColor: '#4f3b26',
    floorHeight: 3.0,
  },
  victorian: {
    id: 'victorian',
    wallMaterial: 'medieval_red_brick',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'wood_planks',
    floorMaterial: 'wood_planks',
    roofType: 'hip',
    wallColor: '#843b32',
    roofColor: '#343840',
    trimColor: '#d8d2c5',
    floorHeight: 3.8,
  },
  colonial: {
    id: 'colonial',
    wallMaterial: 'plastered_wall',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'wood_planks',
    floorMaterial: 'wood_planks',
    roofType: 'hip',
    wallColor: '#e5dfd2',
    roofColor: '#6b362b',
    trimColor: '#3b4a3e',
    floorHeight: 3.6,
  },
  industrial: {
    id: 'industrial',
    wallMaterial: 'medieval_red_brick',
    roofMaterial: 'rock_face',
    trimMaterial: 'rock_face',
    floorMaterial: 'cobblestone_floor_04',
    roofType: 'flat',
    wallColor: '#6e3a32',
    roofColor: '#3b3e42',
    trimColor: '#282a2e',
    floorHeight: 4.4,
  },
  contemporary: {
    id: 'contemporary',
    wallMaterial: 'plastered_wall',
    roofMaterial: 'rock_face',
    trimMaterial: 'rock_face',
    floorMaterial: 'modern_lab_floor',
    roofType: 'flat',
    wallColor: '#d2d4d6',
    roofColor: '#404347',
    trimColor: '#232629',
    floorHeight: 3.2,
  },
  abandoned: {
    id: 'abandoned',
    wallMaterial: 'mossy_cobblestone',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'bark_willow',
    floorMaterial: 'mud_cracked_dry_03',
    roofType: 'gable',
    wallColor: '#5c5a52',
    roofColor: '#3d3934',
    trimColor: '#3a3228',
    floorHeight: 3.5,
  },
  dark_fantasy: {
    id: 'dark_fantasy',
    wallMaterial: 'rock_face',
    roofMaterial: 'roof_tiles_14',
    trimMaterial: 'rock_face',
    floorMaterial: 'cobblestone_floor_04',
    roofType: 'spire',
    wallColor: '#3a3842',
    roofColor: '#1f1d26',
    trimColor: '#2b2833',
    floorHeight: 4.4,
  },
};

export function getStyleProfile(style: ArchitecturalStyle): StyleProfile {
  return ARCHITECTURAL_STYLES[style] ?? ARCHITECTURAL_STYLES.medieval_european;
}
