import * as THREE from 'three';

export interface RibbonPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Builds a flat, UV-mapped ribbon geometry along a 3D spline.
 * Replaces squashed TubeGeometry so roads, bridges, and rivers lie cleanly
 * on the terrain with proper PBR texture tiling.
 */
export function buildRibbonGeometry(
  points: RibbonPoint[],
  width: number,
  segments = 48,
  yOffset = 0.06,
  uvTileLength = 4,
): THREE.BufferGeometry {
  if (points.length < 2) {
    return new THREE.BufferGeometry();
  }

  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p.x, p.y + yOffset, p.z)),
  );
  const totalLength = Math.max(1, curve.getLength());
  const halfW = width * 0.5;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    // Perpendicular in XZ plane
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const left = pt.clone().addScaledVector(side, -halfW);
    const right = pt.clone().addScaledVector(side, halfW);

    positions.push(left.x, left.y, left.z);
    positions.push(right.x, right.y, right.z);

    normals.push(0, 1, 0, 0, 1, 0);

    const v = (t * totalLength) / uvTileLength;
    uvs.push(0, v, 1, v);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
