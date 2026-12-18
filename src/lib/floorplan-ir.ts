import type { SceneObject, SceneObjectKind } from '@/types';
import type { AssetCategoryId } from '@/lib/asset-library';
import type { SceneEnvironment } from '@/lib/scene-builder';

export type FloorplanCellType = 'void' | 'wall' | 'floor' | 'corridor' | 'door' | 'window';
export type FloorplanWallOrientation = 'horizontal' | 'vertical';
export type FloorplanCutawayMode = 'diorama' | 'full' | 'low';

export interface FloorplanBoundsMeters {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
}

export interface FloorplanRoom {
  id: string;
  label: string;
  kind: 'room' | 'corridor';
  cellCount: number;
  areaSqMeters: number;
  bounds: FloorplanBoundsMeters;
  connectedRoomIds: string[];
}

export interface FloorplanOpening {
  id: string;
  kind: 'door' | 'window';
  orientation: FloorplanWallOrientation;
  centerX: number;
  centerZ: number;
  widthMeters: number;
  wallId?: string;
  connectedRoomIds: string[];
}

export interface FloorplanWallSegment {
  id: string;
  orientation: FloorplanWallOrientation;
  /** Coordenada fixa (Z para horizontal, X para vertical) em metros */
  fixedCoordMeters: number;
  /** Intervalo ao longo do eixo principal em metros */
  startMeters: number;
  endMeters: number;
  lengthMeters: number;
  thicknessMeters: number;
  isExterior: boolean;
  isPartition: boolean;
  openings: FloorplanOpening[];
}

export interface FloorplanPlacedObject {
  id: string;
  kind: SceneObjectKind;
  variant?: string;
  assetId?: string;
  category: AssetCategoryId;
  label: string;
  x: number;
  z: number;
  widthMeters: number;
  depthMeters: number;
  rotationY: number;
  confidence: number;
  sourceColor?: string;
}

export interface FloorplanIR {
  version: '1.0';
  sourceDimensions: { widthPx: number; heightPx: number };
  worldDimensions: { widthMeters: number; depthMeters: number; metersPerCell: number };
  grid: {
    cols: number;
    rows: number;
    cells: FloorplanCellType[];
  };
  rooms: FloorplanRoom[];
  walls: FloorplanWallSegment[];
  openings: FloorplanOpening[];
  objects: FloorplanPlacedObject[];
  metrics: {
    roomCount: number;
    corridorCount: number;
    exteriorWallCount: number;
    partitionWallCount: number;
    doorCount: number;
    windowCount: number;
    objectCount: number;
    coverageRatio: number;
  };
}

export interface CompileFloorplanOptions {
  wallMaterial?: 'stone' | 'plaster' | 'wood' | 'brick' | 'metal';
  floorMaterial?: 'wood' | 'stone' | 'tile' | 'marble' | 'dirt' | 'grass';
  wallHeight?: number;
  partitionHeight?: number;
  cutawayMode?: FloorplanCutawayMode;
  createId?: () => string;
}

interface GridRect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

/**
 * Converte a máscara exata de células de piso/corredor/porta em retângulos disjuntos
 * sem expandir áreas vazias de corredores em L ou salas irregulares.
 */
export function extractExactFloorRectangles(ir: FloorplanIR): GridRect[] {
  const { cols, rows, cells } = ir.grid;
  const active = new Uint8Array(cols * rows);
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    if (cell === 'floor' || cell === 'corridor' || cell === 'door') {
      active[i] = 1;
    }
  }

  const visited = new Uint8Array(cols * rows);
  const rects: GridRect[] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      if (!active[idx] || visited[idx]) continue;

      let c1 = c;
      while (c1 + 1 < cols && active[r * cols + c1 + 1] && !visited[r * cols + c1 + 1]) {
        c1 += 1;
      }

      let r1 = r;
      let canExtend = true;
      while (canExtend && r1 + 1 < rows) {
        const nextRow = r1 + 1;
        for (let cc = c; cc <= c1; cc += 1) {
          const nIdx = nextRow * cols + cc;
          if (!active[nIdx] || visited[nIdx]) {
            canExtend = false;
            break;
          }
        }
        if (canExtend) r1 = nextRow;
      }

      for (let rr = r; rr <= r1; rr += 1) {
        for (let cc = c; cc <= c1; cc += 1) {
          visited[rr * cols + cc] = 1;
        }
      }
      rects.push({ r0: r, c0: c, r1, c1 });
    }
  }

  return rects;
}

function defaultIdFactory(): () => string {
  let seq = 0;
  return () => `fp-${Date.now().toString(36)}-${seq++}`;
}

/**
 * Compila o `FloorplanIR` diretamente em `SceneObject[]` preservando dimensões,
 * proporções, paredes, divisórias, portas, janelas e objetos — SEM inventar móveis
 * e SEM deslocar cômodos (`resolveRoomLayout` / `deoverlapProps` não são executados).
 */
export function compileFloorplanIRToScene(
  ir: FloorplanIR,
  options: CompileFloorplanOptions = {},
): { objects: SceneObject[]; environment: SceneEnvironment } {
  const createId = options.createId ?? defaultIdFactory();
  const wallMaterial = options.wallMaterial ?? 'plaster';
  const floorMaterial = options.floorMaterial ?? 'wood';
  const wallHeight = Math.max(2.2, Math.min(4.0, options.wallHeight ?? 3.0));
  const cutawayMode = options.cutawayMode ?? 'diorama';
  const partitionHeight =
    cutawayMode === 'full'
      ? Math.max(2.2, options.partitionHeight ?? wallHeight * 0.92)
      : cutawayMode === 'low'
        ? Math.max(0.8, options.partitionHeight ?? 1.1)
        : Math.max(1.5, Math.min(wallHeight, options.partitionHeight ?? 1.75));

  const objects: SceneObject[] = [];
  const { cols, rows } = ir.grid;
  const { widthMeters, depthMeters, metersPerCell } = ir.worldDimensions;
  const halfW = widthMeters / 2;
  const halfD = depthMeters / 2;

  const colToX = (c: number) => -halfW + c * metersPerCell;
  const rowToZ = (r: number) => -halfD + r * metersPerCell;

  // 1. Pisos exatos (decomposição retangular sem vazar para áreas vazias em L)
  const floorRects = extractExactFloorRectangles(ir);
  for (const rect of floorRects) {
    const minX = colToX(rect.c0);
    const maxX = colToX(rect.c1 + 1);
    const minZ = rowToZ(rect.r0);
    const maxZ = rowToZ(rect.r1 + 1);
    const w = Math.max(0.2, maxX - minX);
    const d = Math.max(0.2, maxZ - minZ);
    objects.push({
      id: createId(),
      kind: 'floor',
      material: floorMaterial,
      color: floorMaterial === 'wood' ? '#7a634c' : floorMaterial === 'tile' ? '#4f5a64' : '#6c6f74',
      dimensions: { x: Number(w.toFixed(3)), y: 0.1, z: Number(d.toFixed(3)) },
      position: {
        x: Number(((minX + maxX) / 2).toFixed(3)),
        y: 0,
        z: Number(((minZ + maxZ) / 2).toFixed(3)),
      },
      rotationY: 0,
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  // Fallback se o rascunho não tiver células de piso detectadas
  if (floorRects.length === 0 && cols > 0 && rows > 0) {
    objects.push({
      id: createId(),
      kind: 'floor',
      material: floorMaterial,
      dimensions: { x: widthMeters, y: 0.1, z: depthMeters },
      position: { x: 0, y: 0, z: 0 },
      rotationY: 0,
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  // 2. Paredes e divisórias com recorte exato para portas e janelas
  const resolveWallHeight = (wall: FloorplanWallSegment): number => {
    if (wall.isPartition) return partitionHeight;
    if (cutawayMode === 'full') return wallHeight;
    if (cutawayMode === 'low') return 0.72;
    // Diorama 3/4: paredes norte/oeste altas e paredes frontais sul/leste baixas para leitura
    const isFrontSouth = wall.orientation === 'horizontal' && wall.fixedCoordMeters > depthMeters * 0.18;
    const isFrontEast = wall.orientation === 'vertical' && wall.fixedCoordMeters > widthMeters * 0.18;
    if (isFrontSouth || isFrontEast) return 0.62;
    return wallHeight;
  };

  const pushWallSegment = (
    wall: FloorplanWallSegment,
    segStart: number,
    segEnd: number,
    baseY: number,
    segHeight: number,
  ) => {
    const length = segEnd - segStart;
    if (length < 0.08 || segHeight < 0.1) return;
    const mid = (segStart + segEnd) / 2;
    const isHoriz = wall.orientation === 'horizontal';
    objects.push({
      id: createId(),
      kind: 'wall',
      material: wallMaterial,
      color: wall.isPartition ? '#85898f' : '#9c968d',
      dimensions: {
        x: Number(length.toFixed(3)),
        y: Number(segHeight.toFixed(3)),
        z: Number(Math.max(0.14, wall.thicknessMeters).toFixed(3)),
      },
      position: {
        x: Number((isHoriz ? mid : wall.fixedCoordMeters).toFixed(3)),
        y: Number(baseY.toFixed(3)),
        z: Number((isHoriz ? wall.fixedCoordMeters : mid).toFixed(3)),
      },
      rotationY: isHoriz ? 0 : Math.PI / 2,
      scale: { x: 1, y: 1, z: 1 },
    });
  };

  const emittedOpenings = new Set<string>();

  for (const wall of ir.walls) {
    const isHoriz = wall.orientation === 'horizontal';
    const sideHeight = resolveWallHeight(wall);
    const isCutawayLowWall = sideHeight < 1.2;
    const openings = [...wall.openings].sort((a, b) => {
      const ca = isHoriz ? a.centerX : a.centerZ;
      const cb = isHoriz ? b.centerX : b.centerZ;
      return ca - cb;
    });

    let cursor = wall.startMeters;
    for (const op of openings) {
      const opCenter = isHoriz ? op.centerX : op.centerZ;
      const opStart = Math.max(wall.startMeters, opCenter - op.widthMeters / 2);
      const opEnd = Math.min(wall.endMeters, opCenter + op.widthMeters / 2);
      if (opStart > cursor) {
        pushWallSegment(wall, cursor, opStart, 0, sideHeight);
      }
      if (opEnd <= cursor) continue;
      cursor = Math.max(cursor, opEnd);

      emittedOpenings.add(op.id);
      if (op.kind === 'door') {
        objects.push({
          id: createId(),
          kind: 'door',
          variant: 'door',
          material: wallMaterial === 'metal' ? 'metal' : 'wood',
          dimensions: {
            x: Number(Math.max(0.85, op.widthMeters).toFixed(3)),
            y: isCutawayLowWall ? 1.15 : Math.min(2.2, wallHeight - 0.1),
            z: Number(Math.max(0.14, wall.thicknessMeters * 0.78).toFixed(3)),
          },
          position: {
            x: Number(op.centerX.toFixed(3)),
            y: 0,
            z: Number(op.centerZ.toFixed(3)),
          },
          rotationY: isHoriz ? 0 : Math.PI / 2,
          scale: { x: 1, y: 1, z: 1 },
        });
      } else if (op.kind === 'window') {
        if (isCutawayLowWall) {
          pushWallSegment(wall, opStart, opEnd, 0, sideHeight);
        } else {
          const sillH = Math.min(0.92, sideHeight * 0.3);
          const headerBase = Math.min(2.08, sideHeight - 0.22);
          pushWallSegment(wall, opStart, opEnd, 0, sillH);
          if (sideHeight > headerBase + 0.1) {
            pushWallSegment(wall, opStart, opEnd, headerBase, sideHeight - headerBase);
          }
          objects.push({
            id: createId(),
            kind: 'window',
            variant: 'window',
            material: 'glass',
            dimensions: {
              x: Number(Math.max(0.8, op.widthMeters).toFixed(3)),
              y: Number(Math.max(0.6, headerBase - sillH).toFixed(3)),
              z: 0.14,
            },
            position: {
              x: Number(op.centerX.toFixed(3)),
              y: 0,
              z: Number(op.centerZ.toFixed(3)),
            },
            rotationY: isHoriz ? 0 : Math.PI / 2,
            scale: { x: 1, y: 1, z: 1 },
          });
        }
      }
    }
    if (cursor < wall.endMeters) {
      pushWallSegment(wall, cursor, wall.endMeters, 0, sideHeight);
    }
  }

  // Emite aberturas soltas não associadas diretamente a um segmento de parede
  for (const op of ir.openings) {
    if (emittedOpenings.has(op.id)) continue;
    const isHoriz = op.orientation === 'horizontal';
    objects.push({
      id: createId(),
      kind: op.kind,
      variant: op.kind,
      material: op.kind === 'window' ? 'glass' : 'wood',
      dimensions: {
        x: Number(Math.max(0.85, op.widthMeters).toFixed(3)),
        y: op.kind === 'window' ? 1.15 : 2.15,
        z: 0.18,
      },
      position: {
        x: Number(op.centerX.toFixed(3)),
        y: 0,
        z: Number(op.centerZ.toFixed(3)),
      },
      rotationY: isHoriz ? 0 : Math.PI / 2,
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  // 3. Apenas os objetos presentes no rascunho (zero móveis inventados)
  for (const obj of ir.objects) {
    objects.push({
      id: createId(),
      kind: obj.kind,
      ...(obj.variant ? { variant: obj.variant } : {}),
      ...(obj.assetId ? { assetId: obj.assetId } : {}),
      assetName: obj.label,
      ...(obj.sourceColor ? { color: obj.sourceColor } : {}),
      dimensions: {
        x: Number(obj.widthMeters.toFixed(3)),
        y: 0.9,
        z: Number(obj.depthMeters.toFixed(3)),
      },
      position: {
        x: Number(obj.x.toFixed(3)),
        y: 0,
        z: Number(obj.z.toFixed(3)),
      },
      rotationY: obj.rotationY,
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  return {
    objects,
    environment: {
      backgroundColor: '#0e1117',
      fogColor: '#121620',
      ambientColor: '#aabbd1',
      timeOfDay: 'dusk',
      weather: 'clear',
    },
  };
}
