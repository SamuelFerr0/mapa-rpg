import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ChevronDown, ChevronUp, Dices, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { parseDiceType, type RollResult } from '@/lib/dice';

const MAX_VISIBLE_DICE = 16;
const MAX_VISIBLE_PERCENTILE_ROLLS = MAX_VISIBLE_DICE / 2;

const TRAY_HALF_W = 2.22;
const TRAY_HALF_D = 1.42;
const SIM_FPS = 60;
const SIM_STEPS = 96; // 1.6s total simulation

type Point3 = [number, number, number];
type D10Mode = 'standard' | 'tens' | 'units';

export const TRAY_QUICK_DICE = ['d4', 'd6', 'd8', 'd10', 'd100', 'd12', 'd20'] as const;
export type TrayQuickDie = (typeof TRAY_QUICK_DICE)[number];

type VisualDie = {
  id: string;
  type: string;
  d10Mode?: D10Mode;
  value: number;
  faceLabel: string;
  detail: string;
  color: string;
  accent: string;
  edgeColor: string;
  virtual: boolean;
};

export type DiceTray3DProps = {
  open: boolean;
  onToggleOpen: () => void;
  rolling: boolean;
  rollSeed: number;
  result: RollResult | null;
  diceType: string;
  quantity: number;
  disabled?: boolean;
  onQuickRoll: (formulaOrDie: string, poolCounts?: Record<string, number>) => void;
  onReroll?: () => void;
  onClear: () => void;
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return reduced;
}

function safeFaces(diceType: string): number {
  try {
    return parseDiceType(diceType);
  } catch {
    return 20;
  }
}

function safeQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(100, Math.max(1, Math.floor(quantity)));
}

function formatDieFaceText(text: string): string {
  if (text === '6' || text === '9') return `${text}.`;
  return text;
}

function diceColors(
  type: string,
  percentilePart?: 'tens' | 'units',
): { color: string; accent: string; edgeColor: string } {
  if (percentilePart === 'tens') return { color: '#6b1d14', accent: '#fde8c4', edgeColor: '#c98550' };
  if (percentilePart === 'units') return { color: '#1d222e', accent: '#f6c87a', edgeColor: '#7a8ba8' };
  if (type === 'fate') return { color: '#6e4517', accent: '#fff4db', edgeColor: '#cca062' };
  if (type === 'd2') return { color: '#9c6e27', accent: '#fff6df', edgeColor: '#ebd094' };
  if (type === 'd4') return { color: '#781d1d', accent: '#ffece3', edgeColor: '#d16b58' };
  if (type === 'd6') return { color: '#2b2220', accent: '#f7ead6', edgeColor: '#8c6f5a' };
  if (type === 'd8') return { color: '#1a3f42', accent: '#e3fcfd', edgeColor: '#5da9ad' };
  if (type === 'd10') return { color: '#212f4a', accent: '#eaf2ff', edgeColor: '#6f8ec4' };
  if (type === 'd12') return { color: '#213d2b', accent: '#e6fded', edgeColor: '#63ab7c' };
  if (type === 'd20') return { color: '#7d1f14', accent: '#fdf0d5', edgeColor: '#e08b55' };
  return { color: '#2b2422', accent: '#f5e7d3', edgeColor: '#8c6f5a' };
}

function percentileParts(value: number): { tens: number; units: number } {
  if (value === 100) return { tens: 0, units: 0 };
  const clamped = Math.max(0, Math.min(99, Math.floor(value)));
  return { tens: Math.floor(clamped / 10) % 10, units: clamped % 10 };
}

function buildVisualDice(
  diceType: string,
  quantity: number,
  result: RollResult | null,
): { dice: VisualDie[]; omittedRollCount: number } {
  if (!result) return { dice: [], omittedRollCount: 0 };

  if (result.expression) {
    const combined = result.expression.terms.flatMap((term, termIndex) => {
      if (!term.result) return [];
      return buildVisualDice(term.result.diceType, term.result.quantity, term.result).dice.map((die) => ({
        ...die,
        id: `${termIndex}-${die.id}`,
      }));
    });
    const visible = combined.slice(0, MAX_VISIBLE_DICE);
    return {
      dice: visible,
      omittedRollCount: Math.max(0, combined.length - visible.length),
    };
  }

  const resolvedType = result.diceType || diceType;
  const faces = safeFaces(resolvedType);
  const sourceRolls = result.rolls.length ? result.rolls : Array.from({ length: safeQuantity(quantity) }, () => 1);
  const rollLimit = faces === 100 ? MAX_VISIBLE_PERCENTILE_ROLLS : MAX_VISIBLE_DICE;
  const visibleRolls = sourceRolls.slice(0, rollLimit);
  const dice: VisualDie[] = [];

  if (faces === 100) {
    visibleRolls.forEach((rawVal, index) => {
      const parts = percentileParts(rawVal);
      const tensColors = diceColors('d10', 'tens');
      const unitsColors = diceColors('d10', 'units');
      dice.push({
        id: `d100-${index}-tens`,
        type: 'd10',
        d10Mode: 'tens',
        value: parts.tens,
        faceLabel: String(parts.tens * 10).padStart(2, '0'),
        detail: 'd100 dezenas',
        ...tensColors,
        virtual: false,
      });
      dice.push({
        id: `d100-${index}-units`,
        type: 'd10',
        d10Mode: 'units',
        value: parts.units,
        faceLabel: formatDieFaceText(String(parts.units)),
        detail: 'd100 unidades',
        ...unitsColors,
        virtual: false,
      });
    });
  } else {
    const isFate = faces === -1;
    const type = isFate ? 'fate' : `d${faces}`;
    const supportedShape = [2, 4, 6, 8, 10, 12, 20].includes(faces);
    const colors = diceColors(type);

    visibleRolls.forEach((rawVal, index) => {
      const val = rawVal ?? 1;
      const faceLabel = isFate
        ? val > 0
          ? '+'
          : val < 0
            ? '−'
            : ''
        : type === 'd10'
          ? formatDieFaceText(String(((Math.max(1, val) - 1) % 10) + 1))
          : formatDieFaceText(String(((Math.max(1, val) - 1) % Math.max(1, faces)) + 1));

      dice.push({
        id: `${type}-${index}`,
        type,
        ...(type === 'd10' ? { d10Mode: 'standard' as const } : {}),
        value: val,
        faceLabel,
        detail: isFate ? 'Fate' : supportedShape ? type : `${type} virtual`,
        ...colors,
        virtual: !isFate && !supportedShape,
      });
    });
  }

  return {
    dice,
    omittedRollCount: Math.max(0, sourceRolls.length - visibleRolls.length),
  };
}

// ============================================================================
// EXACT POLYHEDRAL GEOMETRIES & FACE FRAMES
// ============================================================================

function pushOutwardTriangle(out: number[], p0: Point3, p1: Point3, p2: Point3) {
  const ax = p1[0] - p0[0];
  const ay = p1[1] - p0[1];
  const az = p1[2] - p0[2];
  const bx = p2[0] - p0[0];
  const by = p2[1] - p0[1];
  const bz = p2[2] - p0[2];
  const nx = ay * bz - az * by;
  const ny = az * bx - ax * bz;
  const nz = ax * by - ay * bx;
  const cx = (p0[0] + p1[0] + p2[0]) / 3;
  const cy = (p0[1] + p1[1] + p2[1]) / 3;
  const cz = (p0[2] + p1[2] + p2[2]) / 3;
  if (nx * cx + ny * cy + nz * cz >= 0) {
    out.push(...p0, ...p1, ...p2);
  } else {
    out.push(...p0, ...p2, ...p1);
  }
}

const D4_RADIUS = 0.62;
const D4_INV_SQRT3 = D4_RADIUS / Math.sqrt(3);
const D4_VERTICES: Point3[] = [
  [D4_INV_SQRT3, D4_INV_SQRT3, D4_INV_SQRT3],
  [D4_INV_SQRT3, -D4_INV_SQRT3, -D4_INV_SQRT3],
  [-D4_INV_SQRT3, D4_INV_SQRT3, -D4_INV_SQRT3],
  [-D4_INV_SQRT3, -D4_INV_SQRT3, D4_INV_SQRT3],
];
const D4_FACE_INDICES: [number, number, number][] = [
  [1, 2, 3], // opposite vertex 0 ("1")
  [0, 3, 2], // opposite vertex 1 ("2")
  [0, 1, 3], // opposite vertex 2 ("3")
  [0, 2, 1], // opposite vertex 3 ("4")
];

function createD4Geometry(): THREE.BufferGeometry {
  const vertices: number[] = [];
  for (const [i0, i1, i2] of D4_FACE_INDICES) {
    pushOutwardTriangle(vertices, D4_VERTICES[i0], D4_VERTICES[i1], D4_VERTICES[i2]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const D10_R = 0.54;
const D10_H = 0.56;
const D10_COS36 = Math.cos(Math.PI / 5);
// Exact coplanarity ratio for pentagonal trapezohedron: h = H * (1 - cos(36°)) / (1 + cos(36°))
const D10_RING_H = (D10_H * (1 - D10_COS36)) / (1 + D10_COS36);

type KiteDef = {
  apex: Point3;
  left: Point3;
  bottom: Point3;
  right: Point3;
};

function getD10Kites(): KiteDef[] {
  const top: Point3 = [0, D10_H, 0];
  const bot: Point3 = [0, -D10_H, 0];
  const upper: Point3[] = [];
  const lower: Point3[] = [];

  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5;
    const b = a + Math.PI / 5;
    upper.push([Math.cos(a) * D10_R, D10_RING_H, Math.sin(a) * D10_R]);
    lower.push([Math.cos(b) * D10_R, -D10_RING_H, Math.sin(b) * D10_R]);
  }

  const kites: KiteDef[] = [];
  for (let i = 0; i < 5; i += 1) {
    const next = (i + 1) % 5;
    kites.push({ apex: top, left: upper[next], bottom: lower[i], right: upper[i] });
    kites.push({ apex: bot, left: lower[i], bottom: upper[next], right: lower[next] });
  }
  return kites;
}

function createD10Geometry(): THREE.BufferGeometry {
  const vertices: number[] = [];
  for (const kite of getD10Kites()) {
    pushOutwardTriangle(vertices, kite.apex, kite.left, kite.bottom);
    pushOutwardTriangle(vertices, kite.apex, kite.bottom, kite.right);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const dieGeometryCache = new Map<string, THREE.BufferGeometry>();
const dieEdgesCache = new Map<string, THREE.EdgesGeometry>();

function getDieGeometry(type: string, virtual = false): THREE.BufferGeometry {
  const key = `${type}|${virtual}`;
  const cached = dieGeometryCache.get(key);
  if (cached) return cached;

  let geometry: THREE.BufferGeometry;
  if (type === 'd2') geometry = new THREE.CylinderGeometry(0.48, 0.48, 0.13, 32);
  else if (type === 'd4') geometry = createD4Geometry();
  else if (type === 'd6' || type === 'fate') geometry = new THREE.BoxGeometry(0.74, 0.74, 0.74);
  else if (type === 'd8') geometry = new THREE.OctahedronGeometry(0.56);
  else if (type === 'd10') geometry = createD10Geometry();
  else if (type === 'd12') geometry = new THREE.DodecahedronGeometry(0.55);
  else if (type === 'd20') geometry = new THREE.IcosahedronGeometry(0.57);
  else geometry = new THREE.IcosahedronGeometry(0.55, virtual ? 1 : 0);

  dieGeometryCache.set(key, geometry);
  return geometry;
}

function getDieEdges(type: string, virtual = false): THREE.EdgesGeometry {
  const key = `${type}|${virtual}`;
  const cached = dieEdgesCache.get(key);
  if (cached) return cached;
  const edges = new THREE.EdgesGeometry(getDieGeometry(type, virtual), 12);
  dieEdgesCache.set(key, edges);
  return edges;
}

type FaceStamp = {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  quaternion: THREE.Quaternion;
  text: string;
  alignKey?: string;
};

function makeTextQuaternion(normal: THREE.Vector3, upHint: THREE.Vector3): { up: THREE.Vector3; quaternion: THREE.Quaternion } {
  const zAxis = normal.clone().normalize();
  const projectedUp = upHint.clone().addScaledVector(zAxis, -upHint.dot(zAxis));
  if (projectedUp.lengthSq() < 1e-6) {
    const fallback = Math.abs(zAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, -1);
    projectedUp.copy(fallback).addScaledVector(zAxis, -fallback.dot(zAxis));
  }
  const yAxis = projectedUp.normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
  const matrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  return { up: yAxis, quaternion: new THREE.Quaternion().setFromRotationMatrix(matrix) };
}

const faceStampCache = new Map<string, FaceStamp[]>();

function getFaceStamps(type: string, virtual: boolean, d10Mode: D10Mode = 'standard'): FaceStamp[] {
  const cacheKey = `${type}|${virtual}|${d10Mode}`;
  const cached = faceStampCache.get(cacheKey);
  if (cached) return cached;

  let stamps: FaceStamp[] = [];

  if (type === 'd2') {
    const topFrame = makeTextQuaternion(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
    const botFrame = makeTextQuaternion(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1));
    stamps = [
      {
        center: new THREE.Vector3(0, 0.072, 0),
        normal: new THREE.Vector3(0, 1, 0),
        up: topFrame.up,
        quaternion: topFrame.quaternion,
        text: '1',
        alignKey: '1',
      },
      {
        center: new THREE.Vector3(0, -0.072, 0),
        normal: new THREE.Vector3(0, -1, 0),
        up: botFrame.up,
        quaternion: botFrame.quaternion,
        text: '2',
        alignKey: '2',
      },
    ];
  } else if (type === 'd4') {
    // Authentic tabletop d4: 3 vertex numbers printed on each of the 4 faces.
    for (const [i0, i1, i2] of D4_FACE_INDICES) {
      const v0 = new THREE.Vector3(...D4_VERTICES[i0]);
      const v1 = new THREE.Vector3(...D4_VERTICES[i1]);
      const v2 = new THREE.Vector3(...D4_VERTICES[i2]);
      const normal = new THREE.Vector3().subVectors(v1, v0).cross(new THREE.Vector3().subVectors(v2, v0)).normalize();
      if (normal.dot(v0) < 0) normal.negate();

      const tri: [number, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
        [i0, v0, v1, v2],
        [i1, v1, v2, v0],
        [i2, v2, v0, v1],
      ];
      for (const [vertIdx, targetV, o1, o2] of tri) {
        const pos = new THREE.Vector3()
          .addScaledVector(targetV, 0.56)
          .addScaledVector(o1, 0.22)
          .addScaledVector(o2, 0.22)
          .addScaledVector(normal, 0.012);
        const faceCenter = new THREE.Vector3().add(v0).add(v1).add(v2).multiplyScalar(1 / 3);
        const upHint = new THREE.Vector3().subVectors(targetV, faceCenter);
        const frame = makeTextQuaternion(normal, upHint);
        stamps.push({
          center: pos,
          normal: normal.clone(),
          up: frame.up,
          quaternion: frame.quaternion,
          text: String(vertIdx + 1),
        });
      }
    }
  } else if (type === 'd10') {
    const kites = getD10Kites();
    const standardOrder = [1, 10, 7, 4, 3, 8, 5, 6, 9, 2];
    const tensOrder = [0, 90, 60, 30, 20, 70, 40, 50, 80, 10];
    const unitsOrder = [0, 9, 6, 3, 2, 7, 4, 5, 8, 1];

    stamps = kites.map((kite, idx) => {
      const apex = new THREE.Vector3(...kite.apex);
      const left = new THREE.Vector3(...kite.left);
      const bottom = new THREE.Vector3(...kite.bottom);
      const right = new THREE.Vector3(...kite.right);

      const normal = new THREE.Vector3()
        .subVectors(left, apex)
        .cross(new THREE.Vector3().subVectors(bottom, apex))
        .normalize();
      const center = new THREE.Vector3()
        .addScaledVector(apex, 0.22)
        .addScaledVector(left, 0.29)
        .addScaledVector(bottom, 0.2)
        .addScaledVector(right, 0.29);
      if (normal.dot(center) < 0) normal.negate();

      const upHint = new THREE.Vector3().subVectors(apex, bottom);
      const frame = makeTextQuaternion(normal, upHint);

      const rawLabel =
        d10Mode === 'tens'
          ? String(tensOrder[idx]).padStart(2, '0')
          : d10Mode === 'units'
            ? formatDieFaceText(String(unitsOrder[idx]))
            : formatDieFaceText(String(standardOrder[idx]));

      return {
        center: center.addScaledVector(normal, 0.014),
        normal,
        up: frame.up,
        quaternion: frame.quaternion,
        text: rawLabel,
        alignKey: rawLabel,
      };
    });
  } else if (type === 'd6' || type === 'fate') {
    const half = 0.382;
    const defs: Array<{ normal: Point3; up: Point3; d6: string; fate: string }> = [
      { normal: [0, 1, 0], up: [0, 0, -1], d6: '1', fate: '+' },
      { normal: [0, 0, 1], up: [0, 1, 0], d6: '2', fate: '−' },
      { normal: [1, 0, 0], up: [0, 1, 0], d6: '3', fate: '' },
      { normal: [-1, 0, 0], up: [0, 1, 0], d6: '4', fate: '' },
      { normal: [0, 0, -1], up: [0, 1, 0], d6: '5', fate: '−' },
      { normal: [0, -1, 0], up: [0, 0, 1], d6: '6.', fate: '+' },
    ];
    stamps = defs.map((def) => {
      const normal = new THREE.Vector3(...def.normal);
      const frame = makeTextQuaternion(normal, new THREE.Vector3(...def.up));
      const text = type === 'fate' ? def.fate : def.d6;
      return {
        center: normal.clone().multiplyScalar(half),
        normal,
        up: frame.up,
        quaternion: frame.quaternion,
        text,
        alignKey: text,
      };
    });
  } else {
    // d8, d12, d20 and virtual polyhedra: merge coplanar triangles by dot product (> 0.96)
    const source = getDieGeometry(type, virtual);
    const nonIndexed = source.index ? source.toNonIndexed() : source.clone();
    const pos = nonIndexed.getAttribute('position');
    const merged: Array<{ normal: THREE.Vector3; centerSum: THREE.Vector3; topVertex: THREE.Vector3; count: number }> = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();

    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      const triCenter = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      if (normal.dot(triCenter) < 0) normal.negate();

      const group = merged.find((item) => item.normal.dot(normal) > 0.96);
      if (group) {
        group.centerSum.add(triCenter);
        group.count += 1;
        if (a.y > group.topVertex.y) group.topVertex.copy(a);
      } else {
        const bestV = a.y >= b.y && a.y >= c.y ? a.clone() : b.y >= c.y ? b.clone() : c.clone();
        merged.push({ normal, centerSum: triCenter, topVertex: bestV, count: 1 });
      }
    }
    nonIndexed.dispose();

    merged.sort((p, q) => q.normal.y - p.normal.y || p.normal.x - q.normal.x || p.normal.z - q.normal.z);
    // Pair opposite faces so numbers are balanced around the die
    const faceCount = Math.max(1, safeFaces(type));
    const totalFaces = merged.length;
    const assigned = new Array<number>(totalFaces).fill(0);
    let low = 1;
    let high = Math.min(faceCount, totalFaces);
    for (let i = 0; i < totalFaces; i += 1) {
      if (assigned[i] !== 0) continue;
      assigned[i] = low;
      low = (low % faceCount) + 1;
      // find opposite face
      let oppIdx = -1;
      let minDot = 1;
      for (let j = i + 1; j < totalFaces; j += 1) {
        if (assigned[j] !== 0) continue;
        const d = merged[i].normal.dot(merged[j].normal);
        if (d < minDot) {
          minDot = d;
          oppIdx = j;
        }
      }
      if (oppIdx !== -1 && minDot < -0.85) {
        assigned[oppIdx] = high;
        high = high > 1 ? high - 1 : faceCount;
      }
    }

    stamps = merged.map((face, idx) => {
      const center = face.centerSum.clone().divideScalar(face.count);
      const upHint = new THREE.Vector3().subVectors(face.topVertex, center);
      const frame = makeTextQuaternion(face.normal, upHint);
      const text = formatDieFaceText(String(assigned[idx] || (idx % faceCount) + 1));
      return {
        center: center.addScaledVector(face.normal, 0.013),
        normal: face.normal,
        up: frame.up,
        quaternion: frame.quaternion,
        text,
        alignKey: text,
      };
    });
  }

  faceStampCache.set(cacheKey, stamps);
  return stamps;
}

// Local "up" vectors that allow a polyhedron to rest flat on the floor (-Y)
function getValidLocalUpVectors(die: VisualDie): Array<{ upDir: THREE.Vector3; textUp: THREE.Vector3; key: string }> {
  if (die.type === 'd4') {
    return D4_VERTICES.map((v, idx) => {
      const upDir = new THREE.Vector3(...v).normalize();
      const textUp = Math.abs(upDir.z) < 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
      textUp.addScaledVector(upDir, -textUp.dot(upDir)).normalize();
      return { upDir, textUp, key: String(idx + 1) };
    });
  }
  const stamps = getFaceStamps(die.type, die.virtual, die.d10Mode);
  return stamps.map((s) => ({
    upDir: s.normal.clone().normalize(),
    textUp: s.up.clone().normalize(),
    key: s.alignKey ?? s.text,
  }));
}

function restHeight(type: string): number {
  const heights: Record<string, number> = {
    d2: 0.075,
    d4: D4_RADIUS / 3 + 0.01,
    d6: 0.37,
    fate: 0.37,
    d8: 0.34,
    d10: 0.35,
    d12: 0.44,
    d20: 0.44,
  };
  return heights[type] ?? 0.42;
}

// ============================================================================
// DETERMINISTIC RIGID-BODY TRAY PHYSICS PRE-SIMULATION
// ============================================================================

type DieFrame = {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
};

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function simulateTrayThrow(dice: VisualDie[], seed: number): DieFrame[][] {
  if (!dice.length) return [];
  const rand = mulberry32(seed * 7919 + dice.length * 101 + 17);
  const dt = 1 / SIM_FPS;
  const worldUp = new THREE.Vector3(0, 1, 0);
  const readableNorth = new THREE.Vector3(0, 0, -1); // top of tray in camera view

  const states = dice.map((die, i) => {
    const r = restHeight(die.type);
    const colRadius = Math.max(0.42, r + 0.12);
    const fromLeft = (i + (seed % 2)) % 2 === 0;
    const spawnX = fromLeft ? -TRAY_HALF_W + 0.52 + rand() * 0.25 : TRAY_HALF_W - 0.52 - rand() * 0.25;
    const spawnZ = TRAY_HALF_D - 0.38 - (i % 3) * 0.28 + (rand() - 0.5) * 0.16;
    const spawnY = r + 0.95 + (i % 4) * 0.18;

    const speedX = (fromLeft ? 1 : -1) * (3.1 + rand() * 2.1);
    const speedZ = -(2.0 + rand() * 2.2);
    const speedY = -0.8 + rand() * 0.9;

    const validUps = getValidLocalUpVectors(die);

    return {
      die,
      r,
      colRadius,
      pos: new THREE.Vector3(spawnX, spawnY, spawnZ),
      vel: new THREE.Vector3(speedX, speedY, speedZ),
      quat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2),
      ),
      angVel: new THREE.Vector3(
        (rand() - 0.5) * 22,
        (rand() - 0.5) * 18,
        (rand() - 0.5) * 22,
      ),
      validUps,
      frames: [] as DieFrame[],
    };
  });

  const tempVec = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();

  for (let step = 0; step < SIM_STEPS; step += 1) {
    for (const s of states) {
      // Gravity
      s.vel.y -= 26 * dt;
      s.pos.addScaledVector(s.vel, dt);

      // Integrate angular velocity
      const omegaMag = s.angVel.length();
      if (omegaMag > 1e-4) {
        tempVec.copy(s.angVel).divideScalar(omegaMag);
        tempQuat.setFromAxisAngle(tempVec, omegaMag * dt);
        s.quat.premultiply(tempQuat).normalize();
      }

      // Tray wall collisions
      const maxX = TRAY_HALF_W - s.colRadius * 0.85;
      const maxZ = TRAY_HALF_D - s.colRadius * 0.85;
      if (s.pos.x < -maxX) {
        s.pos.x = -maxX;
        s.vel.x = Math.abs(s.vel.x) * 0.56;
        s.angVel.z -= s.vel.x * 1.4;
      } else if (s.pos.x > maxX) {
        s.pos.x = maxX;
        s.vel.x = -Math.abs(s.vel.x) * 0.56;
        s.angVel.z += Math.abs(s.vel.x) * 1.4;
      }

      if (s.pos.z < -maxZ) {
        s.pos.z = -maxZ;
        s.vel.z = Math.abs(s.vel.z) * 0.56;
        s.angVel.x += s.vel.z * 1.4;
      } else if (s.pos.z > maxZ) {
        s.pos.z = maxZ;
        s.vel.z = -Math.abs(s.vel.z) * 0.56;
        s.angVel.x -= Math.abs(s.vel.z) * 1.4;
      }

      // Tray felt floor collision & rolling friction
      if (s.pos.y <= s.r) {
        s.pos.y = s.r;
        if (s.vel.y < -0.52) {
          s.vel.y = -s.vel.y * 0.42;
          s.vel.x *= 0.8;
          s.vel.z *= 0.8;
          s.angVel.x = s.angVel.x * 0.52 + (s.vel.z / Math.max(0.2, s.r)) * 0.55;
          s.angVel.z = s.angVel.z * 0.52 - (s.vel.x / Math.max(0.2, s.r)) * 0.55;
          s.angVel.y *= 0.78;
        } else {
          s.vel.y = 0;
          s.vel.x *= 0.83;
          s.vel.z *= 0.83;
          s.angVel.multiplyScalar(0.76);

          // Natural polyhedron face-settling gravity torque onto nearest face
          let bestDot = -2;
          let bestWorldUp = worldUp;
          for (const candidate of s.validUps) {
            const wDir = candidate.upDir.clone().applyQuaternion(s.quat);
            const d = wDir.dot(worldUp);
            if (d > bestDot) {
              bestDot = d;
              bestWorldUp = wDir;
            }
          }
          const settleQuat = new THREE.Quaternion().setFromUnitVectors(bestWorldUp, worldUp);
          const settleStrength = step > SIM_STEPS - 22 ? 0.36 : 0.16;
          s.quat.premultiply(new THREE.Quaternion().slerp(settleQuat, settleStrength)).normalize();
        }
      }
    }

    // Die-to-die elastic collisions on the tray
    for (let i = 0; i < states.length; i += 1) {
      for (let j = i + 1; j < states.length; j += 1) {
        const a = states[i];
        const b = states[j];
        const diff = tempVec.subVectors(b.pos, a.pos);
        const minDist = a.colRadius + b.colRadius + 0.08;
        const distSq = diff.lengthSq();
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const normal = diff.divideScalar(dist);
          const overlap = (minDist - dist) * 0.52;
          a.pos.addScaledVector(normal, -overlap);
          b.pos.addScaledVector(normal, overlap);

          const relVel = b.vel.clone().sub(a.vel);
          const sepSpeed = relVel.dot(normal);
          if (sepSpeed < 0) {
            const impulse = -(1 + 0.55) * sepSpeed * 0.5;
            a.vel.addScaledVector(normal, -impulse);
            b.vel.addScaledVector(normal, impulse);
            a.angVel.y += (rand() - 0.5) * 4;
            b.angVel.y += (rand() - 0.5) * 4;
          }
        }
      }
    }

    for (const s of states) {
      s.frames.push({ pos: s.pos.clone(), quat: s.quat.clone() });
    }
  }

  // Exact face snap on final frame + constant body-space symmetry offset Q_fix
  // so the entire trajectory is 100% continuous AND lands on die.faceLabel upright!
  return states.map((s) => {
    const finalQuat = s.frames[s.frames.length - 1].quat.clone();

    // Snap final raw orientation cleanly flat onto whichever face landed on top
    let landed = s.validUps[0];
    let bestDot = -2;
    for (const candidate of s.validUps) {
      const d = candidate.upDir.clone().applyQuaternion(finalQuat).dot(worldUp);
      if (d > bestDot) {
        bestDot = d;
        landed = candidate;
      }
    }
    const landedWorld = landed.upDir.clone().applyQuaternion(finalQuat);
    const snapFlat = new THREE.Quaternion().setFromUnitVectors(landedWorld, worldUp);
    finalQuat.premultiply(snapFlat).normalize();

    // Smoothly blend snapFlat over last 12 frames so floor contact is seamless
    const tailLen = 14;
    for (let k = 0; k < tailLen; k += 1) {
      const idx = s.frames.length - tailLen + k;
      if (idx >= 0) {
        const alpha = (k + 1) / tailLen;
        const partial = new THREE.Quaternion().slerp(snapFlat, alpha);
        s.frames[idx].quat.premultiply(partial).normalize();
      }
    }

    // Find target face matching the rolled value
    const target =
      s.validUps.find((item) => item.key === s.die.faceLabel) ??
      s.validUps.find((item) => item.key === String(s.die.value)) ??
      s.validUps[0];

    const qAlignLocal = new THREE.Quaternion().setFromUnitVectors(target.upDir, landed.upDir);

    // Orient the rolled number upright toward the top of the tray (-Z) with slight natural angle
    const currentTextWorld = target.textUp.clone().applyQuaternion(qAlignLocal).applyQuaternion(finalQuat);
    currentTextWorld.y = 0;
    if (currentTextWorld.lengthSq() > 1e-5) {
      currentTextWorld.normalize();
      const desiredAngle = ((rand() - 0.5) * 0.34); // ±10° natural tabletop angle
      const desiredDir = readableNorth.clone().applyAxisAngle(worldUp, desiredAngle);
      const crossY = currentTextWorld.x * desiredDir.z - currentTextWorld.z * desiredDir.x;
      const dotXZ = THREE.MathUtils.clamp(currentTextWorld.dot(desiredDir), -1, 1);
      // In right-handed (X, Y, Z), rotation around +Y by theta maps (0,0,-1) -> (-sin theta, 0, -cos theta)
      const yawWorldAngle = Math.atan2(-crossY, dotXZ);
      const qYawLocal = new THREE.Quaternion().setFromAxisAngle(landed.upDir, yawWorldAngle);
      qAlignLocal.premultiply(qYawLocal).normalize();
    }

    return s.frames.map((frame) => ({
      pos: frame.pos,
      quat: frame.quat.clone().multiply(qAlignLocal).normalize(),
    }));
  });
}

// ============================================================================
// 3D TRAY & DIE MESH COMPONENTS
// ============================================================================

let cachedFeltTexture: THREE.CanvasTexture | null = null;
function getTrayFeltTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedFeltTexture) return cachedFeltTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 340);
  grad.addColorStop(0, '#231719');
  grad.addColorStop(0.7, '#160e10');
  grad.addColorStop(1, '#0d0809');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle felt weave noise
  const rand = mulberry32(42);
  for (let i = 0; i < 6500; i += 1) {
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,230,200,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Embossed inner brass/gold tabletop border
  ctx.strokeStyle = 'rgba(212, 160, 92, 0.24)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 468);
  ctx.strokeStyle = 'rgba(212, 160, 92, 0.11)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(30, 30, 452, 452);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFeltTexture = tex;
  return tex;
}

function PhysicalTrayBox() {
  const feltMap = useMemo(() => getTrayFeltTexture(), []);
  const wallH = 0.58;
  const wallT = 0.22;
  const innerW = TRAY_HALF_W * 2;
  const innerD = TRAY_HALF_D * 2;

  return (
    <group>
      {/* Tray felt bed */}
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <boxGeometry args={[innerW + wallT * 2, 0.08, innerD + wallT * 2]} />
        <meshStandardMaterial color="#1a1112" map={feltMap ?? undefined} roughness={0.94} metalness={0.04} />
      </mesh>

      {/* North & South walnut walls */}
      {[-TRAY_HALF_D - wallT / 2, TRAY_HALF_D + wallT / 2].map((z, idx) => (
        <group key={`ns-${idx}`} position={[0, wallH / 2, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[innerW + wallT * 2, wallH, wallT]} />
            <meshStandardMaterial color="#2b170f" roughness={0.68} metalness={0.12} />
          </mesh>
          <mesh position={[0, wallH / 2 + 0.012, 0]}>
            <boxGeometry args={[innerW + wallT * 1.6, 0.025, wallT * 0.55]} />
            <meshStandardMaterial color="#8f6339" roughness={0.38} metalness={0.62} />
          </mesh>
        </group>
      ))}

      {/* West & East walnut walls */}
      {[-TRAY_HALF_W - wallT / 2, TRAY_HALF_W + wallT / 2].map((x, idx) => (
        <group key={`we-${idx}`} position={[x, wallH / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[wallT, wallH, innerD]} />
            <meshStandardMaterial color="#2b170f" roughness={0.68} metalness={0.12} />
          </mesh>
          <mesh position={[0, wallH / 2 + 0.012, 0]}>
            <boxGeometry args={[wallT * 0.55, 0.025, innerD]} />
            <meshStandardMaterial color="#8f6339" roughness={0.38} metalness={0.62} />
          </mesh>
        </group>
      ))}

      {/* Forged brass/iron corner posts */}
      {[
        [-TRAY_HALF_W - wallT / 2, -TRAY_HALF_D - wallT / 2],
        [TRAY_HALF_W + wallT / 2, -TRAY_HALF_D - wallT / 2],
        [-TRAY_HALF_W - wallT / 2, TRAY_HALF_D + wallT / 2],
        [TRAY_HALF_W + wallT / 2, TRAY_HALF_D + wallT / 2],
      ].map(([cx, cz], idx) => (
        <mesh key={`post-${idx}`} position={[cx, wallH / 2 + 0.02, cz]} castShadow>
          <boxGeometry args={[wallT * 1.12, wallH + 0.05, wallT * 1.12]} />
          <meshStandardMaterial color="#6e4b2a" roughness={0.42} metalness={0.58} />
        </mesh>
      ))}
    </group>
  );
}

function FaceNumbers({
  type,
  virtual,
  d10Mode,
  accent,
}: {
  type: string;
  virtual: boolean;
  d10Mode?: D10Mode;
  accent: string;
}) {
  const stamps = useMemo(() => getFaceStamps(type, virtual, d10Mode), [type, virtual, d10Mode]);
  const fontSize =
    type === 'd2'
      ? 0.24
      : type === 'd4'
        ? 0.13
        : type === 'd6' || type === 'fate'
          ? 0.24
          : type === 'd8'
            ? 0.165
            : type === 'd10'
              ? d10Mode === 'tens'
                ? 0.135
                : 0.16
              : type === 'd12'
                ? 0.145
                : 0.12;

  return (
    <group>
      {stamps.map((stamp, idx) =>
        stamp.text ? (
          <Text
            key={`${stamp.text}-${idx}`}
            position={stamp.center}
            quaternion={stamp.quaternion}
            fontSize={fontSize}
            fontWeight={700}
            color={accent}
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.01}
            outlineColor="#0a0605"
          >
            {stamp.text}
          </Text>
        ) : null,
      )}
    </group>
  );
}

function SimulatedDieMesh({
  die,
  frames,
  rollSeed,
  reducedMotion,
}: {
  die: VisualDie;
  frames: DieFrame[];
  rollSeed: number;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const startClockRef = useRef<number | null>(null);
  const lastSeedRef = useRef<number>(-1);

  const geometry = useMemo(() => getDieGeometry(die.type, die.virtual), [die.type, die.virtual]);
  const edges = useMemo(() => getDieEdges(die.type, die.virtual), [die.type, die.virtual]);
  const rounded = die.type === 'd6' || die.type === 'fate';
  const lastFrame = frames[frames.length - 1];

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group || !frames.length) return;

    if (lastSeedRef.current !== rollSeed) {
      lastSeedRef.current = rollSeed;
      startClockRef.current = clock.elapsedTime;
    }

    if (reducedMotion || startClockRef.current === null) {
      group.position.copy(lastFrame.pos);
      group.quaternion.copy(lastFrame.quat);
      return;
    }

    const elapsed = Math.max(0, clock.elapsedTime - startClockRef.current);
    const exactFrame = elapsed * SIM_FPS;
    const idx = Math.floor(exactFrame);

    if (idx >= frames.length - 1) {
      group.position.copy(lastFrame.pos);
      group.quaternion.copy(lastFrame.quat);
      return;
    }

    const alpha = exactFrame - idx;
    const f0 = frames[idx];
    const f1 = frames[idx + 1];
    group.position.lerpVectors(f0.pos, f1.pos, alpha);
    group.quaternion.slerpQuaternions(f0.quat, f1.quat, alpha);
  });

  const material = (
    <meshPhysicalMaterial
      color={die.color}
      roughness={0.26}
      metalness={die.type === 'd2' ? 0.62 : 0.14}
      clearcoat={0.55}
      clearcoatRoughness={0.18}
      flatShading={!rounded}
    />
  );

  return (
    <group
      ref={groupRef}
      position={lastFrame ? [lastFrame.pos.x, lastFrame.pos.y, lastFrame.pos.z] : [0, 0.4, 0]}
      quaternion={lastFrame?.quat}
    >
      {rounded ? (
        <RoundedBox args={[0.74, 0.74, 0.74]} radius={0.07} smoothness={3} castShadow receiveShadow>
          {material}
        </RoundedBox>
      ) : (
        <>
          <mesh geometry={geometry} castShadow receiveShadow>
            {material}
          </mesh>
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={die.edgeColor} transparent opacity={0.45} />
          </lineSegments>
        </>
      )}
      <FaceNumbers type={die.type} virtual={die.virtual} d10Mode={die.d10Mode} accent={die.accent} />
    </group>
  );
}

function TrayScene({
  dice,
  rollSeed,
  reducedMotion,
}: {
  dice: VisualDie[];
  rollSeed: number;
  reducedMotion: boolean;
}) {
  const trajectories = useMemo(() => simulateTrayThrow(dice, rollSeed), [dice, rollSeed]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 6.7, 0.85], fov: 31 }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0.04)}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <ambientLight intensity={0.95} />
      <hemisphereLight args={['#fff0d6', '#1c0f0a', 0.85]} />
      <directionalLight
        position={[2.8, 8.5, 3.2]}
        intensity={2.35}
        color="#fff4e0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={2.6}
        shadow-camera-bottom={-2.6}
        shadow-bias={-0.0005}
      />
      <pointLight position={[-2.5, 3.5, -1.5]} intensity={1.1} color="#e58d3c" />
      <PhysicalTrayBox />
      {dice.map((die, index) => (
        <SimulatedDieMesh
          key={`${die.id}-${rollSeed}`}
          die={die}
          frames={trajectories[index] || []}
          rollSeed={rollSeed}
          reducedMotion={reducedMotion}
        />
      ))}
    </Canvas>
  );
}

// Polyhedral SVG icons matching Owlbear Rodeo's die selector
function PolyDieSvg({ type }: { type: TrayQuickDie }) {
  switch (type) {
    case 'd4':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,3 21,19 3,19" />
          <line x1="12" y1="3" x2="12" y2="19" strokeOpacity="0.45" />
        </svg>
      );
    case 'd6':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4.5" y="4.5" width="15" height="15" rx="2.2" />
          <circle cx="9" cy="9" r="1" fill="currentColor" />
          <circle cx="15" cy="15" r="1" fill="currentColor" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    case 'd8':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,2.5 21,12 12,21.5 3,12" />
          <line x1="3" y1="12" x2="21" y2="12" strokeOpacity="0.45" />
        </svg>
      );
    case 'd10':
    case 'd100':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,2.5 20.5,10.5 12,21.5 3.5,10.5" />
          <polyline points="3.5,10.5 12,13.5 20.5,10.5" strokeOpacity="0.5" />
          <line x1="12" y1="2.5" x2="12" y2="13.5" strokeOpacity="0.5" />
        </svg>
      );
    case 'd12':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,2.5 20.5,8.7 17.3,19.5 6.7,19.5 3.5,8.7" />
          <polygon points="12,7 16.2,10.2 14.6,15.5 9.4,15.5 7.8,10.2" strokeOpacity="0.45" />
        </svg>
      );
    case 'd20':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12,2.2 20.5,7.2 20.5,16.8 12,21.8 3.5,16.8 3.5,7.2" />
          <polygon points="12,6.5 17,15.2 7,15.2" strokeOpacity="0.55" />
        </svg>
      );
  }
}

export default function DiceTray3D({
  open,
  onToggleOpen,
  rolling,
  rollSeed,
  result,
  diceType,
  quantity,
  disabled = false,
  onQuickRoll,
  onReroll,
  onClear,
}: DiceTray3DProps) {
  const reducedMotion = useReducedMotion();
  const titleId = useId();
  const [stackMode, setStackMode] = useState(false);
  const [pool, setPool] = useState<Record<string, number>>({});

  const visual = useMemo(
    () => buildVisualDice(diceType, quantity, result),
    [diceType, quantity, result],
  );

  const handleDieButtonClick = (die: TrayQuickDie, shiftKey: boolean) => {
    if (disabled) return;
    if (stackMode || shiftKey) {
      const nextPool = { ...pool, [die]: Math.min(12, (pool[die] ?? 0) + 1) };
      setPool(nextPool);
      const terms = TRAY_QUICK_DICE.filter((d) => (nextPool[d] ?? 0) > 0).map((d) => `${nextPool[d]}${d}`);
      if (terms.length) onQuickRoll(terms.join('+'), nextPool);
    } else {
      const singlePool = { [die]: 1 };
      setPool(singlePool);
      onQuickRoll(`1${die}`, singlePool);
    }
  };

  const handleClear = () => {
    setPool({});
    onClear();
  };

  const shownRolls = result?.rolls.slice(0, 8) ?? [];

  if (!open) {
    return (
      <div className="glass-panel flex items-center gap-1 p-1.5 shadow-xl" aria-label="Bandeja de dados recolhida">
        <button
          type="button"
          onClick={onToggleOpen}
          className="glass-btn flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-accent-200"
          title="Abrir bandeja 3D de dados (estilo Owlbear)"
        >
          <Dices size={14} />
          <span>Bandeja</span>
          {result && !rolling && (
            <span className="ml-0.5 border border-accent-400/50 bg-accent-500/20 px-1.5 py-0.2 font-serif text-xs font-bold text-[#fff2de]">
              {result.total}
            </span>
          )}
          <ChevronUp size={13} />
        </button>
        <div className="hidden items-center gap-0.5 sm:flex">
          {TRAY_QUICK_DICE.map((die) => (
            <button
              key={die}
              type="button"
              disabled={disabled}
              onClick={(e) => handleDieButtonClick(die, e.shiftKey)}
              className="glass-btn px-1.5 py-1 text-[10px] font-semibold uppercase text-[#efe0cc] hover:border-accent-400/60 disabled:opacity-50"
              title={`Rolar 1${die} na bandeja`}
            >
              {die}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="glass-panel flex w-[min(352px,calc(100vw-6.5rem))] flex-col overflow-hidden border-[#704023] bg-[#0e0705]/95 shadow-2xl"
      role="region"
      aria-labelledby={titleId}
    >
      {/* Cabeçalho da bandeja com resultado e ações */}
      <div className="flex items-center justify-between gap-2 border-b border-[#4f2a16]/80 bg-[#160b07] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Dices size={14} className="shrink-0 text-accent-300" />
          <span id={titleId} className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[#c7ae97]">
            {rolling ? 'Rolando...' : result ? result.formula : 'Bandeja de Dados'}
          </span>
          {result && (
            <div className="flex items-center gap-1.5" aria-live="polite">
              <span
                className={`font-serif text-lg font-bold leading-none text-accent-200 ${rolling ? 'opacity-60' : ''}`}
                title={`Total: ${result.total}`}
              >
                {result.total}
              </span>
              {shownRolls.length > 0 && (
                <span className="truncate font-mono text-[10px] text-[#b09884]">
                  [{shownRolls.join(', ')}{result.rolls.length > shownRolls.length ? '…' : ''}]
                  {result.modifier ? (result.modifier > 0 ? `+${result.modifier}` : result.modifier) : ''}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setStackMode((prev) => !prev)}
            className={
              stackMode
                ? 'glass-btn-primary px-1.5 py-0.5 text-[10px]'
                : 'glass-btn px-1.5 py-0.5 text-[10px] text-[#cbb39d]'
            }
            title="Modo Somar: clique em vários dados para jogá-los juntos na bandeja (ou segure Shift)"
          >
            <Plus size={11} /> Somar
          </button>
          {result && onReroll && (
            <button
              type="button"
              onClick={onReroll}
              disabled={disabled}
              className="glass-btn p-1 text-[#d7c0aa] hover:text-white disabled:opacity-50"
              title="Jogar novamente"
              aria-label="Jogar dados novamente"
            >
              <RotateCcw size={12} />
            </button>
          )}
          {result && (
            <button
              type="button"
              onClick={handleClear}
              className="glass-btn p-1 text-[#d7c0aa] hover:text-white"
              title="Limpar bandeja"
              aria-label="Limpar bandeja de dados"
            >
              <Trash2 size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            className="glass-btn p-1 text-[#d7c0aa] hover:text-white"
            title="Minimizar bandeja"
            aria-label="Minimizar bandeja de dados"
          >
            <ChevronDown size={13} />
          </button>
        </div>
      </div>

      {/* Caixa 3D física de madeira e feltro vista de cima */}
      <div className="relative h-[208px] w-full bg-[#090504]">
        <TrayScene dice={visual.dice} rollSeed={rollSeed} reducedMotion={reducedMotion} />
        {!result && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded bg-black/55 px-3 py-1 text-[11px] text-[#bfa792]">
              Clique nos dados abaixo para jogar na bandeja
            </span>
          </div>
        )}
      </div>

      {/* Seletor poliédrico estilo Owlbear na borda da bandeja */}
      <div className="grid grid-cols-7 gap-1 border-t border-[#4f2a16]/80 bg-[#140906] p-1.5">
        {TRAY_QUICK_DICE.map((die) => {
          const count = pool[die] ?? 0;
          return (
            <button
              key={die}
              type="button"
              disabled={disabled}
              onClick={(e) => handleDieButtonClick(die, e.shiftKey)}
              className={`relative flex flex-col items-center justify-center gap-0.5 border py-1.5 transition ${
                count > 0
                  ? 'border-accent-400/75 bg-accent-500/20 text-[#fff3df]'
                  : 'border-[#4a2816] bg-[#1c0e09] text-[#d6bfa9] hover:border-accent-400/50 hover:text-white'
              } disabled:opacity-50`}
              title={stackMode ? `Adicionar ${die.toUpperCase()} à bandeja` : `Rolar 1${die} (Shift+clique para somar)`}
            >
              <PolyDieSvg type={die} />
              <span className="text-[9px] font-bold uppercase tracking-wider">{die}</span>
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center bg-accent-500 px-0.5 font-mono text-[9px] font-bold text-white">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
