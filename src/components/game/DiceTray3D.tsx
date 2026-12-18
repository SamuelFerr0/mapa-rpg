import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Billboard, RoundedBox, Text } from '@react-three/drei';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { X } from 'lucide-react';
import { parseDiceType, type RollResult } from '@/lib/dice';

const MAX_VISIBLE_DICE = 24;
const MAX_VISIBLE_PERCENTILE_ROLLS = MAX_VISIBLE_DICE / 2;

type Point3 = [number, number, number];

type VisualDie = {
  id: string;
  type: string;
  value?: number;
  label: string;
  detail: string;
  color: string;
  accent: string;
  virtual: boolean;
};

type DiceTray3DProps = {
  rolling: boolean;
  result: RollResult | null;
  diceType: string;
  quantity: number;
  onClose: () => void;
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ));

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
  return Math.min(1000, Math.max(1, Math.floor(quantity)));
}

function diceColors(type: string, percentilePart?: 'tens' | 'units'): { color: string; accent: string } {
  if (percentilePart === 'tens') return { color: '#7a2514', accent: '#fde6bd' };
  if (percentilePart === 'units') return { color: '#262329', accent: '#f5c276' };
  if (type === 'fate') return { color: '#915b19', accent: '#fff4db' };
  if (type === 'd2') return { color: '#a8762d', accent: '#fff4db' };
  if (type === 'd4') return { color: '#8f1f1f', accent: '#ffe8e0' };
  if (type === 'd8') return { color: '#1f4547', accent: '#e0fbfc' };
  if (type === 'd10') return { color: '#283652', accent: '#e6f0ff' };
  if (type === 'd12') return { color: '#274531', accent: '#e3fceb' };
  if (type === 'd20') return { color: '#8c2916', accent: '#fdebd0' };
  return { color: '#2b2422', accent: '#f5e7d3' };
}

function percentileParts(value: number): { tens: number; units: number } {
  if (value === 100) return { tens: 0, units: 0 };
  return { tens: Math.floor(value / 10) % 10, units: value % 10 };
}

function buildVisualDice(
  diceType: string,
  quantity: number,
  rolling: boolean,
  result: RollResult | null,
): { dice: VisualDie[]; sourceRollCount: number; visibleRollCount: number; omittedRollCount: number } {
  const showResult = !rolling && result !== null;
  if (showResult && result.expression) {
    const combined = result.expression.terms.flatMap((term, termIndex) => {
      if (!term.result) return [];
      return buildVisualDice(term.result.diceType, term.result.quantity, false, term.result).dice
        .map((die) => ({ ...die, id: `${termIndex}-${die.id}` }));
    });
    const visible = combined.slice(0, MAX_VISIBLE_DICE);
    return {
      dice: visible,
      sourceRollCount: result.rolls.length,
      visibleRollCount: Math.min(result.rolls.length, MAX_VISIBLE_DICE),
      omittedRollCount: Math.max(0, combined.length - visible.length),
    };
  }
  const resolvedType = showResult ? result.diceType : diceType;
  const faces = safeFaces(resolvedType);
  const sourceRollCount = showResult ? result.rolls.length : safeQuantity(quantity);
  const rollLimit = faces === 100 ? MAX_VISIBLE_PERCENTILE_ROLLS : MAX_VISIBLE_DICE;
  const visibleRollCount = Math.min(sourceRollCount, rollLimit);
  const values = Array.from({ length: visibleRollCount }, (_, index) => (
    showResult ? result.rolls[index] : undefined
  ));
  const dice: VisualDie[] = [];

  if (faces === 100) {
    values.forEach((value, index) => {
      const parts = value === undefined ? undefined : percentileParts(value);
      (['tens', 'units'] as const).forEach((part) => {
        const partValue = parts?.[part];
        const colors = diceColors('d10', part);
        dice.push({
          id: `${index}-${part}`,
          type: 'd10',
          value: partValue,
          label: partValue === undefined
            ? ''
            : part === 'tens' ? String(partValue * 10).padStart(2, '0') : String(partValue),
          detail: `D${index + 1} ${part === 'tens' ? 'dezenas' : 'unidades'}`,
          ...colors,
          virtual: false,
        });
      });
    });
  } else {
    const isFate = faces === -1;
    const type = isFate ? 'fate' : `d${faces}`;
    const supportedShape = [2, 4, 6, 8, 10, 12, 20].includes(faces);
    const colors = diceColors(type);

    values.forEach((value, index) => {
      dice.push({
        id: `${type}-${index}`,
        type,
        value,
        label: value === undefined
          ? ''
          : isFate ? (value > 0 ? '+1' : value < 0 ? '−1' : '0') : String(value),
        detail: isFate ? 'Fate/Fudge' : type === 'd2' ? 'moeda d2' : supportedShape ? type : `${type} · virtual`,
        ...colors,
        virtual: !isFate && !supportedShape,
      });
    });
  }

  return {
    dice,
    sourceRollCount,
    visibleRollCount,
    omittedRollCount: Math.max(0, sourceRollCount - visibleRollCount),
  };
}

function createD10Geometry(): THREE.BufferGeometry {
  const vertices: number[] = [];
  const top: Point3 = [0, 0.62, 0];
  const bottom: Point3 = [0, -0.62, 0];
  const upper: Point3[] = [];
  const lower: Point3[] = [];

  for (let index = 0; index < 5; index += 1) {
    const angle = index * Math.PI * 2 / 5;
    const offsetAngle = angle + Math.PI / 5;
    upper.push([Math.cos(angle) * 0.5, 0.09, Math.sin(angle) * 0.5]);
    lower.push([Math.cos(offsetAngle) * 0.5, -0.09, Math.sin(offsetAngle) * 0.5]);
  }

  const addKite = (points: [Point3, Point3, Point3, Point3]) => {
    [points[0], points[1], points[2], points[0], points[2], points[3]].forEach((point) => {
      vertices.push(...point);
    });
  };

  for (let index = 0; index < 5; index += 1) {
    const next = (index + 1) % 5;
    addKite([top, upper[index], lower[index], upper[next]]);
    addKite([bottom, lower[next], upper[next], lower[index]]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const dieGeometryCache = new Map<string, THREE.BufferGeometry>();

function getDieGeometry(type: string, virtual = false) {
  const key = `${type}|${virtual}`;
  const cached = dieGeometryCache.get(key);
  if (cached) return cached;
  let geometry: THREE.BufferGeometry;
  if (type === 'd2') geometry = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 32);
  else if (type === 'd4') geometry = new THREE.TetrahedronGeometry(0.57);
  else if (type === 'd6' || type === 'fate') geometry = new THREE.BoxGeometry(0.78, 0.78, 0.78);
  else if (type === 'd8') geometry = new THREE.OctahedronGeometry(0.55);
  else if (type === 'd10') geometry = createD10Geometry();
  else if (type === 'd12') geometry = new THREE.DodecahedronGeometry(0.54);
  else if (type === 'd20') geometry = new THREE.IcosahedronGeometry(0.55);
  else geometry = new THREE.IcosahedronGeometry(0.54, virtual ? 1 : 0);
  dieGeometryCache.set(key, geometry);
  return geometry;
}

function DieGeometry({ type, virtual }: { type: string; virtual: boolean }) {
  const geometry = useMemo(() => getDieGeometry(type, virtual), [type, virtual]);
  return <primitive attach="geometry" object={geometry} />;
}

type FaceLabel = { center: THREE.Vector3; normal: THREE.Vector3; value: string };

function faceLabels(type: string, virtual: boolean): FaceLabel[] {
  if (type === 'd2') return [];
  const source = getDieGeometry(type, virtual);
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const positions = geometry.getAttribute('position');
  const groups = new Map<string, { center: THREE.Vector3; normal: THREE.Vector3; triangles: number }>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let index = 0; index < positions.count; index += 3) {
    a.fromBufferAttribute(positions, index);
    b.fromBufferAttribute(positions, index + 1);
    c.fromBufferAttribute(positions, index + 2);
    const normal = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize();
    const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const key = `${normal.x.toFixed(2)}|${normal.y.toFixed(2)}|${normal.z.toFixed(2)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.center.add(center);
      existing.triangles += 1;
    } else {
      groups.set(key, { center, normal: normal.clone(), triangles: 1 });
    }
  }
  geometry.dispose();
  const faces = [...groups.values()].sort((first, second) => first.normal.y - second.normal.y || first.normal.x - second.normal.x || first.normal.z - second.normal.z);
  const faceCount = Math.max(1, safeFaces(type));
  return faces.map((face, index) => ({
    center: face.center.clone().divideScalar(face.triangles).addScaledVector(face.normal, 0.012),
    normal: face.normal,
    value: type === 'fate' ? (index % 3 === 0 ? '+' : index % 3 === 1 ? '−' : '') : String((index % faceCount) + 1),
  }));
}

function FaceNumbers({ type, virtual, accent }: { type: string; virtual: boolean; accent: string }) {
  const labels = useMemo(() => faceLabels(type, virtual), [type, virtual]);
  if (type === 'd2') {
    return (
      <>
        <Text position={[0, 0.076, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.22} color={accent} anchorX="center" anchorY="middle" outlineWidth={0.008} outlineColor="#111318">1</Text>
        <Text position={[0, -0.076, 0]} rotation={[Math.PI / 2, 0, 0]} fontSize={0.22} color={accent} anchorX="center" anchorY="middle" outlineWidth={0.008} outlineColor="#111318">2</Text>
      </>
    );
  }
  return (
    <group>
      {labels.map((label, index) => {
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), label.normal);
        return (
          <Text
            key={`${label.value}-${index}`}
            position={label.center}
            quaternion={rotation}
            fontSize={type === 'd20' ? 0.105 : 0.13}
            color={accent}
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.006}
            outlineColor="#111318"
          >
            {label.value}
          </Text>
        );
      })}
    </group>
  );
}

function restHeight(type: string, scale: number): number {
  const heights: Record<string, number> = {
    d2: 0.13,
    d4: 0.51,
    d6: 0.45,
    fate: 0.45,
    d8: 0.6,
    d10: 0.68,
    d12: 0.6,
    d20: 0.61,
  };
  return (heights[type] ?? 0.6) * scale;
}

const UP_TOWARD_CAM = new THREE.Vector3(0, 0.92, 0.39).normalize();

function targetRotationForDie(die: VisualDie, index: number): Point3 {
  const val = die.value ?? 1;
  let localNormal: THREE.Vector3 | null = null;
  if (die.type === 'd2') {
    localNormal = new THREE.Vector3(0, val === 2 ? -1 : 1, 0);
  } else {
    const faceCount = Math.max(1, safeFaces(die.type));
    const targetLabel =
      die.type === 'fate'
        ? val > 0
          ? '+'
          : val < 0
            ? '−'
            : ''
        : String(((Math.max(1, val) - 1) % faceCount) + 1);
    const faces = faceLabels(die.type, die.virtual);
    const match = faces.find((face) => face.value === targetLabel) ?? faces[0];
    if (match) localNormal = match.normal.clone().normalize();
  }

  if (!localNormal) return [0, 0, 0];
  const align = new THREE.Quaternion().setFromUnitVectors(localNormal, UP_TOWARD_CAM);
  const yaw = new THREE.Quaternion().setFromAxisAngle(UP_TOWARD_CAM, ((index * 1.17) % 0.5) - 0.25);
  align.premultiply(yaw);
  const euler = new THREE.Euler().setFromQuaternion(align);
  return [euler.x, euler.y, euler.z];
}

function AnimatedDie({
  die,
  index,
  x,
  z,
  scale,
  rolling,
  reducedMotion,
  showValue,
}: {
  die: VisualDie;
  index: number;
  x: number;
  z: number;
  scale: number;
  rolling: boolean;
  reducedMotion: boolean;
  showValue: boolean;
}) {
  const outer = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const rollingSince = useRef<number | null>(null);
  const phase = index * 2.399963;
  const baseHeight = restHeight(die.type, scale);
  const targetRotation = useMemo(
    () => targetRotationForDie(die, index),
    [die.type, die.value, die.virtual, index],
  );

  useFrame(({ clock }, delta) => {
    const group = outer.current;
    const dieBody = body.current;
    if (!group || !dieBody) return;

    if (reducedMotion) {
      group.position.set(x, baseHeight, z);
      dieBody.rotation.set(...targetRotation);
      return;
    }

    if (rolling) {
      if (rollingSince.current === null) rollingSince.current = clock.elapsedTime;
      const elapsed = Math.max(0, clock.elapsedTime - rollingSince.current - index * 0.035);
      const progress = Math.min(1, elapsed / 1.2);
      const travel = 1 - Math.pow(1 - progress, 3);
      const startX = index % 2 === 0 ? -3.9 : 3.9;
      const startZ = -2.35 + (index % 4) * 0.42;
      const wallDeflection = Math.sin(progress * Math.PI * 2.4) * 0.65 * (1 - progress);
      const nextX = THREE.MathUtils.clamp(startX + (x - startX) * travel + wallDeflection, -4.05, 4.05);
      const nextZ = THREE.MathUtils.clamp(startZ + (z - startZ) * travel, -2.35, 2.35);
      const bounce = Math.abs(Math.sin(progress * Math.PI * 3.4)) * (1 - progress) * (1.25 + (index % 3) * 0.12);
      const spin = 1 - progress * 0.68;

      group.position.set(nextX, baseHeight + bounce, nextZ);
      dieBody.rotation.set(
        phase + elapsed * (7.4 + index % 4) * spin,
        phase * 0.7 + elapsed * (9.2 + index % 3) * spin,
        elapsed * (5.2 + index % 5) * spin,
      );
    } else {
      rollingSince.current = null;
      group.position.x = THREE.MathUtils.damp(group.position.x, x, 13, delta);
      group.position.y = THREE.MathUtils.damp(group.position.y, baseHeight, 15, delta);
      group.position.z = THREE.MathUtils.damp(group.position.z, z, 13, delta);
      dieBody.rotation.x = THREE.MathUtils.damp(dieBody.rotation.x, targetRotation[0], 12, delta);
      dieBody.rotation.y = THREE.MathUtils.damp(dieBody.rotation.y, targetRotation[1], 12, delta);
      dieBody.rotation.z = THREE.MathUtils.damp(dieBody.rotation.z, targetRotation[2], 12, delta);
    }
  });

  const rounded = die.type === 'd6' || die.type === 'fate';
  const material = (
    <meshPhysicalMaterial
      color={die.color}
      roughness={die.virtual ? 0.36 : 0.22}
      metalness={die.type === 'd2' ? 0.55 : 0.16}
      clearcoat={0.42}
      clearcoatRoughness={0.2}
      emissive={die.color}
      emissiveIntensity={die.virtual ? 0.2 : 0.025}
      flatShading={!rounded}
      side={THREE.DoubleSide}
    />
  );

  return (
    <group ref={outer} position={[x, baseHeight, z]}>
      <group ref={body} scale={scale} rotation={targetRotation}>
        {rounded ? (
          <RoundedBox args={[0.78, 0.78, 0.78]} radius={0.075} smoothness={2} castShadow receiveShadow>
            {material}
          </RoundedBox>
        ) : (
          <mesh castShadow receiveShadow>
            <DieGeometry type={die.type} virtual={die.virtual} />
            {material}
          </mesh>
        )}
        {die.virtual && (
          <mesh scale={1.018}>
            <icosahedronGeometry args={[0.54, 1]} />
            <meshBasicMaterial color={die.accent} wireframe transparent opacity={0.34} />
          </mesh>
        )}
        {index < 12 && <FaceNumbers type={die.type} virtual={die.virtual} accent={die.accent} />}
      </group>

      {showValue && (
        <Billboard position={[0, die.type === 'd2' ? 0.72 : 0.9, 0]} follow>
          <Text
            fontSize={0.28}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.018}
            outlineColor="#090b10"
          >
            {die.label}
          </Text>
          <Text
            position={[0, -0.2, 0]}
            fontSize={0.095}
            color={die.accent}
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.008}
            outlineColor="#090b10"
          >
            {die.detail}
          </Text>
        </Billboard>
      )}
    </group>
  );
}

function ShadowFloor() {
  return (
    <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[28, 28]} />
      <shadowMaterial transparent opacity={0.44} />
    </mesh>
  );
}

function CameraMotion({ rolling, reducedMotion }: { rolling: boolean; reducedMotion: boolean }) {
  const { camera } = useThree();
  useFrame(({ clock }) => {
    if (!rolling || reducedMotion) return;
    const time = clock.elapsedTime;
    camera.position.x = Math.sin(time * 2.1) * 0.05;
    camera.position.y = 8.4 + Math.sin(time * 1.7) * 0.03;
    camera.lookAt(0, 0.1, 0);
  });
  return null;
}

function DiceTable({
  dice,
  rolling,
  reducedMotion,
  showValues,
}: {
  dice: VisualDie[];
  rolling: boolean;
  reducedMotion: boolean;
  showValues: boolean;
}) {
  const layout = useMemo(() => {
    const count = dice.length;
    const columns = count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : count <= 16 ? 4 : 6;
    const rows = Math.ceil(count / columns);
    return dice.map((_, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const itemsInRow = Math.min(columns, count - row * columns);
      return {
        x: (column - (itemsInRow - 1) / 2) * 1.35,
        z: (row - (rows - 1) / 2) * 1.15,
      };
    });
  }, [dice]);
  const scale = dice.length > 16 ? 0.85 : dice.length > 9 ? 0.96 : 1.08;

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      frameloop={reducedMotion ? 'demand' : 'always'}
      camera={{ position: [0, 8.4, 7.2], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={0.85} />
      <hemisphereLight args={['#fdebd0', '#1f100b', 0.75]} />
      <directionalLight
        position={[4, 9, 5]}
        intensity={2.4}
        color="#fff3dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <pointLight position={[-4, 4, 2]} intensity={1.2} color="#e88b3a" />
      <CameraMotion rolling={rolling} reducedMotion={reducedMotion} />
      <ShadowFloor />
      {dice.map((die, index) => (
        <AnimatedDie
          key={die.id}
          die={die}
          index={index}
          x={layout[index].x}
          z={layout[index].z}
          scale={scale}
          rolling={rolling}
          reducedMotion={reducedMotion}
          showValue={showValues && die.value !== undefined}
        />
      ))}
    </Canvas>
  );
}

export default function DiceTray3D({ rolling, result, diceType, quantity, onClose }: DiceTray3DProps) {
  const reducedMotion = useReducedMotion();
  const titleId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const visual = useMemo(
    () => buildVisualDice(diceType, quantity, rolling, result),
    [diceType, quantity, rolling, result],
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      previousFocus?.focus();
    };
  }, []);

  const shownRolls = result?.rolls.slice(0, MAX_VISIBLE_DICE) ?? [];
  const hiddenSummaryRolls = result ? Math.max(0, result.rolls.length - shownRolls.length) : 0;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-end pb-6"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      {/* Dados 3D flutuando diretamente sobre o mapa (estilo Owlbear) */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <DiceTable dice={visual.dice} rolling={rolling} reducedMotion={reducedMotion} showValues={!rolling && result !== null} />
      </div>

      {/* Cartão compacto de resultado na base */}
      <div
        className="glass-panel pointer-events-auto relative z-10 mx-4 flex min-w-[280px] max-w-md items-center justify-between gap-4 px-5 py-3 shadow-2xl"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b09884]">
            {rolling ? 'Rolando dados...' : result?.formula ?? 'Rolagem'}
          </h2>
          {rolling ? (
            <p className={`mt-0.5 text-sm font-medium text-accent-200 ${reducedMotion ? '' : 'animate-pulse'}`}>
              {safeQuantity(quantity)} {safeFaces(diceType) === -1 ? 'Fate' : diceType} na mesa...
            </p>
          ) : result ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-serif text-3xl font-bold text-accent-200" aria-label={`Total ${result.total}`}>{result.total}</span>
              <div className="flex flex-wrap gap-1" aria-label={`Dados: ${result.rolls.join(', ')}`}>
                {shownRolls.map((roll, index) => (
                  <span key={`${index}-${roll}`} className="border border-[#6e3d21]/80 bg-[#1a0d08] px-1.5 py-0.5 font-mono text-[11px] text-[#f5e7d3]">
                    {roll}
                  </span>
                ))}
                {hiddenSummaryRolls > 0 && <span className="text-[11px] text-[#a3856d]">+{hiddenSummaryRolls}</span>}
              </div>
              {result.modifier !== 0 && (
                <span className="text-[11px] text-[#b09884]">({result.modifier > 0 ? `+${result.modifier}` : result.modifier})</span>
              )}
            </div>
          ) : null}
        </div>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="glass-btn shrink-0 p-1.5"
          aria-label="Fechar mesa de dados"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
