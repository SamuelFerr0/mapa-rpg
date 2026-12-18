import type {
  FloorplanBoundsMeters,
  FloorplanCellType,
  FloorplanIR,
  FloorplanOpening,
  FloorplanPlacedObject,
  FloorplanRoom,
  FloorplanWallOrientation,
  FloorplanWallSegment,
} from '@/lib/floorplan-ir';

export interface RgbaImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface SketchAnalysisOptions {
  /** Quantidade máxima de células no maior eixo da grade espacial (preserva proporção). */
  maxGridSize?: number;
  /** Escala alvo em metros do maior eixo da planta. */
  targetLongestMeters?: number;
}

type RawMarkerKind = 'red' | 'green' | 'yellow' | 'purple' | 'dark_box';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function computeOtsuThreshold(luminances: number[]): number {
  if (luminances.length === 0) return 140;
  const hist = new Uint32Array(256);
  let minLum = 255;
  let maxLum = 0;
  for (let i = 0; i < luminances.length; i += 1) {
    const l = clamp(Math.round(luminances[i]), 0, 255);
    hist[l] += 1;
    if (l < minLum) minLum = l;
    if (l > maxLum) maxLum = l;
  }
  if (maxLum - minLum < 25) return 140;

  const total = luminances.length;
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let varMax = -1;
  let threshold = 140;

  for (let t = 0; t < 256; t += 1) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > varMax) {
      varMax = between;
      threshold = t;
    }
  }
  return clamp(threshold, 65, 195);
}

interface RawWallRun {
  orientation: FloorplanWallOrientation;
  fixedIndex: number;
  minFixed: number;
  maxFixed: number;
  startIndex: number;
  endIndex: number;
  thicknessCells: number;
}

function mergeParallelWallRuns(runs: RawWallRun[]): RawWallRun[] {
  const sorted = [...runs].sort((a, b) => a.fixedIndex - b.fixedIndex || a.startIndex - b.startIndex);
  const merged: RawWallRun[] = [];

  for (const run of sorted) {
    const prev = merged.find((m) => {
      if (run.minFixed > m.maxFixed + 1 || m.minFixed > run.maxFixed + 1) return false;
      const nextThickness = Math.max(m.maxFixed, run.maxFixed) - Math.min(m.minFixed, run.minFixed) + 1;
      if (nextThickness > 4) return false;
      const overlap = Math.min(m.endIndex, run.endIndex) - Math.max(m.startIndex, run.startIndex) + 1;
      const maxLen = Math.max(m.endIndex - m.startIndex + 1, run.endIndex - run.startIndex + 1);
      return overlap >= Math.max(2, maxLen * 0.55);
    });
    if (prev) {
      const oldLen = prev.endIndex - prev.startIndex + 1;
      const newLen = run.endIndex - run.startIndex + 1;
      prev.fixedIndex = (prev.fixedIndex * oldLen + run.fixedIndex * newLen) / (oldLen + newLen);
      prev.minFixed = Math.min(prev.minFixed, run.minFixed);
      prev.maxFixed = Math.max(prev.maxFixed, run.maxFixed);
      prev.startIndex = Math.min(prev.startIndex, run.startIndex);
      prev.endIndex = Math.max(prev.endIndex, run.endIndex);
      prev.thicknessCells = prev.maxFixed - prev.minFixed + 1;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function mapMarkerToObject(
  kind: RawMarkerKind,
  widthMeters: number,
  depthMeters: number,
  centerX: number,
  centerZ: number,
  id: string,
): FloorplanPlacedObject {
  const ratio = Math.max(widthMeters, depthMeters) / Math.max(0.15, Math.min(widthMeters, depthMeters));
  const rotationY = widthMeters >= depthMeters ? 0 : Math.PI / 2;

  if (kind === 'green') {
    return {
      id,
      kind: 'asset',
      assetId: 'fern_02',
      category: 'vegetation',
      label: 'Vegetação do rascunho',
      x: centerX,
      z: centerZ,
      widthMeters: Math.max(0.5, widthMeters),
      depthMeters: Math.max(0.5, depthMeters),
      rotationY: 0,
      confidence: 0.85,
      sourceColor: '#3f7d44',
    };
  }
  if (kind === 'yellow') {
    return {
      id,
      kind: 'asset',
      assetId: 'Lantern_01',
      category: 'lighting',
      label: 'Ponto de luz do rascunho',
      x: centerX,
      z: centerZ,
      widthMeters: Math.max(0.35, widthMeters),
      depthMeters: Math.max(0.35, depthMeters),
      rotationY: 0,
      confidence: 0.85,
      sourceColor: '#eab308',
    };
  }
  if (kind === 'purple') {
    return {
      id,
      kind: 'asset',
      assetId: 'wooden_crate_01',
      category: 'scenario_props',
      label: 'Caixa/Objeto do rascunho',
      x: centerX,
      z: centerZ,
      widthMeters: Math.max(0.55, widthMeters),
      depthMeters: Math.max(0.55, depthMeters),
      rotationY,
      confidence: 0.8,
      sourceColor: '#7c3aed',
    };
  }
  if (ratio >= 1.65) {
    return {
      id,
      kind: 'asset',
      assetId: 'Sofa_01',
      category: 'furniture',
      label: 'Móvel alongado do rascunho',
      x: centerX,
      z: centerZ,
      widthMeters: Math.max(0.75, widthMeters),
      depthMeters: Math.max(0.65, depthMeters),
      rotationY,
      confidence: 0.78,
      sourceColor: kind === 'red' ? '#b91c1c' : '#64748b',
    };
  }
  return {
    id,
    kind: 'asset',
    assetId: 'WoodenTable_01',
    category: 'furniture',
    label: 'Mesa/Mobília do rascunho',
    x: centerX,
    z: centerZ,
    widthMeters: Math.max(0.65, widthMeters),
    depthMeters: Math.max(0.65, depthMeters),
    rotationY,
    confidence: 0.82,
    sourceColor: kind === 'red' ? '#b91c1c' : '#64748b',
  };
}

/**
 * Pipeline determinístico de Visão Computacional:
 * Imagem RGBA -> Grade proporcional -> Segmentação Otsu/cromática ->
 * Fechamento colinear de portas -> Flood-fill exterior/interior ->
 * Salas vs Corredores -> Vetorização de paredes/divisórias/aberturas/objetos -> FloorplanIR.
 */
export function extractFloorplanFromImageData(
  image: RgbaImageData,
  options: SketchAnalysisOptions = {},
): FloorplanIR {
  const { width, height, data } = image;
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    throw new Error('Imagem de rascunho inválida ou vazia.');
  }

  const maxGrid = clamp(Math.round(options.maxGridSize ?? 60), 16, 96);
  const cols = width >= height ? Math.min(maxGrid, Math.max(16, width)) : Math.max(12, Math.round((width / height) * Math.min(maxGrid, Math.max(16, height))));
  const rows = height > width ? Math.min(maxGrid, Math.max(16, height)) : Math.max(12, Math.round((height / width) * cols));
  const targetLongestMeters = clamp(options.targetLongestMeters ?? 22, 8, 48);
  const metersPerCell = targetLongestMeters / Math.max(cols, rows);
  const widthMeters = Number((cols * metersPerCell).toFixed(3));
  const depthMeters = Number((rows * metersPerCell).toFixed(3));
  const halfW = widthMeters / 2;
  const halfD = depthMeters / 2;

  const colCenterToX = (c: number) => -halfW + (c + 0.5) * metersPerCell;
  const rowCenterToZ = (r: number) => -halfD + (r + 0.5) * metersPerCell;
  const idx = (r: number, c: number) => r * cols + c;
  const inBounds = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols;

  // 1. Limiar adaptativo (Otsu) sobre luminância
  const sampleStep = Math.max(1, Math.floor((width * height) / 8000));
  const lumSamples: number[] = [];
  for (let p = 0; p < width * height; p += sampleStep) {
    const i = p * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const lum = a < 40 ? 255 : 0.299 * r + 0.587 * g + 0.114 * b;
    lumSamples.push(lum);
  }
  const darkThreshold = computeOtsuThreshold(lumSamples);

  // 2. Downsampling proporcional preservando traços finos e canais cromáticos
  type RawCell = 'open' | 'wall' | 'door' | 'window';
  const rawGrid: RawCell[] = new Array(cols * rows).fill('open');
  const markerMask: Array<RawMarkerKind | null> = new Array(cols * rows).fill(null);

  for (let gr = 0; gr < rows; gr += 1) {
    const y0 = Math.floor((gr * height) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((gr + 1) * height) / rows));
    for (let gc = 0; gc < cols; gc += 1) {
      const x0 = Math.floor((gc * width) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((gc + 1) * width) / cols));

      let total = 0;
      let darkCount = 0;
      let blueCount = 0;
      let amberCount = 0;
      let redCount = 0;
      let greenCount = 0;
      let yellowCount = 0;
      let purpleCount = 0;

      for (let py = y0; py < y1; py += 1) {
        for (let px = x0; px < x1; px += 1) {
          const i = (py * width + px) * 4;
          const a = data[i + 3];
          if (a < 40) {
            total += 1;
            continue;
          }
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const sat = maxC - minC;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          if (b > 120 && b - r > 55 && b >= g) {
            blueCount += 1;
          } else if (r > 130 && g > 55 && g < 185 && r - b > 65 && r >= g + 15) {
            amberCount += 1;
          } else if (r > 155 && g < 95 && b < 95) {
            redCount += 1;
          } else if (g > 120 && r < 110 && b < 120) {
            greenCount += 1;
          } else if (r > 180 && g > 150 && b < 95) {
            yellowCount += 1;
          } else if (b > 120 && r > 105 && g < 110) {
            purpleCount += 1;
          } else if (lum < darkThreshold && sat < 65) {
            darkCount += 1;
          }
          total += 1;
        }
      }

      if (total === 0) continue;
      const cellIdx = idx(gr, gc);
      if (blueCount / total >= 0.18) {
        rawGrid[cellIdx] = 'window';
      } else if (amberCount / total >= 0.18) {
        rawGrid[cellIdx] = 'door';
      } else if (darkCount / total >= 0.22) {
        rawGrid[cellIdx] = 'wall';
      } else if (redCount / total >= 0.22) {
        markerMask[cellIdx] = 'red';
      } else if (greenCount / total >= 0.22) {
        markerMask[cellIdx] = 'green';
      } else if (yellowCount / total >= 0.22) {
        markerMask[cellIdx] = 'yellow';
      } else if (purpleCount / total >= 0.22) {
        markerMask[cellIdx] = 'purple';
      }
    }
  }

  const isWallRaw = (r: number, c: number) => inBounds(r, c) && rawGrid[idx(r, c)] === 'wall';
  const isSealedRaw = (r: number, c: number) => inBounds(r, c) && rawGrid[idx(r, c)] !== 'open';

  // 3. Fechamento colinear de vãos de porta (não confunde corredores estreitos com portas!)
  const maxDoorGapCells = clamp(Math.round(2.35 / metersPerCell), 3, 7);
  const hBridge = new Uint8Array(cols * rows);
  const vBridge = new Uint8Array(cols * rows);

  for (let r = 0; r < rows; r += 1) {
    let c = 0;
    while (c < cols) {
      if (rawGrid[idx(r, c)] !== 'open') {
        c += 1;
        continue;
      }
      const start = c;
      while (c < cols && rawGrid[idx(r, c)] === 'open') c += 1;
      const end = c - 1;
      const gapLen = end - start + 1;
      if (gapLen >= 1 && gapLen <= maxDoorGapCells) {
        const leftWall = isWallRaw(r, start - 1);
        const rightWall = isWallRaw(r, end + 1);
        const leftContinues = leftWall && isWallRaw(r, start - 2);
        const rightContinues = rightWall && isWallRaw(r, end + 2);
        const mid = Math.floor((start + end) / 2);
        const perpBlocked = isWallRaw(r - 1, mid) && isWallRaw(r + 1, mid);
        if (leftWall && rightWall && (leftContinues || rightContinues) && !perpBlocked) {
          for (let cc = start; cc <= end; cc += 1) hBridge[idx(r, cc)] = 1;
        }
      }
    }
  }

  for (let c = 0; c < cols; c += 1) {
    let r = 0;
    while (r < rows) {
      if (rawGrid[idx(r, c)] !== 'open') {
        r += 1;
        continue;
      }
      const start = r;
      while (r < rows && rawGrid[idx(r, c)] === 'open') r += 1;
      const end = r - 1;
      const gapLen = end - start + 1;
      if (gapLen >= 1 && gapLen <= maxDoorGapCells) {
        const topWall = isWallRaw(start - 1, c);
        const botWall = isWallRaw(end + 1, c);
        const topContinues = topWall && isWallRaw(start - 2, c);
        const botContinues = botWall && isWallRaw(end + 2, c);
        const mid = Math.floor((start + end) / 2);
        const perpBlocked = isWallRaw(mid, c - 1) && isWallRaw(mid, c + 1);
        if (topWall && botWall && (topContinues || botContinues) && !perpBlocked) {
          for (let rr = start; rr <= end; rr += 1) vBridge[idx(rr, c)] = 1;
        }
      }
    }
  }

  // 4. Flood-fill exterior usando barreiras + pontes de porta
  const isVoid = new Uint8Array(cols * rows);
  const queue: number[] = [];
  const tryEnqueueVoid = (r: number, c: number) => {
    if (!inBounds(r, c)) return;
    const i = idx(r, c);
    if (isVoid[i] || isSealedRaw(r, c) || hBridge[i] || vBridge[i]) return;
    isVoid[i] = 1;
    queue.push(i);
  };

  for (let c = 0; c < cols; c += 1) {
    tryEnqueueVoid(0, c);
    tryEnqueueVoid(rows - 1, c);
  }
  for (let r = 0; r < rows; r += 1) {
    tryEnqueueVoid(r, 0);
    tryEnqueueVoid(r, cols - 1);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cr = Math.floor(cur / cols);
    const cc = cur % cols;
    tryEnqueueVoid(cr - 1, cc);
    tryEnqueueVoid(cr + 1, cc);
    tryEnqueueVoid(cr, cc - 1);
    tryEnqueueVoid(cr, cc + 1);
  }

  // 5. Constrói grade classificada inicial
  const cells: FloorplanCellType[] = new Array(cols * rows).fill('void');
  const isBridge = (r: number, c: number) => inBounds(r, c) && (hBridge[idx(r, c)] === 1 || vBridge[idx(r, c)] === 1);
  const isInteriorWalkable = (r: number, c: number) =>
    inBounds(r, c) && !isVoid[idx(r, c)] && !isSealedRaw(r, c) && !isBridge(r, c);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = idx(r, c);
      if (rawGrid[i] === 'wall') cells[i] = 'wall';
      else if (rawGrid[i] === 'door') cells[i] = 'door';
      else if (rawGrid[i] === 'window') cells[i] = 'window';
      else if (!isBridge(r, c) && !isVoid[i]) cells[i] = 'floor';
      else cells[i] = 'void';
    }
  }

  // Promove clusters inteiros de ponte de porta (mesmo em paredes com 2-3 células de espessura)
  const bridgeVisited = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const start = idx(r, c);
      if (!isBridge(r, c) || bridgeVisited[start]) continue;
      const comp: number[] = [start];
      bridgeVisited[start] = 1;
      let touchesInterior = false;
      for (let q = 0; q < comp.length; q += 1) {
        const cur = comp[q];
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (isInteriorWalkable(nr, nc)) touchesInterior = true;
          if (isBridge(nr, nc) && !bridgeVisited[idx(nr, nc)]) {
            bridgeVisited[idx(nr, nc)] = 1;
            comp.push(idx(nr, nc));
          }
        }
      }
      if (touchesInterior) {
        for (const ci of comp) cells[ci] = 'door';
      }
    }
  }

  // 6. Pequenos blocos escuros isolados dentro de cômodos -> móveis em vez de paredes
  const wallVisited = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const startIdx = idx(r, c);
      if (cells[startIdx] !== 'wall' || wallVisited[startIdx]) continue;
      const comp: number[] = [startIdx];
      wallVisited[startIdx] = 1;
      let touchesVoid = false;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;

      for (let q = 0; q < comp.length; q += 1) {
        const cur = comp[q];
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        minR = Math.min(minR, cr);
        maxR = Math.max(maxR, cr);
        minC = Math.min(minC, cc);
        maxC = Math.max(maxC, cc);
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (!inBounds(nr, nc)) {
            touchesVoid = true;
            continue;
          }
          const ni = idx(nr, nc);
          if (cells[ni] === 'void') touchesVoid = true;
          if (cells[ni] === 'wall' && !wallVisited[ni]) {
            wallVisited[ni] = 1;
            comp.push(ni);
          }
        }
      }

      const bw = maxC - minC + 1;
      const bh = maxR - minR + 1;
      if (!touchesVoid && comp.length <= 16 && Math.max(bw, bh) <= 5) {
        for (const ci of comp) {
          cells[ci] = 'floor';
          markerMask[ci] = 'dark_box';
        }
      }
    }
  }

  // 7. Segmentação de cômodos e corredores (componentes conectados de piso)
  const roomIdAt = new Int16Array(cols * rows).fill(-1);
  const rooms: FloorplanRoom[] = [];
  let roomSeq = 1;
  let corridorSeq = 1;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const startIdx = idx(r, c);
      if (cells[startIdx] !== 'floor' || roomIdAt[startIdx] >= 0) continue;

      const comp: number[] = [startIdx];
      const thisIdx = rooms.length;
      roomIdAt[startIdx] = thisIdx;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;

      for (let q = 0; q < comp.length; q += 1) {
        const cur = comp[q];
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        minR = Math.min(minR, cr);
        maxR = Math.max(maxR, cr);
        minC = Math.min(minC, cc);
        maxC = Math.max(maxC, cc);
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (!inBounds(nr, nc)) continue;
          const ni = idx(nr, nc);
          if (cells[ni] === 'floor' && roomIdAt[ni] < 0) {
            roomIdAt[ni] = thisIdx;
            comp.push(ni);
          }
        }
      }

      if (comp.length < 4) {
        for (const ci of comp) roomIdAt[ci] = -1;
        continue;
      }

      const wCells = maxC - minC + 1;
      const hCells = maxR - minR + 1;
      const bboxFillRatio = comp.length / Math.max(1, wCells * hCells);
      const aspect = Math.max(wCells, hCells) / Math.max(1, Math.min(wCells, hCells));
      const isNarrowCorridor =
        (bboxFillRatio < 0.68 && comp.length <= wCells * hCells * 0.72) ||
        (aspect >= 2.6 && Math.min(wCells, hCells) <= Math.max(7, Math.round(3.1 / metersPerCell)));

      const kind: FloorplanRoom['kind'] = isNarrowCorridor ? 'corridor' : 'room';
      if (kind === 'corridor') {
        for (const ci of comp) cells[ci] = 'corridor';
      }

      const bounds: FloorplanBoundsMeters = {
        minX: Number((-halfW + minC * metersPerCell).toFixed(3)),
        maxX: Number((-halfW + (maxC + 1) * metersPerCell).toFixed(3)),
        minZ: Number((-halfD + minR * metersPerCell).toFixed(3)),
        maxZ: Number((-halfD + (maxR + 1) * metersPerCell).toFixed(3)),
        centerX: Number((-halfW + ((minC + maxC + 1) / 2) * metersPerCell).toFixed(3)),
        centerZ: Number((-halfD + ((minR + maxR + 1) / 2) * metersPerCell).toFixed(3)),
        width: Number((wCells * metersPerCell).toFixed(3)),
        depth: Number((hCells * metersPerCell).toFixed(3)),
      };

      const label = kind === 'corridor' ? `Corredor ${corridorSeq++}` : `Cômodo ${roomSeq++}`;
      rooms.push({
        id: `room-${rooms.length + 1}`,
        label,
        kind,
        cellCount: comp.length,
        areaSqMeters: Number((comp.length * metersPerCell * metersPerCell).toFixed(2)),
        bounds,
        connectedRoomIds: [],
      });
    }
  }

  // 8. Vetorização de paredes e divisórias (mescla linhas paralelas espessas)
  const isBarrier = (r: number, c: number) => {
    if (!inBounds(r, c)) return false;
    const t = cells[idx(r, c)];
    return t === 'wall' || t === 'door' || t === 'window';
  };
  const isInteriorCell = (r: number, c: number) => {
    if (!inBounds(r, c)) return false;
    const t = cells[idx(r, c)];
    return t === 'floor' || t === 'corridor';
  };
  const isVoidCell = (r: number, c: number) => !inBounds(r, c) || cells[idx(r, c)] === 'void';

  const rawHorizontal: RawWallRun[] = [];
  for (let r = 0; r < rows; r += 1) {
    let c = 0;
    while (c < cols) {
      if (!isBarrier(r, c)) {
        c += 1;
        continue;
      }
      const start = c;
      while (c < cols && isBarrier(r, c)) c += 1;
      const end = c - 1;
      const runLen = end - start + 1;
      if (runLen >= 3) {
        let isVerticalCrossSection = runLen <= 3;
        if (isVerticalCrossSection) {
          for (let cc = start; cc <= end; cc += 1) {
            if (!isBarrier(r - 1, cc) || !isBarrier(r + 1, cc)) {
              isVerticalCrossSection = false;
              break;
            }
          }
        }
        if (!isVerticalCrossSection) {
          rawHorizontal.push({ orientation: 'horizontal', fixedIndex: r, minFixed: r, maxFixed: r, startIndex: start, endIndex: end, thicknessCells: 1 });
        }
      }
    }
  }

  const rawVertical: RawWallRun[] = [];
  for (let c = 0; c < cols; c += 1) {
    let r = 0;
    while (r < rows) {
      if (!isBarrier(r, c)) {
        r += 1;
        continue;
      }
      const start = r;
      while (r < rows && isBarrier(r, c)) r += 1;
      const end = r - 1;
      const runLen = end - start + 1;
      if (runLen >= 3) {
        let isHorizontalCrossSection = runLen <= 3;
        if (isHorizontalCrossSection) {
          for (let rr = start; rr <= end; rr += 1) {
            if (!isBarrier(rr, c - 1) || !isBarrier(rr, c + 1)) {
              isHorizontalCrossSection = false;
              break;
            }
          }
        }
        if (!isHorizontalCrossSection) {
          rawVertical.push({ orientation: 'vertical', fixedIndex: c, minFixed: c, maxFixed: c, startIndex: start, endIndex: end, thicknessCells: 1 });
        }
      }
    }
  }

  const mergedRuns = [
    ...mergeParallelWallRuns(rawHorizontal),
    ...mergeParallelWallRuns(rawVertical),
  ];

  const openings: FloorplanOpening[] = [];
  const walls: FloorplanWallSegment[] = [];
  let wallSeq = 1;
  let openingSeq = 1;

  const findRoomIdNear = (r: number, c: number): string | null => {
    for (let dist = 0; dist <= 2; dist += 1) {
      const candidates = dist === 0 ? [[r, c]] : [[r - dist, c], [r + dist, c], [r, c - dist], [r, c + dist]];
      for (const [dr, dc] of candidates) {
        if (inBounds(dr, dc) && roomIdAt[idx(dr, dc)] >= 0) {
          return rooms[roomIdAt[idx(dr, dc)]].id;
        }
      }
    }
    return null;
  };

  for (const run of mergedRuns) {
    const isHoriz = run.orientation === 'horizontal';
    const sideAIdx = run.minFixed - 1;
    const sideBIdx = run.maxFixed + 1;
    let sideATouchesVoid = false;
    let sideBTouchesVoid = false;
    let sideATouchesInterior = false;
    let sideBTouchesInterior = false;

    for (let k = run.startIndex; k <= run.endIndex; k += 1) {
      const aR = isHoriz ? sideAIdx : k;
      const aC = isHoriz ? k : sideAIdx;
      const bR = isHoriz ? sideBIdx : k;
      const bC = isHoriz ? k : sideBIdx;
      if (isVoidCell(aR, aC)) sideATouchesVoid = true;
      if (isVoidCell(bR, bC)) sideBTouchesVoid = true;
      if (isInteriorCell(aR, aC)) sideATouchesInterior = true;
      if (isInteriorCell(bR, bC)) sideBTouchesInterior = true;
    }

    const isPartition = sideATouchesInterior && sideBTouchesInterior;
    const isExterior = !isPartition && (sideATouchesVoid || sideBTouchesVoid);

    const wallId = `wall-${wallSeq++}`;
    const fixedCoordMeters = Number((isHoriz ? rowCenterToZ(run.fixedIndex) : colCenterToX(run.fixedIndex)).toFixed(3));
    const startMeters = Number((isHoriz ? -halfW + run.startIndex * metersPerCell : -halfD + run.startIndex * metersPerCell).toFixed(3));
    const endMeters = Number((isHoriz ? -halfW + (run.endIndex + 1) * metersPerCell : -halfD + (run.endIndex + 1) * metersPerCell).toFixed(3));
    const lengthMeters = Number((endMeters - startMeters).toFixed(3));
    const thicknessMeters = Number(clamp(run.thicknessCells * metersPerCell * 0.65, 0.16, 0.42).toFixed(3));

    const openingTypeAt = (kPos: number): 'door' | 'window' | null => {
      for (let f = run.minFixed; f <= run.maxFixed; f += 1) {
        const r = isHoriz ? f : kPos;
        const c = isHoriz ? kPos : f;
        if (!inBounds(r, c)) continue;
        const t = cells[idx(r, c)];
        if (t === 'window') return 'window';
        if (t === 'door') return 'door';
      }
      return null;
    };

    const wallOpenings: FloorplanOpening[] = [];
    let k = run.startIndex;
    while (k <= run.endIndex) {
      const cellType = openingTypeAt(k);
      if (!cellType) {
        k += 1;
        continue;
      }
      const opStart = k;
      while (k <= run.endIndex && openingTypeAt(k) === cellType) {
        k += 1;
      }
      const opEnd = k - 1;
      const midK = (opStart + opEnd) / 2;
      const centerX = Number((isHoriz ? colCenterToX(midK) : fixedCoordMeters).toFixed(3));
      const centerZ = Number((isHoriz ? fixedCoordMeters : rowCenterToZ(midK)).toFixed(3));
      const widthM = Number(Math.max(0.75, (opEnd - opStart + 1) * metersPerCell).toFixed(3));

      // Evita duplicar abertura já registrada próximo ao mesmo ponto
      const alreadyExists = openings.some(
        (existing) =>
          existing.kind === cellType &&
          Math.hypot(existing.centerX - centerX, existing.centerZ - centerZ) < Math.max(0.9, metersPerCell * 2),
      );
      if (alreadyExists) continue;

      const midInt = Math.round(midK);
      const roomA = findRoomIdNear(isHoriz ? sideAIdx : midInt, isHoriz ? midInt : sideAIdx);
      const roomB = findRoomIdNear(isHoriz ? sideBIdx : midInt, isHoriz ? midInt : sideBIdx);
      const connectedRoomIds = Array.from(new Set([roomA, roomB].filter((id): id is string => Boolean(id))));

      if (connectedRoomIds.length === 2) {
        const rA = rooms.find((rm) => rm.id === connectedRoomIds[0]);
        const rB = rooms.find((rm) => rm.id === connectedRoomIds[1]);
        if (rA && !rA.connectedRoomIds.includes(connectedRoomIds[1])) rA.connectedRoomIds.push(connectedRoomIds[1]);
        if (rB && !rB.connectedRoomIds.includes(connectedRoomIds[0])) rB.connectedRoomIds.push(connectedRoomIds[0]);
      }

      const opening: FloorplanOpening = {
        id: `opening-${openingSeq++}`,
        kind: cellType,
        orientation: run.orientation,
        centerX,
        centerZ,
        widthMeters: widthM,
        wallId,
        connectedRoomIds,
      };
      wallOpenings.push(opening);
      openings.push(opening);
    }

    walls.push({
      id: wallId,
      orientation: run.orientation,
      fixedCoordMeters,
      startMeters,
      endMeters,
      lengthMeters,
      thicknessMeters,
      isExterior,
      isPartition,
      openings: wallOpenings,
    });
  }

  // 9. Agrupa marcadores internos em objetos posicionados fielmente
  const markerVisited = new Uint8Array(cols * rows);
  const objects: FloorplanPlacedObject[] = [];
  let objSeq = 1;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const startIdx = idx(r, c);
      const mk = markerMask[startIdx];
      if (!mk || markerVisited[startIdx]) continue;
      if (cells[startIdx] !== 'floor' && cells[startIdx] !== 'corridor') continue;

      const comp: number[] = [startIdx];
      markerVisited[startIdx] = 1;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;

      for (let q = 0; q < comp.length; q += 1) {
        const cur = comp[q];
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        minR = Math.min(minR, cr);
        maxR = Math.max(maxR, cr);
        minC = Math.min(minC, cc);
        maxC = Math.max(maxC, cc);
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (!inBounds(nr, nc)) continue;
          const ni = idx(nr, nc);
          if (!markerVisited[ni] && markerMask[ni] === mk) {
            markerVisited[ni] = 1;
            comp.push(ni);
          }
        }
      }

      if (comp.length === 0) continue;
      const objW = (maxC - minC + 1) * metersPerCell;
      const objD = (maxR - minR + 1) * metersPerCell;
      const objX = Number((-halfW + ((minC + maxC + 1) / 2) * metersPerCell).toFixed(3));
      const objZ = Number((-halfD + ((minR + maxR + 1) / 2) * metersPerCell).toFixed(3));
      objects.push(mapMarkerToObject(mk, objW, objD, objX, objZ, `obj-${objSeq++}`));
    }
  }

  const occupiedCells = cells.filter((cell) => cell !== 'void').length;
  return {
    version: '1.0',
    sourceDimensions: { widthPx: width, heightPx: height },
    worldDimensions: { widthMeters, depthMeters, metersPerCell: Number(metersPerCell.toFixed(4)) },
    grid: { cols, rows, cells },
    rooms,
    walls,
    openings,
    objects,
    metrics: {
      roomCount: rooms.filter((rm) => rm.kind === 'room').length,
      corridorCount: rooms.filter((rm) => rm.kind === 'corridor').length,
      exteriorWallCount: walls.filter((w) => w.isExterior).length,
      partitionWallCount: walls.filter((w) => w.isPartition).length,
      doorCount: openings.filter((o) => o.kind === 'door').length,
      windowCount: openings.filter((o) => o.kind === 'window').length,
      objectCount: objects.length,
      coverageRatio: Number((occupiedCells / Math.max(1, cols * rows)).toFixed(3)),
    },
  };
}

export interface FloorplanFidelityExpectation {
  roomCount?: number;
  corridorCount?: number;
  minPartitionWalls?: number;
  minDoors?: number;
  minWindows?: number;
  exactObjectCount?: number;
  expectedAspectRatio?: number;
}

export interface FloorplanFidelityReport {
  roomCountMatch: boolean;
  corridorCountMatch: boolean;
  partitionMatch: boolean;
  doorMatch: boolean;
  windowMatch: boolean;
  objectCountMatch: boolean;
  aspectRatioError: number;
  overallScore: number;
}

export function evaluateFloorplanFidelity(
  ir: FloorplanIR,
  expected: FloorplanFidelityExpectation,
): FloorplanFidelityReport {
  const roomCountMatch = expected.roomCount === undefined || ir.metrics.roomCount === expected.roomCount;
  const corridorCountMatch = expected.corridorCount === undefined || ir.metrics.corridorCount === expected.corridorCount;
  const partitionMatch = expected.minPartitionWalls === undefined || ir.metrics.partitionWallCount >= expected.minPartitionWalls;
  const doorMatch = expected.minDoors === undefined || ir.metrics.doorCount >= expected.minDoors;
  const windowMatch = expected.minWindows === undefined || ir.metrics.windowCount >= expected.minWindows;
  const objectCountMatch = expected.exactObjectCount === undefined || ir.metrics.objectCount === expected.exactObjectCount;

  const actualAspect = ir.worldDimensions.widthMeters / Math.max(0.01, ir.worldDimensions.depthMeters);
  const aspectRatioError = expected.expectedAspectRatio
    ? Math.abs(actualAspect - expected.expectedAspectRatio) / expected.expectedAspectRatio
    : 0;

  const checks = [roomCountMatch, corridorCountMatch, partitionMatch, doorMatch, windowMatch, objectCountMatch, aspectRatioError <= 0.12];
  const passed = checks.filter(Boolean).length;
  return {
    roomCountMatch,
    corridorCountMatch,
    partitionMatch,
    doorMatch,
    windowMatch,
    objectCountMatch,
    aspectRatioError: Number(aspectRatioError.toFixed(4)),
    overallScore: Number((passed / checks.length).toFixed(3)),
  };
}

/** Cria rascunho sintético RGBA (útil para testes comparativos e presets de demonstração). */
function createBlankRgba(width: number, height: number): RgbaImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 250;
    data[i + 1] = 250;
    data[i + 2] = 248;
    data[i + 3] = 255;
  }
  return { width, height, data };
}

function fillRect(img: RgbaImageData, x: number, y: number, w: number, h: number, rgb: [number, number, number]) {
  const x0 = clamp(Math.round(x), 0, img.width);
  const y0 = clamp(Math.round(y), 0, img.height);
  const x1 = clamp(Math.round(x + w), 0, img.width);
  const y1 = clamp(Math.round(y + h), 0, img.height);
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      const i = (py * img.width + px) * 4;
      img.data[i] = rgb[0];
      img.data[i + 1] = rgb[1];
      img.data[i + 2] = rgb[2];
      img.data[i + 3] = 255;
    }
  }
}

export interface ReferenceSketchPreset {
  id: string;
  name: string;
  description: string;
  image: RgbaImageData;
  expected: FloorplanFidelityExpectation;
}

export function buildReferenceSketchPresets(): ReferenceSketchPreset[] {
  // 1. Sala única retangular (2:1) com janela norte (azul) e porta sul (vão aberto)
  const single = createBlankRgba(240, 120);
  fillRect(single, 20, 18, 200, 8, [20, 20, 20]); // norte
  fillRect(single, 20, 94, 200, 8, [20, 20, 20]); // sul
  fillRect(single, 20, 18, 8, 84, [20, 20, 20]); // oeste
  fillRect(single, 212, 18, 8, 84, [20, 20, 20]); // leste
  fillRect(single, 98, 18, 36, 8, [14, 165, 233]); // janela azul
  fillRect(single, 108, 94, 24, 8, [250, 250, 248]); // porta como vão aberto

  // 2. Dois cômodos divididos por divisória interna com porta
  const dual = createBlankRgba(240, 160);
  fillRect(dual, 20, 20, 200, 8, [20, 20, 20]);
  fillRect(dual, 20, 132, 200, 8, [20, 20, 20]);
  fillRect(dual, 20, 20, 8, 120, [20, 20, 20]);
  fillRect(dual, 212, 20, 8, 120, [20, 20, 20]);
  fillRect(dual, 116, 20, 8, 120, [20, 20, 20]); // divisória interna
  fillRect(dual, 116, 68, 8, 24, [180, 83, 9]); // porta âmbar na divisória
  fillRect(dual, 56, 132, 22, 8, [250, 250, 248]); // entrada sul aberta

  // 3. Corredor em L conectando 3 salas + 2 móveis coloridos (mesa vermelha + planta verde)
  const complex = createBlankRgba(280, 220);
  // Perímetro externo
  fillRect(complex, 20, 20, 240, 8, [20, 20, 20]); // topo
  fillRect(complex, 20, 192, 240, 8, [20, 20, 20]); // base
  fillRect(complex, 20, 20, 8, 180, [20, 20, 20]); // esq
  fillRect(complex, 252, 20, 8, 180, [20, 20, 20]); // dir
  // Sala 1 (esq: 28..100, 28..144) | Sala 2 (centro: 108..184, 28..144)
  fillRect(complex, 100, 20, 8, 132, [20, 20, 20]);
  fillRect(complex, 20, 144, 172, 8, [20, 20, 20]);
  // Divisória direita entre Sala 2 e asa direita (deixa aberto y=152..192 para formar corredor em L contínuo)
  fillRect(complex, 184, 20, 8, 132, [20, 20, 20]);
  // Sala 3 (topo-dir: 192..252, 28..104) separada do braço vertical inferior do corredor em L
  fillRect(complex, 184, 104, 76, 8, [20, 20, 20]);
  // Portas âmbar entre o corredor em L e as 3 salas
  fillRect(complex, 54, 144, 20, 8, [180, 83, 9]);
  fillRect(complex, 136, 144, 20, 8, [180, 83, 9]);
  fillRect(complex, 212, 104, 20, 8, [180, 83, 9]);
  // Porta de entrada no fundo e janela azul no topo
  fillRect(complex, 96, 192, 22, 8, [250, 250, 248]);
  fillRect(complex, 46, 20, 30, 8, [14, 165, 233]);
  // Dois objetos explícitos: mesa vermelha (Sala 1) e planta verde (Sala 3)
  fillRect(complex, 48, 60, 28, 18, [185, 28, 28]);
  fillRect(complex, 212, 54, 20, 20, [34, 150, 68]);

  return [
    {
      id: 'preset-single',
      name: 'Sala única (2:1) com porta e janela',
      description: 'Planta simples para validar proporção, abertura de porta e janela azul.',
      image: single,
      expected: { roomCount: 1, corridorCount: 0, minDoors: 1, minWindows: 1, exactObjectCount: 0, expectedAspectRatio: 2.0 },
    },
    {
      id: 'preset-dual',
      name: 'Dois cômodos com divisória',
      description: 'Dois ambientes separados por parede interna com porta de conexão.',
      image: dual,
      expected: { roomCount: 2, minPartitionWalls: 1, minDoors: 2, exactObjectCount: 0, expectedAspectRatio: 1.5 },
    },
    {
      id: 'preset-corridor',
      name: '3 cômodos + corredor em L + 2 objetos',
      description: 'Planta complexa com corredor em L, divisórias, portas, janela e 2 móveis marcados.',
      image: complex,
      expected: { roomCount: 3, corridorCount: 1, minPartitionWalls: 2, minDoors: 4, minWindows: 1, exactObjectCount: 2 },
    },
  ];
}

export async function extractFloorplanFromImageFile(
  file: File,
  options?: SketchAnalysisOptions,
): Promise<FloorplanIR> {
  if (typeof document === 'undefined') {
    throw new Error('Leitura de arquivos de imagem requer ambiente de navegador.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem do rascunho.'));
      el.src = objectUrl;
    });
    return extractFloorplanFromImageElement(img, options);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function extractFloorplanFromImageElement(
  img: HTMLImageElement,
  options?: SketchAnalysisOptions,
): FloorplanIR {
  const maxSide = 640;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || img.width || 1, img.naturalHeight || img.height || 1));
  const w = Math.max(16, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(16, Math.round((img.naturalHeight || img.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível para analisar o rascunho.');
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const raw = ctx.getImageData(0, 0, w, h);
  return extractFloorplanFromImageData({ width: raw.width, height: raw.height, data: raw.data }, options);
}

/** Gera prévia 2D nítida do `FloorplanIR` extraído para inspeção antes de aplicar no mapa 3D. */
export function renderFloorplanPreviewDataUrl(ir: FloorplanIR): string | null {
  if (typeof document === 'undefined') return null;
  const { cols, rows, cells } = ir.grid;
  const cellPx = Math.max(4, Math.min(10, Math.floor(320 / Math.max(cols, rows))));
  const canvas = document.createElement('canvas');
  canvas.width = cols * cellPx;
  canvas.height = rows * cellPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = cells[r * cols + c];
      ctx.fillStyle =
        cell === 'wall'
          ? '#0f172a'
          : cell === 'door'
            ? '#d97706'
            : cell === 'window'
              ? '#0ea5e9'
              : cell === 'corridor'
                ? '#64748b'
                : cell === 'floor'
                  ? '#cbd5e1'
                  : '#1e293b';
      ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
    }
  }

  for (const obj of ir.objects) {
    const cx = ((obj.x + ir.worldDimensions.widthMeters / 2) / ir.worldDimensions.widthMeters) * canvas.width;
    const cz = ((obj.z + ir.worldDimensions.depthMeters / 2) / ir.worldDimensions.depthMeters) * canvas.height;
    ctx.fillStyle = obj.sourceColor || '#ef4444';
    ctx.fillRect(cx - cellPx * 0.8, cz - cellPx * 0.8, cellPx * 1.6, cellPx * 1.6);
  }

  return canvas.toDataURL('image/png');
}
