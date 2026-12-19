import type { ArchitecturalStyle, BiomeType } from '../schemas/WorldBrief.schema';

export type AssetCategory = 'architecture' | 'furniture' | 'vegetation' | 'prop' | 'lighting' | 'tool';

export interface AssetMetadata {
  id: string;
  file: string;
  category: AssetCategory;
  dimensions: { width: number; height: number; depth: number };
  origin: 'bottom-center' | 'center';
  scale: number;
  tags: string[];
  allowedBiomes: BiomeType[] | 'all';
  architecturalStyles: ArchitecturalStyle[] | 'all';
  collider: 'box' | 'hull' | 'none';
  license: 'CC0';
  source: 'Poly Haven';
}

export interface PbrMaterialMetadata {
  id: string;
  name: string;
  diffuse: string;
  normal: string;
  roughness: string;
  ao: string;
  repeat: [number, number];
  license: 'CC0';
  source: 'Poly Haven';
}
