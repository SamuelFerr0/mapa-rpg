export type Role = 'master' | 'player';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatar_url?: string | null;
  role: Role;
  created_at: string;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  master_id: string;
  map_id?: string | null;
  is_active: boolean;
  max_players?: number | null;
  created_at: string;
  updated_at: string;
}

export interface RoomMember {
  id: string;
  room_id: string;
  user_id: string;
  role: Role;
  joined_at: string;
  character_id?: string | null;
  is_online: boolean;
}

export type SceneObjectKind = 'wall' | 'door' | 'window' | 'floor' | 'ceiling' | 'furniture' | 'light' | 'vegetation' | 'npc' | 'asset' | 'wall_module' | 'door_module' | 'window_module' | 'floor_module' | 'ceiling_module';

export interface SceneObject {
  id: string;
  kind: SceneObjectKind;
  label?: string;
  open?: boolean;
  locked?: boolean;
  spriteUrl?: string;
  assetId?: string;
  assetName?: string;
  variant?: string;
  material?: string;
  color?: string;
  dimensions?: { x: number; y: number; z: number };
  /** Runtime-only object URL. The GLB blob itself is persisted in IndexedDB. */
  assetUrl?: string;
  scale?: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
  rotationY: number;
}

export interface MapScenario {
  id: string;
  room_id?: string | null;
  owner_id: string;
  name: string;
  description?: string | null;
  thumbnail_url?: string | null;
  scene_data: any;
  version: number;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface Character {
  id: string;
  room_id?: string | null;
  owner_id: string;
  name: string;
  description?: string | null;
  portrait_url?: string | null;
  model_url?: string | null;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  attributes: Record<string, number | string>;
  inventory: any[];
  health?: number | null;
  max_health?: number | null;
  is_npc: boolean;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  room_id: string;
  user_id: string;
  user_name: string;
  user_role: Role;
  content: string;
  type: 'text' | 'system' | 'dice';
  dice_result?: any | null;
  created_at: string;
}

export interface DiceRoll {
  id: string;
  room_id: string;
  user_id: string;
  user_name: string;
  formula: string;
  dice_type: string;
  quantity: number;
  modifier: number;
  rolls: number[];
  total: number;
  advantage?: boolean;
  disadvantage?: boolean;
  kept_highest?: number | null;
  kept_lowest?: number | null;
  created_at: string;
}

export interface PresenceState {
  user_id: string;
  user_name: string;
  user_role: Role;
  character_id?: string | null;
  position?: { x: number; y: number; z: number };
  is_master_editing: boolean;
  joined_at: string;
}

export type SocketEvent =
  | { type: 'character.move'; payload: { characterId: string; position: { x: number; y: number; z: number }; rotation?: { x: number; y: number; z: number } } }
  | { type: 'object.add'; payload: any }
  | { type: 'object.move'; payload: { objectId: string; position: { x: number; y: number; z: number } } }
  | { type: 'object.remove'; payload: { objectId: string } }
  | { type: 'door.toggle'; payload: { objectId: string; open: boolean } }
  | { type: 'light.change'; payload: any }
  | { type: 'map.update'; payload: any }
  | { type: 'dice.roll'; payload: DiceRoll }
  | { type: 'chat.message'; payload: Message }
  | { type: 'ping'; payload: { ts: number } };
