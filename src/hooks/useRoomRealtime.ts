import { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useRef, useState, useCallback } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { PresenceState, SocketEvent } from '@/types';

let channels: Record<string, RealtimeChannel> = {};

export function getChannel(roomId: string): RealtimeChannel | null {
  if (!isSupabaseConfigured) return null;
  if (!channels[roomId]) {
    const supabase = getSupabase();
    channels[roomId] = supabase.channel(`room:${roomId}`);
  }
  return channels[roomId];
}

export function removeChannel(roomId: string) {
  if (channels[roomId]) {
    channels[roomId].unsubscribe();
    delete channels[roomId];
  }
}

export function useRoomRealtime(
  roomId: string,
  myPresence: PresenceState,
  onEvent: (event: SocketEvent) => void,
  onPresenceChange: (presences: Record<string, PresenceState[]>) => void
) {
  const supabase = getSupabase();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [connected, setConnected] = useState(false);
  const [memberCount, setMemberCount] = useState(0);

  const handleEvent = useCallback(
    (payload: any) => {
      try {
        const event = payload as SocketEvent;
        onEvent(event);
      } catch (e) {
        console.warn('Evento malformado ignorado:', e);
      }
    },
    [onEvent]
  );

  const handlePresence = useCallback(
    (newPresences: Record<string, any[]>, leaves: any[]) => {
      const presences: Record<string, PresenceState[]> = {};
      Object.entries(newPresences).forEach(([key, arr]) => {
        presences[key] = arr.map((a) => ({
          user_id: a.user_id,
          user_name: a.user_name,
          user_role: a.user_role || 'player',
          character_id: a.character_id,
          position: a.position,
          is_master_editing: a.is_master_editing,
          joined_at: a.joined_at,
        } as PresenceState));
      });
      onPresenceChange(presences);
      const all = Object.values(newPresences).flat();
      setMemberCount(all.length);
    },
    [onPresenceChange]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !roomId) {
      setConnected(false);
      return;
    }

    const channel = getChannel(roomId);
    if (!channel) return;
    channelRef.current = channel;

    ;(channel as any)
      .on('broadcast', { event: 'message' }, handleEvent)
      .on('presence', { event: 'sync' }, handlePresence)
      .on('presence', { event: 'join' }, handlePresence)
      .on('presence', { event: 'leave' }, handlePresence)
      .subscribe((status: any) => {
        setConnected(status === 'SUBSCRIBED');
      });

    const track = async () => {
      await channel.track(myPresence);
    };
    track();

    return () => {
      channel.untrack(myPresence).catch(() => {});
      channelRef.current = null;
      setConnected(false);
    };
  }, [roomId, JSON.stringify(myPresence)]);

  const sendEvent = useCallback(
    (event: SocketEvent) => {
      if (!channelRef.current) return;
      channelRef.current.send({
        type: 'broadcast',
        event: 'message',
        payload: event,
      });
    },
    []
  );

  const updatePresence = useCallback(
    (partial: Partial<PresenceState>) => {
      if (!channelRef.current) return;
      const next = { ...myPresence, ...partial };
      channelRef.current.track(next);
    },
    [channelRef.current, myPresence]
  );

  return { connected, memberCount, sendEvent, updatePresence, channel: channelRef.current };
}

export async function sendRoomEvent(roomId: string, event: SocketEvent) {
  const channel = getChannel(roomId);
  if (!channel) throw new Error('Canal não disponível. Configure o Supabase.');
  await channel.send({
    type: 'broadcast',
    event: 'message',
    payload: event,
  });
}

export async function joinRoomPresence(roomId: string, presence: PresenceState) {
  const channel = getChannel(roomId);
  if (!channel) throw new Error('Canal não disponível.');
  await channel.track(presence);
  return channel;
}
