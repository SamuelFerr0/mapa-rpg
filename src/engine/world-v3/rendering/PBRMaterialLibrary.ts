import * as THREE from 'three';

const textureLoader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

const POLYHAVEN_IDS = new Set([
  'bark_willow',
  'beige_wall_001',
  'cobblestone_floor_04',
  'forest_floor',
  'medieval_red_brick',
  'mossy_cobblestone',
  'mud_cracked_dry_03',
  'old_wooden_floor_03',
  'plastered_wall',
  'rock_face',
  'roof_tiles_14',
  'sand_01',
  'snow_02',
  'stone_wall_1k',
  'wood_planks',
]);

const GROUND_JPG_IDS: Record<string, string> = {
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

  if (POLYHAVEN_IDS.has(materialId)) {
    const base = `/assets/polyhaven/textures/${materialId}/${materialId}`;
    const map = loadCachedTexture(`${base}_diffuse_1k.jpg`, repeatX, repeatY, true);
    const normalMap = loadCachedTexture(`${base}_nor_gl_1k.jpg`, repeatX, repeatY, false);
    const roughnessMap = loadCachedTexture(`${base}_rough_1k.jpg`, repeatX, repeatY, false);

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
