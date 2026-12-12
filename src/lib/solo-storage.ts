import { localWorkspace } from '@/lib/localWorkspace';
import { createSoloCampaign } from '@/lib/solo-engine';
import type { SoloCampaign } from '@/lib/solo-engine';

const STORAGE_KEY = 'forja.solo.campaign.v1';

export interface SoloCampaignStore {
  load: () => SoloCampaign;
  save: (campaign: SoloCampaign) => boolean;
}

/**
 * Persistência local-first da campanha. A interface permite adicionar uma
 * implementação remota no futuro sem trocar a lógica do modo solo.
 */
export const soloCampaignStore: SoloCampaignStore = {
  load() {
    const fallback = createSoloCampaign();
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return fallback;
      const parsed = JSON.parse(stored) as Partial<SoloCampaign>;
      if (!parsed || !Array.isArray(parsed.messages) || !parsed.character) return fallback;

      const storedMap = parsed.map && Array.isArray(parsed.map.objects) ? parsed.map : null;
      const editedMap = storedMap ? localWorkspace.maps.list().find((map) => map.id === storedMap.id) : undefined;
      const reconciledMap = storedMap && editedMap ? {
        ...storedMap,
        name: editedMap.name,
        objects: editedMap.objects,
        updatedAt: editedMap.updatedAt,
      } : storedMap;

      return {
        ...fallback,
        ...parsed,
        character: {
          ...fallback.character,
          ...parsed.character,
          attributes: { ...fallback.character.attributes, ...parsed.character.attributes },
          inventory: Array.isArray(parsed.character.inventory) ? parsed.character.inventory : fallback.character.inventory,
        },
        messages: parsed.messages.filter((item): item is SoloCampaign['messages'][number] => Boolean(item && typeof item.content === 'string')),
        map: reconciledMap,
        memories: Array.isArray(parsed.memories) ? parsed.memories : fallback.memories,
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters : fallback.chapters,
        rolls: Array.isArray(parsed.rolls) ? parsed.rolls : fallback.rolls,
        revision: Number.isFinite(parsed.revision) ? Number(parsed.revision) : fallback.revision,
        playerPosition: parsed.playerPosition || fallback.playerPosition,
        pendingRoll: parsed.pendingRoll || null,
      };
    } catch {
      return fallback;
    }
  },

  save(campaign) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign));
      return true;
    } catch {
      return false;
    }
  },
};
