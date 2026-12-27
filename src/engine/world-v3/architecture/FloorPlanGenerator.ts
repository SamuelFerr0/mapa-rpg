import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import type {
  FloorDefinition,
  RoomDefinition,
  RoomType,
  StairDefinition,
} from '../schemas/BuildingDefinition.schema';
import type { ArchitecturalStyle, BuildingFunction } from '../schemas/WorldBrief.schema';
import { getStyleProfile } from './ArchitecturalStyles';

interface RoomSpec {
  name: string;
  type: RoomType;
  weight: number;
}

function getRoomProgram(fn: BuildingFunction, floorIndex: number): RoomSpec[] {
  if (floorIndex === -1) {
    return [
      { name: 'Porão Principal', type: 'basement', weight: 2 },
      { name: 'Adega & Depósito', type: 'cellar', weight: 1.5 },
      { name: 'Passagem Subterrânea', type: 'corridor', weight: 1 },
    ];
  }

  switch (fn) {
    case 'smithy':
      return [
        { name: 'Área da Fornalha', type: 'forge_area', weight: 2.2 },
        { name: 'Oficina de Forja', type: 'workshop', weight: 2.0 },
        { name: 'Depósito de Ferro e Carvão', type: 'storage', weight: 1.4 },
      ];
    case 'church':
      return floorIndex === 0
        ? [
            { name: 'Nave Principal', type: 'nave', weight: 3.0 },
            { name: 'Presbitério & Altar', type: 'sanctuary', weight: 1.8 },
            { name: 'Sacristia', type: 'sacristy', weight: 1.2 },
          ]
        : [{ name: 'Galeria do Campanário', type: 'hall', weight: 1.5 }];
    case 'mansion':
      if (floorIndex === 0) {
        return [
          { name: 'Hall de Entrada', type: 'hall', weight: 1.6 },
          { name: 'Salão Nobre', type: 'grand_hall', weight: 2.5 },
          { name: 'Biblioteca', type: 'library', weight: 1.8 },
          { name: 'Cozinha', type: 'kitchen', weight: 1.5 },
          { name: 'Sala de Estar', type: 'living_room', weight: 1.6 },
          { name: 'Corredor Sul', type: 'corridor', weight: 1.0 },
        ];
      }
      return [
        { name: 'Corredor Superior', type: 'corridor', weight: 1.1 },
        { name: 'Suíte Principal', type: 'bedroom', weight: 1.8 },
        { name: 'Quarto de Hóspedes 1', type: 'bedroom', weight: 1.4 },
        { name: 'Quarto de Hóspedes 2', type: 'bedroom', weight: 1.4 },
        { name: 'Banho Nobre', type: 'bathroom', weight: 1.0 },
        { name: 'Sala de Estudos', type: 'library', weight: 1.3 },
      ];
    case 'tavern':
      return floorIndex === 0
        ? [
            { name: 'Salão da Taverna', type: 'grand_hall', weight: 2.5 },
            { name: 'Cozinha', type: 'kitchen', weight: 1.4 },
            { name: 'Despensa', type: 'storage', weight: 1.0 },
          ]
        : [
            { name: 'Corredor dos Quartos', type: 'corridor', weight: 1.0 },
            { name: 'Quarto 1', type: 'bedroom', weight: 1.2 },
            { name: 'Quarto 2', type: 'bedroom', weight: 1.2 },
          ];
    case 'shop':
      return floorIndex === 0
        ? [
            { name: 'Salão da Loja', type: 'shop_floor', weight: 2.4 },
            { name: 'Estoque', type: 'storage', weight: 1.4 },
          ]
        : [
            { name: 'Dormitório do Mercador', type: 'bedroom', weight: 1.6 },
            { name: 'Escritório', type: 'manager_office', weight: 1.4 },
          ];
    case 'guardhouse':
      return floorIndex === 0
        ? [
            { name: 'Corpo da Guarda', type: 'reception', weight: 2.0 },
            { name: 'Cela', type: 'cell', weight: 1.5 },
            { name: 'Armaria', type: 'storage', weight: 1.3 },
          ]
        : [
            { name: 'Sala do Capitão', type: 'manager_office', weight: 1.6 },
            { name: 'Alojamento', type: 'bedroom', weight: 1.6 },
          ];
    case 'tower':
      return floorIndex === 0
        ? [
            { name: 'Base da Torre', type: 'hall', weight: 2.0 },
            { name: 'Depósito', type: 'storage', weight: 1.4 },
          ]
        : [{ name: `Andar da Vigia ${floorIndex}`, type: 'hall', weight: 2.0 }];
    case 'warehouse':
      return [
        { name: 'Galpão Principal', type: 'storage', weight: 2.8 },
        { name: 'Área de Carga', type: 'storage', weight: 1.8 },
        { name: 'Escritório de Registro', type: 'office_floor', weight: 1.2 },
      ];
    case 'clinic':
      return [
        { name: 'Recepção', type: 'reception', weight: 1.6 },
        { name: 'Consultório', type: 'exam_room', weight: 2.0 },
        { name: 'Farmácia & Estoque', type: 'storage', weight: 1.2 },
      ];
    case 'prison':
      return [
        { name: 'Guarita', type: 'reception', weight: 1.5 },
        { name: 'Cela 1', type: 'cell', weight: 1.4 },
        { name: 'Cela 2', type: 'cell', weight: 1.4 },
      ];
    case 'office':
      return floorIndex === 0
        ? [
            { name: 'Recepção', type: 'reception', weight: 1.5 },
            { name: 'Salão de Trabalho', type: 'office_floor', weight: 2.4 },
          ]
        : [{ name: 'Sala da Direção', type: 'manager_office', weight: 2.0 }];
    case 'laboratory':
      return [
        { name: 'Laboratório Principal', type: 'lab', weight: 2.6 },
        { name: 'Sala de Amostras', type: 'sample_room', weight: 1.5 },
        { name: 'Depósito', type: 'storage', weight: 1.2 },
        { name: 'Câmara Fria', type: 'cold_room', weight: 1.1 },
      ];
    case 'rural_house':
    default:
      return [
        { name: 'Sala Comum', type: 'living_room', weight: 1.8 },
        { name: 'Cozinha', type: 'kitchen', weight: 1.2 },
        { name: 'Dormitório', type: 'bedroom', weight: 1.4 },
      ];
  }
}

export function generateFloorPlans(
  seed: string,
  buildingId: string,
  fn: BuildingFunction,
  style: ArchitecturalStyle,
  footprintWidth: number,
  footprintDepth: number,
  floorCount: number,
  hasBasement: boolean,
): FloorDefinition[] {
  const rng = createSeededRng(deriveSeed(seed, `floorplan-${buildingId}`));
  const styleProfile = getStyleProfile(style);
  const floors: FloorDefinition[] = [];

  const floorIndices: number[] = [];
  if (hasBasement) floorIndices.push(-1);
  for (let i = 0; i < floorCount; i++) floorIndices.push(i);

  for (const floorIndex of floorIndices) {
    const program = getRoomProgram(fn, floorIndex);
    const elevationY = floorIndex * styleProfile.floorHeight;
    const rooms: RoomDefinition[] = [];

    // Partition footprint into connected rooms using a 2-row strip layout
    const topCount = Math.ceil(program.length / 2);
    const bottomCount = program.length - topCount;
    const rowDepthTop = bottomCount > 0 ? footprintDepth * 0.52 : footprintDepth;
    const rowDepthBottom = footprintDepth - rowDepthTop;

    const placeRow = (specs: RoomSpec[], zStart: number, depth: number, rowOffset: number) => {
      const totalWeight = specs.reduce((acc, s) => acc + s.weight, 0);
      let cursorX = -footprintWidth / 2;
      specs.forEach((spec, idx) => {
        const w = (spec.weight / totalWeight) * footprintWidth;
        const roomId = `${buildingId}-f${floorIndex}-r${rowOffset + idx}`;
        rooms.push({
          id: roomId,
          name: spec.name,
          type: spec.type,
          floorIndex,
          bounds: {
            x: cursorX + w / 2,
            z: zStart + depth / 2,
            width: Math.max(2.6, w),
            depth: Math.max(2.6, depth),
          },
          height: styleProfile.floorHeight,
          connectedRoomIds: [],
          openings: [],
          furniture: [],
          floorMaterial: styleProfile.floorMaterial,
          wallMaterial: styleProfile.wallMaterial,
        });
        cursorX += w;
      });
    };

    placeRow(program.slice(0, topCount), -footprintDepth / 2, rowDepthTop, 0);
    if (bottomCount > 0) {
      placeRow(program.slice(topCount), -footprintDepth / 2 + rowDepthTop, rowDepthBottom, topCount);
    }

    // Build connectivity graph & doors between adjacent rooms
    for (let i = 0; i < rooms.length - 1; i++) {
      const a = rooms[i];
      const b = rooms[i + 1];
      a.connectedRoomIds.push(b.id);
      b.connectedRoomIds.push(a.id);
      a.openings.push({
        id: `door-${a.id}-${b.id}`,
        kind: 'door',
        wallSide: 'east',
        offsetAlongWall: 0,
        width: 1.1,
        height: 2.2,
        sillHeight: 0,
        connectsToRoomId: b.id,
      });
    }

    // Main exterior entrance on ground floor
    if (floorIndex === 0 && rooms.length > 0) {
      rooms[0].openings.push({
        id: `entrance-${buildingId}`,
        kind: 'door',
        wallSide: 'south',
        offsetAlongWall: 0,
        width: 1.4,
        height: 2.4,
        sillHeight: 0,
      });
    }

    // Windows on exterior-facing rooms
    rooms.forEach((r, idx) => {
      if (r.type !== 'basement' && r.type !== 'cellar' && rng() > 0.25) {
        r.openings.push({
          id: `win-${r.id}-${idx}`,
          kind: 'window',
          wallSide: idx % 2 === 0 ? 'north' : 'south',
          offsetAlongWall: 0,
          width: 1.1,
          height: 1.3,
          sillHeight: 0.9,
        });
      }
    });

    // Stairs connecting to next floor
    const stairs: StairDefinition[] = [];
    if (floorIndex < floorCount - 1) {
      stairs.push({
        id: `stair-${buildingId}-${floorIndex}`,
        fromFloor: floorIndex,
        toFloor: floorIndex + 1,
        position: {
          x: -footprintWidth * 0.25,
          y: elevationY,
          z: 0,
        },
        rotationY: 0,
        width: 1.6,
        depth: 3.2,
        height: styleProfile.floorHeight,
        steps: 12,
      });
    }

    floors.push({
      floorIndex,
      elevationY,
      height: styleProfile.floorHeight,
      rooms,
      stairs,
    });
  }

  return floors;
}
