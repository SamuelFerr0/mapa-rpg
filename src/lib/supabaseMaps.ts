import type { RealtimeChannel } from '@supabase/supabase-js';
import { ensureUuid } from '@/lib/localWorkspace';
import { ensureSupabaseUser, getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { SceneObject } from '@/types';

export interface SupabaseMap {
  id: string;
  owner_id: string;
  room_id?: string | null;
  name: string;
  description?: string | null;
  thumbnail_url?: string | null;
  version: number;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupabaseMapObject {
  id: string;
  map_id: string;
  kind: SceneObject['kind'];
  asset_id?: string | null;
  asset_name?: string | null;
  variant?: string | null;
  material?: string | null;
  color?: string | null;
  dimensions?: { x: number; y: number; z: number } | null;
  position_x: number;
  position_y: number;
  position_z: number;
  rotation_y: number;
  scale_x: number;
  scale_y: number;
  scale_z: number;
  created_at: string;
  updated_at: string;
}

type Position = { x: number; y: number; z: number };
type ObjectMoveListener = (objectId: string, position: Position) => void;
type MapChannelEntry = { channel: RealtimeChannel; ready: Promise<boolean> };

const mapChannels: Record<string, MapChannelEntry> = {};
const moveListeners: Record<string, Set<ObjectMoveListener>> = {};
let databaseChannelId = 0;

function toSceneObject(obj: SupabaseMapObject): SceneObject {
  return {
    id: obj.id,
    kind: obj.kind as SceneObject['kind'],
    assetId: obj.asset_id || undefined,
    assetName: obj.asset_name || undefined,
    variant: obj.variant || undefined,
    material: obj.material || undefined,
    color: obj.color || undefined,
    dimensions: obj.dimensions || undefined,
    position: { x: obj.position_x, y: obj.position_y, z: obj.position_z },
    rotationY: obj.rotation_y,
    scale: { x: obj.scale_x, y: obj.scale_y, z: obj.scale_z },
  };
}

function toSupabaseObject(mapId: string, obj: SceneObject): Omit<SupabaseMapObject, 'created_at' | 'updated_at'> {
  return {
    id: ensureUuid(obj.id),
    map_id: mapId,
    kind: obj.kind,
    asset_id: obj.assetId || null,
    asset_name: obj.assetName || null,
    variant: obj.variant || null,
    material: obj.material || null,
    color: obj.color || null,
    dimensions: obj.dimensions || null,
    position_x: obj.position.x,
    position_y: obj.position.y,
    position_z: obj.position.z,
    rotation_y: obj.rotationY,
    scale_x: obj.scale?.x ?? 1,
    scale_y: obj.scale?.y ?? 1,
    scale_z: obj.scale?.z ?? 1,
  };
}

function ensureMoveChannel(mapId: string): MapChannelEntry {
  const existing = mapChannels[mapId];
  if (existing) return existing;

  const supabase = getSupabase();
  const channel = supabase.channel(`map-live:${mapId}`, {
    config: { broadcast: { self: false } },
  });

  channel.on('broadcast', { event: 'message' }, (payload: any) => {
    const event = payload?.payload;
    if (event?.type !== 'object.move' || !event.payload) return;
    const { objectId, position } = event.payload;
    moveListeners[mapId]?.forEach((listener) => listener(objectId, position));
  });

  let setReady: (connected: boolean) => void = () => {};
  const ready = new Promise<boolean>((resolve) => {
    setReady = resolve;
  });
  const entry = { channel, ready };
  mapChannels[mapId] = entry;

  channel.subscribe((status, error) => {
    if (status === 'SUBSCRIBED') {
      setReady(true);
      return;
    }
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      setReady(false);
      if (status !== 'CLOSED') console.error(`Realtime do mapa ${mapId}: ${status}`, error);
    }
  });

  return entry;
}

function subscribeObjectMove(mapId: string, onMove: ObjectMoveListener) {
  if (!isSupabaseConfigured) return () => {};
  if (!moveListeners[mapId]) moveListeners[mapId] = new Set();
  moveListeners[mapId].add(onMove);
  ensureMoveChannel(mapId);

  return () => {
    moveListeners[mapId]?.delete(onMove);
  };
}

export const supabaseMaps = {
  async list(ownerId?: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    await ensureSupabaseUser();
    const supabase = getSupabase();
    let query = supabase.from('maps').select('*').order('updated_at', { ascending: false });
    if (ownerId) query = query.eq('owner_id', ownerId);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as SupabaseMap[];
  },

  async get(mapId: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    await ensureSupabaseUser();
    const supabase = getSupabase();
    const { data: map, error: mapError } = await supabase
      .from('maps')
      .select('*')
      .eq('id', mapId)
      .maybeSingle();
    if (mapError) throw mapError;
    if (!map) throw new Error('Mapa não encontrado na nuvem.');

    const { data: objects, error: objError } = await supabase
      .from('map_objects')
      .select('*')
      .eq('map_id', mapId)
      .order('created_at', { ascending: true });
    if (objError) throw objError;

    return {
      map: map as SupabaseMap,
      objects: (objects || []).map(toSceneObject),
    };
  },

  async save({ map, objects }: { map: Partial<SupabaseMap>; objects: SceneObject[] }) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    const ownerId = await ensureSupabaseUser();
    const supabase = getSupabase();

    const { data: savedMap, error: mapError } = await supabase
      .from('maps')
      .upsert({
        id: map.id,
        owner_id: ownerId,
        room_id: map.room_id || null,
        name: map.name,
        description: map.description || null,
        thumbnail_url: map.thumbnail_url || null,
        version: map.version || 1,
        is_public: map.is_public ?? false,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (mapError) throw mapError;

    if (savedMap.id) {
      const { error: deleteError } = await supabase.from('map_objects').delete().eq('map_id', savedMap.id);
      if (deleteError) throw deleteError;

      if (objects.length > 0) {
        const rows = objects.map((object) => toSupabaseObject(savedMap.id, object));
        let { error: objError } = await supabase.from('map_objects').insert(rows);

        // Compatibilidade enquanto a migração de estilos não foi executada.
        if (objError && (objError.code === 'PGRST204' || /variant|material|color|dimensions/.test(objError.message))) {
          const legacyRows = rows.map(({ variant, material, color, dimensions, ...legacy }) => legacy);
          const retry = await supabase.from('map_objects').insert(legacyRows);
          objError = retry.error;
        }
        if (objError) throw objError;
      }
    }

    return savedMap as SupabaseMap;
  },

  async remove(mapId: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    await ensureSupabaseUser();
    const supabase = getSupabase();
    const { error } = await supabase.from('maps').delete().eq('id', mapId);
    if (error) throw error;
  },

  subscribeToMap(mapId: string, onChange: (objects: SceneObject[]) => void, onMove?: ObjectMoveListener) {
    if (!isSupabaseConfigured) return () => {};
    const supabase = getSupabase();
    const channel = supabase.channel(`map-db:${mapId}:${++databaseChannelId}`);

    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'map_objects', filter: `map_id=eq.${mapId}` },
      async () => {
        const { data, error } = await supabase
          .from('map_objects')
          .select('*')
          .eq('map_id', mapId)
          .order('created_at', { ascending: true });
        if (error) {
          console.error(`Erro ao recarregar o mapa ${mapId}:`, error);
          return;
        }
        onChange((data || []).map(toSceneObject));
      }
    );

    const unsubscribeMove = onMove ? subscribeObjectMove(mapId, onMove) : undefined;
    channel.subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error(`Sincronização do mapa ${mapId}: ${status}`, error);
      }
    });

    return () => {
      unsubscribeMove?.();
      void supabase.removeChannel(channel);
    };
  },

  async broadcastObjectMove(mapId: string, objectId: string, position: Position) {
    if (!isSupabaseConfigured) return;
    await ensureSupabaseUser();
    const entry = ensureMoveChannel(mapId);
    if (!await entry.ready) throw new Error('Não foi possível conectar ao canal do mapa.');

    const response = await entry.channel.send({
      type: 'broadcast',
      event: 'message',
      payload: {
        type: 'object.move',
        payload: { objectId, position },
      },
    });
    if (response !== 'ok') throw new Error(`Falha ao transmitir movimento: ${response}`);
  },
};
