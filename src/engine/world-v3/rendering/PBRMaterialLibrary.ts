import * as THREE from 'three';

const textureLoader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Arquivos REAIS de cada material (os nomes variam: `_diffuse_` x `_diff_`, `stone_wall_1k` -> `stone_wall_*`).
 * Um teste confere que todos existem em disco; antes, nomes errados davam 404 e material branco.
 */
export const POLYHAVEN_TEXTURE_FILES: Record<string, { diffuse: string; normal: string; rough: string }> = {
  bark_willow: { diffuse: 'bark_willow_diffuse_1k.jpg', normal: 'bark_willow_nor_gl_1k.jpg', rough: 'bark_willow_rough_1k.jpg' },
  beige_wall_001: { diffuse: 'beige_wall_001_diff_1k.jpg', normal: 'beige_wall_001_nor_gl_1k.jpg', rough: 'beige_wall_001_rough_1k.jpg' },
  cobblestone_floor_04: { diffuse: 'cobblestone_floor_04_diffuse_1k.jpg', normal: 'cobblestone_floor_04_nor_gl_1k.jpg', rough: 'cobblestone_floor_04_rough_1k.jpg' },
  forest_floor: { diffuse: 'forest_floor_diffuse_1k.jpg', normal: 'forest_floor_nor_gl_1k.jpg', rough: 'forest_floor_rough_1k.jpg' },
  medieval_red_brick: { diffuse: 'medieval_red_brick_diffuse_1k.jpg', normal: 'medieval_red_brick_nor_gl_1k.jpg', rough: 'medieval_red_brick_rough_1k.jpg' },
  mossy_cobblestone: { diffuse: 'mossy_cobblestone_diffuse_1k.jpg', normal: 'mossy_cobblestone_nor_gl_1k.jpg', rough: 'mossy_cobblestone_rough_1k.jpg' },
  mud_cracked_dry_03: { diffuse: 'mud_cracked_dry_03_diffuse_1k.jpg', normal: 'mud_cracked_dry_03_nor_gl_1k.jpg', rough: 'mud_cracked_dry_03_rough_1k.jpg' },
  old_wooden_floor_03: { diffuse: 'old_wooden_floor_03_diff_1k.jpg', normal: 'old_wooden_floor_03_nor_gl_1k.jpg', rough: 'old_wooden_floor_03_rough_1k.jpg' },
  plastered_wall: { diffuse: 'plastered_wall_diffuse_1k.jpg', normal: 'plastered_wall_nor_gl_1k.jpg', rough: 'plastered_wall_rough_1k.jpg' },
  rock_face: { diffuse: 'rock_face_diffuse_1k.jpg', normal: 'rock_face_nor_gl_1k.jpg', rough: 'rock_face_rough_1k.jpg' },
  roof_tiles_14: { diffuse: 'roof_tiles_14_diffuse_1k.jpg', normal: 'roof_tiles_14_nor_gl_1k.jpg', rough: 'roof_tiles_14_rough_1k.jpg' },
  sand_01: { diffuse: 'sand_01_diffuse_1k.jpg', normal: 'sand_01_nor_gl_1k.jpg', rough: 'sand_01_rough_1k.jpg' },
  snow_02: { diffuse: 'snow_02_diffuse_1k.jpg', normal: 'snow_02_nor_gl_1k.jpg', rough: 'snow_02_rough_1k.jpg' },
  stone_wall_1k: { diffuse: 'stone_wall_diff_1k.jpg', normal: 'stone_wall_nor_gl_1k.jpg', rough: 'stone_wall_rough_1k.jpg' },
  wood_planks: { diffuse: 'wood_planks_diffuse_1k.jpg', normal: 'wood_planks_nor_gl_1k.jpg', rough: 'wood_planks_rough_1k.jpg' },
};

export const GROUND_JPG_IDS: Record<string, string> = {
  modern_asphalt: '/assets/grounds/modern_asphalt.jpg',
  modern_lab_floor: '/assets/grounds/modern_lab_floor.jpg',
  vigilia_stone: '/assets/grounds/vigilia_stone.jpg',
  vigilia_earth: '/assets/grounds/vigilia_earth.jpg',
};

function loadCachedTexture(
  url: string,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.Texture {
  const key = `${url}:${repeatX}:${repeatY}:${isColor ? 'srgb' : 'lin'}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const tex = textureLoader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export interface PBRMaterialOptions {
  repeatX?: number;
  repeatY?: number;
  color?: string;
  roughness?: number;
  metalness?: number;
  vertexColors?: boolean;
  bumpScale?: number;
}

export function getPBRMaterial(
  materialId: string,
  options: PBRMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const repeatX = options.repeatX ?? 4;
  const repeatY = options.repeatY ?? 4;
  const color = options.color ?? '#ffffff';
  const roughness = options.roughness ?? 0.88;
  const metalness = options.metalness ?? 0.04;
  const vertexColors = options.vertexColors ?? false;

  const cacheKey = `${materialId}:${repeatX}:${repeatY}:${color}:${roughness}:${metalness}:${vertexColors}`;
  const cached = materialCache.get(cacheKey);
  if (cached) return cached;

  let mat: THREE.MeshStandardMaterial;

  const files = POLYHAVEN_TEXTURE_FILES[materialId];
  if (files) {
    const base = `/assets/polyhaven/textures/${materialId}`;
    const map = loadCachedTexture(`${base}/${files.diffuse}`, repeatX, repeatY, true);
    const normalMap = loadCachedTexture(`${base}/${files.normal}`, repeatX, repeatY, false);
    const roughnessMap = loadCachedTexture(`${base}/${files.rough}`, repeatX, repeatY, false);

    mat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap,
      roughness,
      metalness,
      color,
      vertexColors,
    });
  } else if (GROUND_JPG_IDS[materialId]) {
    const map = loadCachedTexture(GROUND_JPG_IDS[materialId], repeatX, repeatY, true);
    mat = new THREE.MeshStandardMaterial({
      map,
      roughness,
      metalness,
      color,
      vertexColors,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      vertexColors,
    });
  }

  materialCache.set(cacheKey, mat);
  return mat;
}
