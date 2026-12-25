import { createSeededRng, deriveSeed } from '../core/WorldSeed';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import type { FurniturePlacement, RoomDefinition } from '../schemas/BuildingDefinition.schema';

interface RoomFurnishRule {
  assetId: string;
  role: string;
  scale?: number;
}

const ROOM_RULES: Record<string, RoomFurnishRule[]> = {
  forge_area: [
    { assetId: 'barrel_stove', role: 'forge_furnace', scale: 1.2 },
    { assetId: 'bench_vice_01', role: 'anvil_station', scale: 1.3 },
    { assetId: 'Lantern_01', role: 'warm_lighting', scale: 1.1 },
    { assetId: 'ammo_box', role: 'iron_stock', scale: 1.2 },
  ],
  workshop: [
    { assetId: 'metal_office_desk', role: 'workbench', scale: 1.0 },
    { assetId: 'adjustable_wrench', role: 'tool', scale: 1.4 },
    { assetId: 'bolt_cutters_01', role: 'tool', scale: 1.3 },
    { assetId: 'Barrel_01', role: 'quench_barrel', scale: 1.0 },
  ],
  storage: [
    { assetId: 'wooden_crate_01', role: 'coal_crate', scale: 1.0 },
    { assetId: 'Barrel_02', role: 'supply_barrel', scale: 1.0 },
    { assetId: 'Shelf_01', role: 'supply_shelf', scale: 1.0 },
  ],
  nave: [
    { assetId: 'WoodenChair_01', role: 'pew_left', scale: 1.0 },
    { assetId: 'WoodenChair_01', role: 'pew_right', scale: 1.0 },
    { assetId: 'Chandelier_01', role: 'nave_chandelier', scale: 1.2 },
  ],
  sanctuary: [
    { assetId: 'WoodenTable_01', role: 'altar', scale: 1.1 },
    { assetId: 'Chandelier_03', role: 'sanctuary_light', scale: 1.1 },
  ],
  sacristy: [
    { assetId: 'wooden_bookshelf_worn', role: 'tomes', scale: 1.0 },
    { assetId: 'GothicCabinet_01', role: 'vestments', scale: 1.0 },
  ],
  library: [
    { assetId: 'wooden_bookshelf_worn', role: 'bookshelf_1', scale: 1.0 },
    { assetId: 'wooden_bookshelf_worn', role: 'bookshelf_2', scale: 1.0 },
    { assetId: 'ArmChair_01', role: 'reading_chair', scale: 1.0 },
    { assetId: 'CoffeeTable_01', role: 'reading_table', scale: 1.0 },
  ],
  grand_hall: [
    { assetId: 'WoodenTable_01', role: 'banquet_table', scale: 1.2 },
    { assetId: 'Sofa_01', role: 'lounge_sofa', scale: 1.0 },
    { assetId: 'Chandelier_02', role: 'grand_chandelier', scale: 1.3 },
    { assetId: 'ClassicConsole_01', role: 'console', scale: 1.0 },
  ],
  hall: [
    { assetId: 'ClassicConsole_01', role: 'entry_console', scale: 1.0 },
    { assetId: 'Lantern_01', role: 'entry_lantern', scale: 1.0 },
  ],
  kitchen: [
    { assetId: 'WoodenTable_01', role: 'prep_table', scale: 1.0 },
    { assetId: 'Shelf_01', role: 'pantry_shelf', scale: 1.0 },
    { assetId: 'Barrel_03', role: 'water_barrel', scale: 1.0 },
    { assetId: 'CheeseBox_01', role: 'provisions', scale: 1.0 },
  ],
  bedroom: [
    { assetId: 'GothicBed_01', role: 'bed', scale: 1.0 },
    { assetId: 'ClassicNightstand_01', role: 'nightstand', scale: 1.0 },
    { assetId: 'GothicCabinet_01', role: 'wardrobe', scale: 1.0 },
  ],
  living_room: [
    { assetId: 'Sofa_01', role: 'sofa', scale: 1.0 },
    { assetId: 'CoffeeTable_01', role: 'coffee_table', scale: 1.0 },
    { assetId: 'ArmChair_01', role: 'armchair', scale: 1.0 },
  ],
  lab: [
    { assetId: 'proc:lab_bench', role: 'lab_bench_1', scale: 1.0 },
    { assetId: 'proc:lab_bench', role: 'lab_bench_2', scale: 1.0 },
    { assetId: 'proc:flask_shelf', role: 'reagent_shelf', scale: 1.0 },
    { assetId: 'proc:glass_tank', role: 'bio_tank', scale: 1.0 },
    { assetId: 'proc:monitor_desk', role: 'monitor_station', scale: 1.0 },
    { assetId: 'proc:metal_cabinet', role: 'equipment_cabinet', scale: 1.0 },
  ],
  sample_room: [
    { assetId: 'proc:flask_shelf', role: 'sample_shelf_1', scale: 1.0 },
    { assetId: 'proc:flask_shelf', role: 'sample_shelf_2', scale: 1.0 },
    { assetId: 'proc:monitor_desk', role: 'analysis_desk', scale: 1.0 },
    { assetId: 'proc:metal_cabinet', role: 'sample_cabinet', scale: 1.0 },
  ],
  cold_room: [
    { assetId: 'proc:metal_cabinet', role: 'cold_shelf_1', scale: 1.0 },
    { assetId: 'proc:glass_tank', role: 'cryo_tank', scale: 1.0 },
    { assetId: 'proc:wall_pipe', role: 'coolant_pipe', scale: 1.0 },
  ],
  reception: [
    { assetId: 'proc:office_desk', role: 'reception_desk', scale: 1.0 },
    { assetId: 'WoodenChair_01', role: 'waiting_chair', scale: 1.0 },
    { assetId: 'proc:metal_cabinet', role: 'records', scale: 1.0 },
  ],
  exam_room: [
    { assetId: 'proc:gurney', role: 'exam_gurney', scale: 1.0 },
    { assetId: 'proc:lab_bench', role: 'medical_bench', scale: 1.0 },
    { assetId: 'proc:flask_shelf', role: 'medicine_shelf', scale: 1.0 },
  ],
  cell: [
    { assetId: 'proc:cell_bars', role: 'cell_bars', scale: 1.0 },
    { assetId: 'WoodenChair_01', role: 'stool', scale: 0.9 },
  ],
  office_floor: [
    { assetId: 'proc:office_desk', role: 'desk_1', scale: 1.0 },
    { assetId: 'proc:monitor_desk', role: 'desk_2', scale: 1.0 },
    { assetId: 'proc:metal_cabinet', role: 'filing_cabinet', scale: 1.0 },
  ],
  manager_office: [
    { assetId: 'proc:office_desk', role: 'manager_desk', scale: 1.1 },
    { assetId: 'proc:bookshelf', role: 'bookshelf', scale: 1.0 },
    { assetId: 'ArmChair_01', role: 'chair', scale: 1.0 },
  ],
  shop_floor: [
    { assetId: 'proc:office_desk', role: 'counter', scale: 1.0 },
    { assetId: 'proc:bookshelf', role: 'display_shelf', scale: 1.0 },
    { assetId: 'wooden_crate_01', role: 'goods', scale: 1.0 },
  ],
  basement: [
    { assetId: 'wine_barrel_01', role: 'cellar_barrel', scale: 1.0 },
    { assetId: 'wooden_crate_01', role: 'old_crate', scale: 1.0 },
  ],
  cellar: [
    { assetId: 'wine_barrel_01', role: 'wine_barrel_1', scale: 1.0 },
    { assetId: 'wine_barrel_01', role: 'wine_barrel_2', scale: 1.0 },
  ],
};

/**
 * Posiciona a mobília ENCOSTADA nas paredes, de frente para o centro da sala, longe do meio das paredes
 * (onde ficam as portas). Luminárias de teto ficam no centro, penduradas.
 */
export function furnishRoom(seed: string, room: RoomDefinition): FurniturePlacement[] {
  const rng = createSeededRng(deriveSeed(seed, `furnish-${room.id}`));
  const rules = ROOM_RULES[room.type] ?? [{ assetId: 'WoodenTable_01', role: 'table', scale: 1.0 }];
  const placements: FurniturePlacement[] = [];

  const hw = room.bounds.width / 2;
  const hd = room.bounds.depth / 2;
  const inset = 0.75;
  const spanX = Math.max(0, room.bounds.width - inset * 2 - 1.0);
  const spanZ = Math.max(0, room.bounds.depth - inset * 2 - 1.0);

  const sides: Array<'n' | 'e' | 's' | 'w'> = ['n', 'e', 's', 'w'];
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }

  let wallIdx = 0;
  rules.forEach((rule, idx) => {
    const meta = ASSET_REGISTRY[rule.assetId];
    const scale = rule.scale ?? 1.0;
    const isCeiling = meta?.category === 'lighting' && (meta.tags.includes('chandelier') || meta.tags.includes('lantern'));

    let x = room.bounds.x;
    let z = room.bounds.z;
    let y = 0;
    let rotationY = rng() * Math.PI * 2;

    if (isCeiling && meta?.tags.includes('chandelier')) {
      // pendurado no centro, perto do teto
      y = Math.max(0, room.height - 0.25 - meta.dimensions.height * scale);
    } else {
      const side = sides[wallIdx % 4];
      const slot = Math.floor(wallIdx / 4);
      wallIdx++;
      // longe do centro da parede (portas); alterna os lados e avança com o número de peças na mesma parede
      const sign = slot % 2 === 0 ? 1 : -1;
      const t = sign * (0.24 + 0.1 * Math.floor(slot / 2) + rng() * 0.08);
      if (side === 'n') {
        x += t * spanX;
        z -= hd - inset;
      } else if (side === 's') {
        x += t * spanX;
        z += hd - inset;
      } else if (side === 'e') {
        z += t * spanZ;
        x += hw - inset;
      } else {
        z += t * spanZ;
        x -= hw - inset;
      }
      // de frente para o centro da sala
      rotationY = Math.atan2(room.bounds.x - x, room.bounds.z - z) + (rng() - 0.5) * 0.12;
    }

    placements.push({
      id: `furn-${room.id}-${idx}`,
      assetId: rule.assetId,
      role: rule.role,
      position: { x, y, z },
      rotationY,
      scale,
    });
  });

  return placements;
}
