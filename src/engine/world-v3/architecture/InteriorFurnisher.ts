import { createSeededRng, deriveSeed } from '../core/WorldSeed';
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
  basement: [
    { assetId: 'wine_barrel_01', role: 'cellar_barrel', scale: 1.0 },
    { assetId: 'wooden_crate_01', role: 'old_crate', scale: 1.0 },
  ],
  cellar: [
    { assetId: 'wine_barrel_01', role: 'wine_barrel_1', scale: 1.0 },
    { assetId: 'wine_barrel_01', role: 'wine_barrel_2', scale: 1.0 },
  ],
};

export function furnishRoom(seed: string, room: RoomDefinition): FurniturePlacement[] {
  const rng = createSeededRng(deriveSeed(seed, `furnish-${room.id}`));
  const rules = ROOM_RULES[room.type] ?? [{ assetId: 'WoodenTable_01', role: 'table', scale: 1.0 }];
  const placements: FurniturePlacement[] = [];

  const usableW = Math.max(1.2, room.bounds.width - 1.4);
  const usableD = Math.max(1.2, room.bounds.depth - 1.4);

  rules.forEach((rule, idx) => {
    const angle = (idx / Math.max(1, rules.length)) * Math.PI * 2;
    const rx = Math.cos(angle) * (usableW * 0.28) + (rng() - 0.5) * 0.4;
    const rz = Math.sin(angle) * (usableD * 0.28) + (rng() - 0.5) * 0.4;
    placements.push({
      id: `furn-${room.id}-${idx}`,
      assetId: rule.assetId,
      role: rule.role,
      position: {
        x: room.bounds.x + rx,
        y: 0,
        z: room.bounds.z + rz,
      },
      rotationY: rng() * Math.PI * 2,
      scale: rule.scale ?? 1.0,
    });
  });

  return placements;
}
