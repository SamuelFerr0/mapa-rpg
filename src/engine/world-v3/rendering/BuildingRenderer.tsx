import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import { getStyleProfile } from '../architecture/ArchitecturalStyles';
import {
  ENTRANCE_RAMP_LENGTH,
  EXTERIOR_WALL,
  FLOOR_SLAB_THICKNESS,
  INTERIOR_WALL,
  getBuildingGeometry,
  type BoxPiece,
  type FloorGeometry,
} from '../architecture/BuildingGeometry';
import type { BuildingDefinition, FurniturePlacement } from '../schemas/BuildingDefinition.schema';
import { getPBRMaterial } from './PBRMaterialLibrary';
import { isProcProp, ProceduralPropMesh } from './ProceduralProps';

const GltfAsset: React.FC<{ placement: FurniturePlacement }> = ({ placement }) => {
  if (isProcProp(placement.assetId)) {
    return (
      <ProceduralPropMesh
        kind={placement.assetId}
        position={[placement.position.x, placement.position.y, placement.position.z]}
        rotationY={placement.rotationY}
        scale={placement.scale}
      />
    );
  }
  const meta = ASSET_REGISTRY[placement.assetId];
  if (!meta) return null;
  const { scene } = useGLTF(meta.file);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return (
    <primitive
      object={cloned}
      position={[placement.position.x, placement.position.y, placement.position.z]}
      rotation={[0, placement.rotationY, 0]}
      scale={placement.scale * meta.scale}
      castShadow
      receiveShadow
    />
  );
};

/** 1 unidade de textura = 2 m (as texturas não esticam em caixas de tamanhos diferentes). */
const TILE_METERS = 2;
const boxCache = new Map<string, THREE.BoxGeometry>();

function metricBox(sx: number, sy: number, sz: number): THREE.BoxGeometry {
  const key = `${sx.toFixed(2)}|${sy.toFixed(2)}|${sz.toFixed(2)}`;
  const hit = boxCache.get(key);
  if (hit) return hit;
  const g = new THREE.BoxGeometry(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sz));
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // ordem das faces do BoxGeometry: +x, -x, +y, -y, +z, -z (4 vértices cada)
  const dims: Array<[number, number]> = [
    [sz, sy],
    [sz, sy],
    [sx, sz],
    [sx, sz],
    [sx, sy],
    [sx, sy],
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / TILE_METERS, (uv.getY(i) * dims[f][1]) / TILE_METERS);
    }
  }
  uv.needsUpdate = true;
  boxCache.set(key, g);
  return g;
}

interface BoxSpec {
  sx: number;
  sy: number;
  sz: number;
  cx: number;
  cy: number;
  cz: number;
}

function mergeBoxes(boxes: BoxSpec[]): THREE.BufferGeometry | null {
  if (boxes.length === 0) return null;
  const geos = boxes.map((b) => {
    const g = metricBox(b.sx, b.sy, b.sz).clone();
    g.translate(b.cx, b.cy, b.cz);
    return g;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

function pieceBox(p: BoxPiece, datum: number): BoxSpec {
  return { sx: p.sx, sy: p.y1 - p.y0, sz: p.sz, cx: p.cx, cy: datum + (p.y0 + p.y1) / 2, cz: p.cz };
}

/** interseção segmento x caixa (método das lajes), tudo no espaço local do prédio */
function segmentHitsBox(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  min: { x: number; y: number; z: number },
  max: { x: number; y: number; z: number },
): boolean {
  let t0 = 0;
  let t1 = 1;
  const axes: Array<'x' | 'y' | 'z'> = ['x', 'y', 'z'];
  for (const ax of axes) {
    const d = b[ax] - a[ax];
    if (Math.abs(d) < 1e-9) {
      if (a[ax] < min[ax] || a[ax] > max[ax]) return false;
    } else {
      let ta = (min[ax] - a[ax]) / d;
      let tb = (max[ax] - a[ax]) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return true;
}

export interface ActiveBuilding {
  floor: number;
}

interface BuildingRendererProps {
  building: BuildingDefinition;
  isNightOrDusk?: boolean;
  isSnowy?: boolean;
  /** jogador dentro deste prédio: some o telhado e o que está acima; paredes entre a câmera e o jogador ficam transparentes */
  active?: ActiveBuilding | null;
  playerRef?: React.MutableRefObject<{ x: number; y: number; z: number }>;
  onFloorClick?: (e: ThreeEvent<MouseEvent>) => void;
}

interface FadeEntry {
  piece: BoxPiece;
  datum: number;
  mesh: THREE.Mesh | null;
  solid: THREE.Material;
  faded: THREE.Material;
  hit: boolean;
}

export const BuildingRenderer: React.FC<BuildingRendererProps> = ({
  building,
  isNightOrDusk = false,
  isSnowy = false,
  active = null,
  playerRef,
  onFloorClick,
}) => {
  const geom = useMemo(() => getBuildingGeometry(building), [building]);
  const style = getStyleProfile(building.style);
  const { camera } = useThree();

  const W = geom.width;
  const D = geom.depth;
  const hw = W / 2;
  const hd = D / 2;
  const fh = building.foundationHeight;

  // ---------- materiais ----------
  const wallMat = useMemo(
    () => getPBRMaterial(building.wallMaterial, { repeatX: 1, repeatY: 1, color: building.wallTint ?? style.wallColor, roughness: 0.88 }),
    [building.wallMaterial, building.wallTint, style.wallColor],
  );
  const interiorWallMaterial = building.floors[0]?.rooms[0]?.wallMaterial ?? 'plastered_wall';
  const interiorMat = useMemo(
    () => getPBRMaterial(interiorWallMaterial, { repeatX: 1, repeatY: 1, color: style.id === 'contemporary' || style.id === 'industrial' ? '#cdd3d8' : '#e4dac6', roughness: 0.9 }),
    [interiorWallMaterial, style.id],
  );
  const roofMat = useMemo(
    () =>
      isSnowy
        ? getPBRMaterial('snow_02', { repeatX: 1, repeatY: 1, color: '#e6eef6', roughness: 0.8 })
        : getPBRMaterial(building.roofMaterial, { repeatX: 1, repeatY: 1, color: building.roofTint ?? style.roofColor, roughness: 0.82 }),
    [building.roofMaterial, building.roofTint, style.roofColor, isSnowy],
  );
  const trimMat = useMemo(
    () => getPBRMaterial(building.trimMaterial, { repeatX: 1, repeatY: 1, color: style.trimColor, roughness: 0.82 }),
    [building.trimMaterial, style.trimColor],
  );
  const floorMat = useMemo(
    () => getPBRMaterial(style.floorMaterial, { repeatX: 1, repeatY: 1, color: '#ffffff', roughness: 0.85 }),
    [style.floorMaterial],
  );
  const stoneMat = useMemo(
    () => getPBRMaterial('rock_face', { repeatX: 1, repeatY: 1, color: '#8d8a83', roughness: 0.95 }),
    [],
  );
  const doorMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a2e1b', roughness: 0.78, metalness: 0.08 }), []);
  const windowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isNightOrDusk ? '#ffd28a' : '#8cb4cc',
        emissive: isNightOrDusk ? '#ff9d3b' : '#1b2c38',
        emissiveIntensity: isNightOrDusk ? 1.15 : 0.2,
        roughness: 0.15,
        metalness: 0.6,
      }),
    [isNightOrDusk],
  );
  const fadeOf = (m: THREE.Material): THREE.Material => {
    const c = m.clone();
    c.transparent = true;
    c.opacity = 0.12;
    c.depthWrite = false;
    return c;
  };
  const wallFade = useMemo(() => fadeOf(wallMat), [wallMat]);
  const interiorFade = useMemo(() => fadeOf(interiorMat), [interiorMat]);
  const windowFade = useMemo(() => fadeOf(windowMat), [windowMat]);

  // ---------- geometria estática (mesclada por material) ----------
  const activeFloor = active ? active.floor : null;
  const shownFloors = useMemo(
    () => geom.floors.filter((f) => activeFloor === null || f.floorIndex <= activeFloor),
    [geom, activeFloor],
  );

  const statics = useMemo(() => {
    const wallExt: BoxSpec[] = [];
    const wallInt: BoxSpec[] = [];
    const trim: BoxSpec[] = [];
    const glass: BoxSpec[] = [];
    const floorBoxes: BoxSpec[] = [];
    const stone: BoxSpec[] = [];

    for (const f of shownFloors) {
      const isActiveFloor = activeFloor !== null && f.floorIndex === activeFloor;
      // pisos
      for (const r of f.slabs) {
        floorBoxes.push({ sx: r.x1 - r.x0, sy: FLOOR_SLAB_THICKNESS, sz: r.z1 - r.z0, cx: (r.x0 + r.x1) / 2, cy: f.datumY + FLOOR_SLAB_THICKNESS / 2, cz: (r.z0 + r.z1) / 2 });
      }
      // peças de parede: o andar ativo é desenhado à parte (para poder ficar transparente)
      for (const p of f.pieces) {
        if (!p.visible) continue;
        if (p.kind === 'rail') {
          trim.push(pieceBox(p, f.datumY));
          continue;
        }
        if (isActiveFloor) continue;
        if (p.kind === 'glass') glass.push(pieceBox(p, f.datumY));
        else if (p.exterior) wallExt.push(pieceBox(p, f.datumY));
        else wallInt.push(pieceBox(p, f.datumY));
      }
      // molduras de vãos
      if (!isActiveFloor) {
        for (const o of f.openings) {
          const along = o.axis === 'x';
          const thick = (o.exterior ? EXTERIOR_WALL : INTERIOR_WALL) + 0.06;
          const jamb = 0.08;
          const y0 = f.datumY + o.sill;
          const top = y0 + o.height;
          const mid = (y0 + top) / 2;
          // ombreiras
          for (const sgn of [-1, 1]) {
            const off = sgn * (o.width / 2 + jamb / 2);
            trim.push({ sx: along ? jamb : thick, sy: o.height + jamb, sz: along ? thick : jamb, cx: o.cx + (along ? off : 0), cy: mid + jamb / 2, cz: o.cz + (along ? 0 : off) });
          }
          // verga
          trim.push({ sx: along ? o.width + jamb * 2 : thick, sy: jamb, sz: along ? thick : o.width + jamb * 2, cx: o.cx, cy: top + jamb / 2, cz: o.cz });
          if (o.kind === 'window') {
            // peitoril + travessas
            trim.push({ sx: along ? o.width + 0.2 : thick + 0.12, sy: 0.07, sz: along ? thick + 0.12 : o.width + 0.2, cx: o.cx, cy: y0 - 0.03, cz: o.cz });
            trim.push({ sx: along ? o.width : 0.05, sy: 0.04, sz: along ? 0.05 : o.width, cx: o.cx, cy: mid, cz: o.cz });
            trim.push({ sx: along ? 0.04 : 0.05, sy: o.height, sz: along ? 0.05 : 0.04, cx: o.cx, cy: mid, cz: o.cz });
          }
        }
      }
      // escadas que partem deste andar
      for (const s of geom.stairs.filter((st) => st.fromFloor === f.floorIndex)) {
        const treadD = s.depth / s.steps;
        const stepH = s.rise / s.steps;
        for (let i = 0; i < s.steps; i++) {
          const h = stepH * (i + 1);
          trim.push({ sx: s.width, sy: h, sz: treadD, cx: s.cx, cy: f.datumY + FLOOR_SLAB_THICKNESS + h / 2, cz: s.cz - s.depth / 2 + treadD * (i + 0.5) });
        }
      }
    }

    // degraus da porta de entrada (no térreo, sempre visíveis)
    const g0 = geom.floors[0];
    if (g0) {
      const top = g0.datumY + FLOOR_SLAB_THICKNESS;
      const tread = ENTRANCE_RAMP_LENGTH / 3;
      for (let k = 0; k < 3; k++) {
        const h = (top * (3 - k)) / 3;
        stone.push({ sx: 1.7, sy: h, sz: tread, cx: geom.entrance.x, cy: h / 2, cz: hd + EXTERIOR_WALL / 2 + tread * (k + 0.5) });
      }
    }
    // fundação
    stone.push({ sx: W + 0.5, sy: fh + 1.2, sz: D + 0.5, cx: 0, cy: (fh - 1.2) / 2, cz: 0 });

    return {
      wallExt: mergeBoxes(wallExt),
      wallInt: mergeBoxes(wallInt),
      trim: mergeBoxes(trim),
      glass: mergeBoxes(glass),
      floor: mergeBoxes(floorBoxes),
      stone: mergeBoxes(stone),
    };
  }, [geom, shownFloors, activeFloor, W, D, hd, fh]);

  // ---------- andar ativo: peças individuais que podem ficar transparentes ----------
  const activeFloorGeom: FloorGeometry | undefined = useMemo(
    () => (activeFloor === null ? undefined : geom.floors.find((f) => f.floorIndex === activeFloor)),
    [geom, activeFloor],
  );
  const fadeEntries = useRef<Map<string, FadeEntry>>(new Map());
  fadeEntries.current = new Map();

  useFrame(() => {
    if (!activeFloorGeom || !playerRef) return;
    const b = building;
    const c = Math.cos(b.rotationY);
    const s = Math.sin(b.rotationY);
    const toLocal = (wx: number, wy: number, wz: number) => ({
      x: (wx - b.position.x) * c - (wz - b.position.z) * s,
      y: wy - b.position.y,
      z: (wx - b.position.x) * s + (wz - b.position.z) * c,
    });
    const cam = toLocal(camera.position.x, camera.position.y, camera.position.z);
    const pl = toLocal(playerRef.current.x, playerRef.current.y + 1.3, playerRef.current.z);
    fadeEntries.current.forEach((e) => {
      const p = e.piece;
      const min = { x: p.cx - p.sx / 2 - 0.05, y: e.datum + p.y0, z: p.cz - p.sz / 2 - 0.05 };
      const max = { x: p.cx + p.sx / 2 + 0.05, y: e.datum + p.y1, z: p.cz + p.sz / 2 + 0.05 };
      const hit = segmentHitsBox(cam, pl, min, max);
      if (hit !== e.hit && e.mesh) {
        e.hit = hit;
        e.mesh.material = hit ? e.faded : e.solid;
      }
    });
  });

  // ---------- telhado ----------
  const roofBaseY = geom.roofBaseY;
  const pitch = Math.min(3.4, Math.max(1.6, W * 0.3));
  const overhang = 0.55;
  const slopeLen = Math.hypot(hw + overhang, pitch + 0.12);
  const slopeAngle = Math.atan2(pitch + 0.12, hw + overhang);
  const gableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(0, pitch - 0.12);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: false });
    g.translate(0, 0, -0.13);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE_METERS, uv.getY(i) / TILE_METERS);
    uv.needsUpdate = true;
    return g;
  }, [hw, pitch]);

  const showRoof = activeFloor === null;
  const flatRoof = building.roofType === 'flat';
  const doorX = geom.entrance.x;
  const doorTop = (geom.floors[0]?.datumY ?? fh) + FLOOR_SLAB_THICKNESS;
  const signX = Math.max(-hw + 0.4, Math.min(hw - 0.4, doorX + (doorX > 0 ? -2.0 : 2.0)));
  const showFurnitureFloor = activeFloorGeom ? activeFloorGeom.floorIndex : null;

  return (
    <group
      name={`building-${building.id}`}
      position={[building.position.x, building.position.y, building.position.z]}
      rotation={[0, building.rotationY, 0]}
    >
      {/* fundação e degraus */}
      {statics.stone && <mesh geometry={statics.stone} material={stoneMat} castShadow receiveShadow />}

      {/* pisos (clicáveis: andar até o ponto) */}
      {statics.floor && <mesh geometry={statics.floor} material={floorMat} receiveShadow onClick={onFloorClick} />}

      {/* paredes e molduras (mescladas) */}
      {statics.wallExt && <mesh geometry={statics.wallExt} material={wallMat} castShadow receiveShadow />}
      {statics.wallInt && <mesh geometry={statics.wallInt} material={interiorMat} castShadow receiveShadow />}
      {statics.trim && <mesh geometry={statics.trim} material={trimMat} castShadow receiveShadow />}
      {statics.glass && <mesh geometry={statics.glass} material={windowMat} />}

      {/* andar ativo: peças individuais (podem ficar transparentes entre a câmera e o jogador) */}
      {activeFloorGeom &&
        activeFloorGeom.pieces
          .filter((p) => p.visible && p.kind !== 'rail')
          .map((p) => {
            const solid = p.kind === 'glass' ? windowMat : p.exterior ? wallMat : interiorMat;
            const faded = p.kind === 'glass' ? windowFade : p.exterior ? wallFade : interiorFade;
            const spec = pieceBox(p, activeFloorGeom.datumY);
            return (
              <mesh
                key={p.id}
                ref={(m) => {
                  fadeEntries.current.set(p.id, { piece: p, datum: activeFloorGeom.datumY, mesh: m, solid, faded, hit: false });
                }}
                geometry={metricBox(spec.sx, spec.sy, spec.sz)}
                material={solid}
                position={[spec.cx, spec.cy, spec.cz]}
                castShadow
                receiveShadow
              />
            );
          })}

      {/* porta de entrada: folha entreaberta (passagem livre) */}
      {geom.floors[0] && (
        <group position={[doorX - 0.7, doorTop, hd]} rotation={[0, -1.3, 0]}>
          <mesh position={[0.7, 1.15, 0]} material={doorMat} castShadow>
            <boxGeometry args={[1.35, 2.3, 0.06]} />
          </mesh>
        </group>
      )}

      {/* mobília e objetos: só do andar onde o jogador está */}
      {showFurnitureFloor !== null && (
        <group position={[0, activeFloorGeom ? activeFloorGeom.datumY : 0, 0]}>
          <Suspense fallback={null}>
            {building.floors
              .filter((fl) => fl.floorIndex === showFurnitureFloor)
              .flatMap((fl) => fl.rooms)
              .flatMap((room) => room.furniture)
              .map((item) => (
                <GltfAsset key={item.id} placement={item} />
              ))}
          </Suspense>
        </group>
      )}

      {/* telhado */}
      {showRoof &&
        (flatRoof ? (
          <group position={[0, roofBaseY, 0]}>
            <mesh position={[0, 0.12, 0]} material={roofMat} castShadow receiveShadow geometry={metricBox(W + 0.5, 0.24, D + 0.5)} />
            {[-1, 1].map((sgn) => (
              <mesh key={`pz${sgn}`} position={[0, 0.5, sgn * (hd + 0.15)]} material={trimMat} castShadow geometry={metricBox(W + 0.5, 0.5, 0.2)} />
            ))}
            {[-1, 1].map((sgn) => (
              <mesh key={`px${sgn}`} position={[sgn * (hw + 0.15), 0.5, 0]} material={trimMat} castShadow geometry={metricBox(0.2, 0.5, D + 0.5)} />
            ))}
          </group>
        ) : (
          <group position={[0, roofBaseY, 0]}>
            {[-1, 1].map((sgn) => (
              <mesh
                key={`slope${sgn}`}
                position={[(sgn * (hw + overhang)) / 2, (pitch - 0.12) / 2, 0]}
                rotation={[0, 0, -sgn * slopeAngle]}
                material={roofMat}
                geometry={metricBox(slopeLen, 0.14, D + 1.0)}
                castShadow
                receiveShadow
              />
            ))}
            {/* cumeeira */}
            <mesh position={[0, pitch + 0.02, 0]} material={trimMat} geometry={metricBox(0.26, 0.18, D + 1.05)} castShadow />
            {/* oitões fechados (paredes triangulares das empenas) */}
            {[-1, 1].map((sgn) => (
              <mesh key={`gable${sgn}`} position={[0, 0, sgn * hd]} geometry={gableGeo} material={wallMat} castShadow receiveShadow />
            ))}
            {building.hasChimney && (
              <mesh
                position={[hw * 0.45, (pitch + (building.buildingFunction === 'smithy' ? 2.1 : 1.2)) / 2, -hd * 0.3]}
                material={stoneMat}
                geometry={
                  building.buildingFunction === 'smithy'
                    ? metricBox(1.4, pitch + 2.1, 1.4)
                    : metricBox(0.9, pitch + 1.2, 0.9)
                }
                castShadow
              />
            )}
          </group>
        ))}

      {/* torre sineira + cruz */}
      {showRoof && building.hasBellTower && (
        <group position={[0, roofBaseY, hd - 1.8]}>
          <mesh position={[0, (pitch + 3.4) / 2, 0]} material={wallMat} geometry={metricBox(2.4, pitch + 3.4, 2.4)} castShadow receiveShadow />
          <mesh position={[0, pitch + 3.4 + 0.9, 0]} material={roofMat} castShadow>
            <coneGeometry args={[1.9, 1.8, 4]} />
          </mesh>
          <mesh position={[0, pitch + 5.7, 0]} material={trimMat} castShadow>
            <boxGeometry args={[0.14, 1.2, 0.14]} />
          </mesh>
          <mesh position={[0, pitch + 5.95, 0]} material={trimMat} castShadow>
            <boxGeometry args={[0.75, 0.12, 0.12]} />
          </mesh>
        </group>
      )}

      {/* igreja: vitral luminoso na empena frontal */}
      {showRoof && building.buildingFunction === 'church' && (
        <mesh position={[0, roofBaseY + pitch * 0.38, hd + 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.85, 0.85, 0.08, 16]} />
          <meshStandardMaterial
            color={isNightOrDusk ? '#ffcf70' : '#7cb9e8'}
            emissive={isNightOrDusk ? '#ff8c24' : '#3a7ca5'}
            emissiveIntensity={isNightOrDusk ? 1.5 : 0.45}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* torre e guarita: ameias e estandarte */}
      {showRoof && (building.buildingFunction === 'tower' || building.buildingFunction === 'guardhouse') && (
        <group position={[0, roofBaseY + 0.72, 0]}>
          {[-1, 0, 1].map((i) =>
            [-1, 1].map((sgn) => (
              <React.Fragment key={`merlon-${i}-${sgn}`}>
                <mesh position={[i * (hw * 0.65), 0.25, sgn * (hd + 0.15)]} material={stoneMat} geometry={metricBox(0.95, 0.5, 0.3)} castShadow />
                <mesh position={[sgn * (hw + 0.15), 0.25, i * (hd * 0.65)]} material={stoneMat} geometry={metricBox(0.3, 0.5, 0.95)} castShadow />
              </React.Fragment>
            )),
          )}
          <group position={[hw * 0.55, 0.5, hd * 0.55]}>
            <mesh position={[0, 1.35, 0]} material={trimMat} castShadow>
              <cylinderGeometry args={[0.05, 0.06, 2.7, 6]} />
            </mesh>
            <mesh position={[0.45, 2.2, 0]} castShadow>
              <boxGeometry args={[0.85, 0.55, 0.04]} />
              <meshStandardMaterial color="#8f1d21" roughness={0.85} />
            </mesh>
          </group>
        </group>
      )}

      {/* ferraria: alpendre aberto lateral cobrindo a fornalha, bigorna e tina de têmpera */}
      {building.buildingFunction === 'smithy' && (
        <group position={[hw, fh, 0.4]}>
          {[ -1.4, 2.0 ].map((pz) => (
            <mesh key={`forge-post-${pz}`} position={[2.4, 1.25, pz]} material={trimMat} castShadow geometry={metricBox(0.18, 2.5, 0.18)} />
          ))}
          <mesh position={[1.35, 2.55, 0.3]} rotation={[0, 0, -0.26]} material={roofMat} castShadow receiveShadow geometry={metricBox(3.1, 0.14, 4.4)} />
          {/* piso de pedra sob a área da forja */}
          <mesh position={[1.3, 0.04, 0.3]} material={stoneMat} receiveShadow geometry={metricBox(2.9, 0.08, 4.2)} />
        </group>
      )}

      {/* loja: toldo colorido na fachada */}
      {building.buildingFunction === 'shop' && showRoof && (
        <group position={[doorX, fh + 2.55, hd + 0.72]}>
          <mesh rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[Math.min(4.8, W * 0.65), 0.08, 1.45]} />
            <meshStandardMaterial color="#9e2a2b" roughness={0.85} />
          </mesh>
          {[-1.5, -0.5, 0.5, 1.5].map((sx) => (
            <mesh key={`stripe-${sx}`} position={[sx, 0.04, 0]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.45, 0.09, 1.46]} />
              <meshStandardMaterial color="#f1e4c3" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {/* armazém: portão largo reforçado de carga */}
      {building.buildingFunction === 'warehouse' && (
        <group position={[hw * 0.25, fh + 1.35, hd + 0.16]}>
          <mesh material={doorMat} castShadow>
            <boxGeometry args={[2.6, 2.7, 0.1]} />
          </mesh>
          <mesh position={[0, 0, 0.06]} material={trimMat}>
            <boxGeometry args={[0.1, 2.7, 0.05]} />
          </mesh>
        </group>
      )}

      {/* varanda coberta, centrada na porta */}
      {building.hasPorch && showRoof && (
        <group position={[doorX, fh, hd + 1.0]}>
          {[-1.5, 1.5].map((px) => (
            <mesh key={`post${px}`} position={[px, 1.15, 1.1]} material={trimMat} castShadow geometry={metricBox(0.16, 2.3, 0.16)} />
          ))}
          <mesh position={[0, 2.35, 0.3]} rotation={[0.2, 0, 0]} material={roofMat} castShadow geometry={metricBox(3.6, 0.12, 2.3)} />
        </group>
      )}

      {/* placa pendurada (taverna, ferraria, loja) + lanterna da taverna */}
      {building.hasSign && (
        <group position={[signX, fh + 2.4, hd + 0.2]}>
          <mesh position={[0, 0, 0.35]} material={trimMat} castShadow geometry={metricBox(0.1, 0.1, 0.8)} />
          <mesh position={[0, -0.34, 0.65]} castShadow geometry={metricBox(0.08, 0.5, 0.7)}>
            <meshStandardMaterial
              color={building.buildingFunction === 'smithy' ? '#2f353d' : building.buildingFunction === 'shop' ? '#2e6f40' : '#4a2e1b'}
              metalness={building.buildingFunction === 'smithy' ? 0.65 : 0.1}
              roughness={building.buildingFunction === 'smithy' ? 0.45 : 0.8}
            />
          </mesh>
          {building.buildingFunction === 'tavern' && (
            <>
              <mesh position={[0, -0.78, 0.65]}>
                <boxGeometry args={[0.24, 0.3, 0.24]} />
                <meshStandardMaterial color="#ffd28a" emissive="#ff9d2e" emissiveIntensity={isNightOrDusk ? 2.0 : 0.7} />
              </mesh>
              <pointLight position={[0, -0.85, 0.75]} color="#ffaa4c" intensity={isNightOrDusk ? 4.5 : 1.2} distance={10} decay={2} />
            </>
          )}
        </group>
      )}

      {/* enxaimel: vigas aplicadas nos cantos da fachada */}
      {building.hasHalfTimber && showRoof && (
        <group position={[0, fh, 0]}>
          {[-hw, hw].map((bx, i) =>
            [-hd, hd].map((bz, j) => (
              <mesh
                key={`beam-${i}-${j}`}
                position={[bx, (roofBaseY - fh) / 2, bz]}
                material={trimMat}
                castShadow
                geometry={metricBox(0.2, roofBaseY - fh, 0.2)}
              />
            )),
          )}
        </group>
      )}

      {/* anexo lateral */}
      {building.annex && (
        <group
          position={[(building.annex.side === 'east' ? 1 : -1) * (hw + building.annex.width * 0.5 - 0.1), fh, 0]}
        >
          <mesh position={[0, 1.4, 0]} material={wallMat} geometry={metricBox(building.annex.width, 2.8, building.annex.depth)} castShadow receiveShadow />
          {showRoof && (
            <mesh
              position={[0, 2.95, 0]}
              rotation={[0, 0, building.annex.side === 'east' ? -0.25 : 0.25]}
              material={roofMat}
              geometry={metricBox(building.annex.width + 0.5, 0.15, building.annex.depth + 0.5)}
              castShadow
            />
          )}
        </group>
      )}

      {/* objetos externos próprios do prédio (fornalha, bigorna, barril de têmpera, caixotes, suporte de armas) */}
      {building.exteriorProps && building.exteriorProps.length > 0 && (
        <group position={[0, fh, 0]}>
          <Suspense fallback={null}>
            {building.exteriorProps.map((item) => (
              <GltfAsset key={item.id} placement={item} />
            ))}
          </Suspense>
        </group>
      )}
    </group>
  );
};
