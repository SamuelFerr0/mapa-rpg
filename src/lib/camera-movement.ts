export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlanarVec2 {
  x: number;
  z: number;
}

export interface CameraGroundBasis {
  forward: PlanarVec2;
  right: PlanarVec2;
  azimuth: number;
}

export interface RelativeMoveInput {
  forward: number;
  right: number;
}

export interface RelativeMoveResult {
  dx: number;
  dz: number;
  rotationY: number | null;
  magnitude: number;
}

const EPSILON = 1e-4;

function normalizePlanar(x: number, z: number): PlanarVec2 | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const len = Math.hypot(x, z);
  if (len < EPSILON) return null;
  return { x: x / len, z: z / len };
}

/**
 * Calcula a base ortonormal no plano XZ (chão do mapa) alinhada à câmera atual.
 * - forward: direção para onde a câmera aponta projetada no chão.
 * - right: forward × (0, 1, 0) = (-forward.z, forward.x), sempre alinhado à direita da tela.
 * - Protege contra câmera quase vertical (top-down) usando cameraUp e fallbackAzimuth.
 */
export function computeCameraGroundBasis(
  cameraForward: Vec3,
  cameraUp?: Vec3,
  fallbackAzimuth = 0,
): CameraGroundBasis {
  let forward = normalizePlanar(cameraForward.x, cameraForward.z);

  if (!forward && cameraUp) {
    forward = normalizePlanar(cameraUp.x, cameraUp.z);
  }

  if (!forward) {
    const safeAzimuth = Number.isFinite(fallbackAzimuth) ? fallbackAzimuth : 0;
    forward = {
      x: Math.sin(safeAzimuth),
      z: Math.cos(safeAzimuth),
    };
  }

  // Em coordenadas dextrógiras (+X direita, +Y cima, +Z frente para câmera padrão):
  // forward × (0, 1, 0) = (-forward.z, 0, forward.x)
  const rightRaw = normalizePlanar(-forward.z, forward.x) ?? { x: 1, z: 0 };
  const azimuth = Math.atan2(forward.x, forward.z);

  return {
    forward,
    right: rightRaw,
    azimuth,
  };
}

/**
 * Base padrão correspondente à câmera inicial [15.5, 17.5, 18.5] apontando para [0, 0.6, 0].
 */
export const DEFAULT_CAMERA_GROUND_BASIS: CameraGroundBasis = computeCameraGroundBasis({
  x: -15.5,
  y: -16.9,
  z: -18.5,
});

/**
 * Converte entrada direcional relativa à tela (forward/right) em deslocamento no mapa XZ,
 * normalizando diagonais para manter velocidade escalar consistente e calculando rotationY
 * coerente com a frente (+Z local) do standee em CharacterAvatar.
 */
export function computeRelativeMoveVector(
  input: RelativeMoveInput,
  basis: CameraGroundBasis,
  speed: number,
): RelativeMoveResult {
  const f = Number.isFinite(input.forward) ? input.forward : 0;
  const r = Number.isFinite(input.right) ? input.right : 0;
  if (!Number.isFinite(speed) || speed <= 0 || (Math.abs(f) < EPSILON && Math.abs(r) < EPSILON)) {
    return { dx: 0, dz: 0, rotationY: null, magnitude: 0 };
  }

  const inputLength = Math.hypot(f, r);
  const nf = f / inputLength;
  const nr = r / inputLength;

  const dx = (basis.forward.x * nf + basis.right.x * nr) * speed;
  const dz = (basis.forward.z * nf + basis.right.z * nr) * speed;
  const magnitude = Math.hypot(dx, dz);

  if (magnitude < EPSILON) {
    return { dx: 0, dz: 0, rotationY: null, magnitude: 0 };
  }

  return {
    dx,
    dz,
    rotationY: Math.atan2(dx, dz),
    magnitude,
  };
}

/**
 * Interpola ângulos em radianos sempre pelo menor arco, evitando giros completos ao cruzar ±π.
 */
export function smoothAngleLerp(current: number, target: number, alpha: number): number {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safeTarget = Number.isFinite(target) ? target : safeCurrent;
  const t = Math.min(1, Math.max(0, Number.isFinite(alpha) ? alpha : 1));
  const twoPi = Math.PI * 2;
  const diff = ((((safeTarget - safeCurrent + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  const next = safeCurrent + diff * t;
  return Math.atan2(Math.sin(next), Math.cos(next));
}
