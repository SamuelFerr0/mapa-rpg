export type TerrainCategory = 'nature' | 'urban_building' | 'special';

export interface TerrainMaterialDef {
  id: string;
  label: string;
  category: TerrainCategory;
  baseMaterial: 'grass' | 'dirt' | 'stone' | 'sand' | 'wood' | 'tile' | 'marble' | 'water' | 'brick';
  color: string;
  roughness: number;
  metalness: number;
  textureScale: number;
  supportsInstancedGrass?: boolean;
}

export const TERRAIN_MATERIALS: Record<string, TerrainMaterialDef> = {
  // Natureza
  grama_verde: { id: 'grama_verde', label: 'Grama Verde', category: 'nature', baseMaterial: 'grass', color: '#3b5e34', roughness: 0.92, metalness: 0.0, textureScale: 2.5, supportsInstancedGrass: true },
  grama_seca: { id: 'grama_seca', label: 'Grama Seca', category: 'nature', baseMaterial: 'grass', color: '#6b6639', roughness: 0.94, metalness: 0.0, textureScale: 2.5, supportsInstancedGrass: true },
  grama_alta: { id: 'grama_alta', label: 'Grama Alta', category: 'nature', baseMaterial: 'grass', color: '#2f5229', roughness: 0.9, metalness: 0.0, textureScale: 2.0, supportsInstancedGrass: true },
  terra: { id: 'terra', label: 'Terra', category: 'nature', baseMaterial: 'dirt', color: '#5c4430', roughness: 0.95, metalness: 0.0, textureScale: 3.0 },
  terra_umida: { id: 'terra_umida', label: 'Terra Úmida', category: 'nature', baseMaterial: 'dirt', color: '#3d2c1e', roughness: 0.78, metalness: 0.04, textureScale: 3.0 },
  lama: { id: 'lama', label: 'Lama', category: 'nature', baseMaterial: 'dirt', color: '#362a20', roughness: 0.55, metalness: 0.08, textureScale: 2.5 },
  pedra_natural: { id: 'pedra_natural', label: 'Pedras Naturais', category: 'nature', baseMaterial: 'stone', color: '#696864', roughness: 0.88, metalness: 0.05, textureScale: 2.2 },
  cascalho: { id: 'cascalho', label: 'Cascalho', category: 'nature', baseMaterial: 'stone', color: '#78746c', roughness: 0.92, metalness: 0.02, textureScale: 4.0 },
  areia: { id: 'areia', label: 'Areia', category: 'nature', baseMaterial: 'sand', color: '#bfa87a', roughness: 0.96, metalness: 0.0, textureScale: 3.5 },
  neve: { id: 'neve', label: 'Neve', category: 'nature', baseMaterial: 'sand', color: '#dfe6eb', roughness: 0.82, metalness: 0.02, textureScale: 2.5 },
  musgo: { id: 'musgo', label: 'Musgo', category: 'nature', baseMaterial: 'grass', color: '#364d2b', roughness: 0.91, metalness: 0.0, textureScale: 3.0 },
  folhagem: { id: 'folhagem', label: 'Folhagem Acumulada', category: 'nature', baseMaterial: 'dirt', color: '#543b24', roughness: 0.93, metalness: 0.0, textureScale: 2.8 },

  // Construções e áreas urbanas
  pedra_irregular: { id: 'pedra_irregular', label: 'Pedra Irregular', category: 'urban_building', baseMaterial: 'stone', color: '#5e5c58', roughness: 0.86, metalness: 0.05, textureScale: 2.0 },
  paralelepipedo: { id: 'paralelepipedo', label: 'Paralelepípedo', category: 'urban_building', baseMaterial: 'stone', color: '#525256', roughness: 0.82, metalness: 0.06, textureScale: 3.0 },
  madeira: { id: 'madeira', label: 'Piso de Madeira', category: 'urban_building', baseMaterial: 'wood', color: '#6b4a31', roughness: 0.78, metalness: 0.02, textureScale: 2.4 },
  ceramica: { id: 'ceramica', label: 'Piso de Cerâmica', category: 'urban_building', baseMaterial: 'tile', color: '#8a7e72', roughness: 0.55, metalness: 0.05, textureScale: 3.2 },
  marmore: { id: 'marmore', label: 'Mármore', category: 'urban_building', baseMaterial: 'marble', color: '#cfc9be', roughness: 0.32, metalness: 0.08, textureScale: 1.8 },
  concreto: { id: 'concreto', label: 'Concreto', category: 'urban_building', baseMaterial: 'stone', color: '#6e7175', roughness: 0.9, metalness: 0.03, textureScale: 2.5 },
  tijolos: { id: 'tijolos', label: 'Tijolos', category: 'urban_building', baseMaterial: 'brick', color: '#7a4538', roughness: 0.88, metalness: 0.02, textureScale: 3.0 },
  piso_envelhecido: { id: 'piso_envelhecido', label: 'Piso Envelhecido', category: 'urban_building', baseMaterial: 'wood', color: '#4d3828', roughness: 0.91, metalness: 0.02, textureScale: 2.4 },
  pavimentacao_deteriorada: { id: 'pavimentacao_deteriorada', label: 'Pavimentação Deteriorada', category: 'urban_building', baseMaterial: 'stone', color: '#4a4946', roughness: 0.92, metalness: 0.04, textureScale: 2.6 },

  // Ambientes especiais
  masmorra: { id: 'masmorra', label: 'Chão de Masmorra', category: 'special', baseMaterial: 'stone', color: '#3b3c40', roughness: 0.89, metalness: 0.06, textureScale: 2.2 },
  castelo: { id: 'castelo', label: 'Piso de Castelo', category: 'special', baseMaterial: 'stone', color: '#59585c', roughness: 0.76, metalness: 0.08, textureScale: 2.0 },
  igreja: { id: 'igreja', label: 'Piso de Igreja', category: 'special', baseMaterial: 'marble', color: '#757068', roughness: 0.45, metalness: 0.06, textureScale: 2.0 },
  industrial: { id: 'industrial', label: 'Piso Industrial', category: 'special', baseMaterial: 'tile', color: '#3f454a', roughness: 0.62, metalness: 0.28, textureScale: 2.5 },
  caverna: { id: 'caverna', label: 'Chão de Caverna', category: 'special', baseMaterial: 'stone', color: '#36322f', roughness: 0.93, metalness: 0.04, textureScale: 2.2 },
  alagado: { id: 'alagado', label: 'Superfície Alagada', category: 'special', baseMaterial: 'water', color: '#244757', roughness: 0.18, metalness: 0.15, textureScale: 2.0 },
  abandonado: { id: 'abandonado', label: 'Chão Abandonado', category: 'special', baseMaterial: 'wood', color: '#42362c', roughness: 0.94, metalness: 0.02, textureScale: 2.5 },
};

export function getTerrainMaterial(id: string): TerrainMaterialDef {
  return TERRAIN_MATERIALS[id] || TERRAIN_MATERIALS.grama_verde;
}
