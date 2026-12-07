import type { SceneObject } from '@/types';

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
      const next = [character, ...readList<LocalCharacter>('forja.characters')];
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

export function createLocalId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
