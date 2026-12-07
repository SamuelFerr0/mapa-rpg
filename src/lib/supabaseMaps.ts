import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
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

function toSceneObject(obj: SupabaseMapObject): SceneObject {
  return {
    id: obj.id,
    kind: obj.kind as SceneObject['kind'],
    assetId: obj.asset_id || undefined,
    assetName: obj.asset_name || undefined,
    position: { x: obj.position_x, y: obj.position_y, z: obj.position_z },
    rotationY: obj.rotation_y,
    scale: { x: obj.scale_x, y: obj.scale_y, z: obj.scale_z },
  };
}

function toSupabaseObject(mapId: string, obj: SceneObject): Omit<SupabaseMapObject, 'id' | 'created_at' | 'updated_at'> {
  return {
    map_id: mapId,
    kind: obj.kind,
    asset_id: obj.assetId || null,
    asset_name: obj.assetName || null,
    position_x: obj.position.x,
    position_y: obj.position.y,
    position_z: obj.position.z,
    rotation_y: obj.rotationY,
    scale_x: obj.scale?.x ?? 1,
    scale_y: obj.scale?.y ?? 1,
    scale_z: obj.scale?.z ?? 1,
  };
}

let mapChannels: Record<string, any> = {};

export const supabaseMaps = {
  async list(ownerId?: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    const supabase = getSupabase();
    let query = supabase.from('maps').select('*').order('updated_at', { ascending: false });
    if (ownerId) query = query.eq('owner_id', ownerId);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as SupabaseMap[];
  },

  async get(mapId: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    const supabase = getSupabase();
    const { data: map, error: mapError } = await supabase
      .from('maps')
      .select('*')
      .eq('id', mapId)
      .single();
    if (mapError) throw mapError;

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
    const supabase = getSupabase();

    const { data: savedMap, error: mapError } = await supabase
      .from('maps')
      .upsert({
        id: map.id,
        owner_id: map.owner_id,
        room_id: map.room_id || null,
        name: map.name,
        description: map.description || null,
        thumbnail_url: map.thumbnail_url || null,
        version: map.version || 1,
        is_public: map.is_public || false,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (mapError) throw mapError;

    if (savedMap.id) {
      await supabase.from('map_objects').delete().eq('map_id', savedMap.id);
      if (objects.length > 0) {
        const { error: objError } = await supabase
          .from('map_objects')
          .insert(objects.map((o) => toSupabaseObject(savedMap.id, o)));
        if (objError) throw objError;
      }
    }

    return savedMap as SupabaseMap;
  },

  async remove(mapId: string) {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado');
    const supabase = getSupabase();
    const { error } = await supabase.from('maps').delete().eq('id', mapId);
    if (error) throw error;
  },

  subscribeToMap(mapId: string, onChange: (objects: SceneObject[]) => void) {
    if (!isSupabaseConfigured) return () => {};
    const supabase = getSupabase();
    const channel = supabase.channel(`map:${mapId}`);

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'map_objects', filter: `map_id=eq.${mapId}` },
        async () => {
          const { data } = await supabase
            .from('map_objects')
            .select('*')
            .eq('map_id', mapId)
            .order('created_at', { ascending: true });
          if (data) onChange((data || []).map(toSceneObject));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  broadcastObjectMove(mapId: string, objectId: string, position: { x: number; y: number; z: number }) {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabase();
    if (!mapChannels[mapId]) {
      mapChannels[mapId] = supabase.channel(`map:${mapId}`).subscribe();
    }
    mapChannels[mapId].send({
      type: 'broadcast',
      event: 'message',
      payload: {
        type: 'object.move',
        payload: { objectId, position },
      },
    });
  },

  subscribeObjectMove(mapId: string, onMove: (objectId: string, position: { x: number; y: number; z: number }) => void) {
    if (!isSupabaseConfigured) return () => {};
    const supabase = getSupabase();
    if (!mapChannels[mapId]) {
      mapChannels[mapId] = supabase.channel(`map:${mapId}`).subscribe();
    }
    mapChannels[mapId].on('broadcast', { event: 'message' }, (payload: any) => {
      const event = payload?.payload;
      if (event?.type === 'object.move' && event.payload) {
        onMove(event.payload.objectId, event.payload.position);
      }
    });

    return () => {
      // não remove o canal pois pode ser compartilhado
    };
  },
};
