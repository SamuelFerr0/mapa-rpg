import type { SceneObject } from '@/types';
import type { CharacterVisualProfile } from '@/lib/character-visuals';

export interface LocalMap {
  id: string;
  name: string;
  objects: SceneObject[];
  updatedAt: string;
}

export interface LocalCampaign {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface LocalCharacter {
  id: string;
  name: string;
  archetype: string;
  description: string;
  visual?: CharacterVisualProfile;
  createdAt: string;
}

function readList<T>(key: string): T[] {
  try {
    const value = localStorage.getItem(key);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, value: T[]) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const localWorkspace = {
  maps: {
    list: () => readList<LocalMap>('forja.maps'),
    save: (map: LocalMap) => {
      const maps = readList<LocalMap>('forja.maps');
      const next = [map, ...maps.filter((item) => item.id !== map.id)];
      writeList('forja.maps', next);
      return next;
    },
    remove: (id: string) => {
      const next = readList<LocalMap>('forja.maps').filter((map) => map.id !== id);
      writeList('forja.maps', next);
      return next;
    },
  },
  campaigns: {
    list: () => readList<LocalCampaign>('forja.campaigns'),
    save: (campaign: LocalCampaign) => {
      const next = [campaign, ...readList<LocalCampaign>('forja.campaigns')];
      writeList('forja.campaigns', next);
      return next;
    },
  },
  characters: {
    list: () => readList<LocalCharacter>('forja.characters'),
    save: (character: LocalCharacter) => {
      const list = readList<LocalCharacter>('forja.characters');
      const next = [character, ...list.filter((item) => item.id !== character.id)];
      writeList('forja.characters', next);
      return next;
    },
    remove: (id: string) => {
      const next = readList<LocalCharacter>('forja.characters').filter((character) => character.id !== id);
      writeList('forja.characters', next);
      return next;
    },
  },
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function createLocalId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function ensureUuid(value?: string | null): string {
  return isUuid(value) ? value : createLocalId();
}
