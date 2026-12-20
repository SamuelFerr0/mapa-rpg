import { getSupabase } from '@/lib/supabase';
import { normalizeCharacterProgression } from '@/lib/progression';
import { normalizeCampaignRules } from '@/lib/roll-engine';
import { createSoloCampaign } from '@/lib/solo-engine';
import type { SoloCampaign, SoloChapter, SoloMemory, SoloMessage, SoloRollRecord, SoloRollRequest } from '@/lib/solo-engine';

type SyncState = { messages: Set<string>; rolls: Set<string>; chapters: Set<string>; maxSequence: number };
const syncStates = new Map<string, SyncState>();

export interface SoloCampaignListItem {
  id: string;
  title: string;
  updatedAt: string;
}

function messageFromRow(row: any): SoloMessage {
  return { id: row.id, role: row.role, content: row.content, createdAt: row.created_at };
}

function memoryFromRow(row: any): SoloMemory {
  return {
    id: row.id,
    kind: row.kind,
    key: row.memory_key,
    value: row.value,
    pinned: row.pinned === true,
    updatedAt: row.updated_at,
  };
}

function chapterFromRow(row: any): SoloChapter {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    startSequence: row.start_sequence,
    endSequence: row.end_sequence,
    createdAt: row.created_at,
  };
}

function rollFromRow(row: any): SoloRollRecord {
  const rawReq = row.request && typeof row.request === 'object' ? { ...row.request } : {};
  const outcome = rawReq.__outcome;
  delete rawReq.__outcome;
  return {
    id: row.id,
    request: rawReq,
    formula: row.formula,
    rolls: Array.isArray(row.rolls) ? row.rolls : [],
    total: row.total,
    createdAt: row.created_at,
    ...(outcome ? { outcome } : {}),
  };
}

function stateFor(campaignId: string): SyncState {
  return syncStates.get(campaignId) || { messages: new Set(), rolls: new Set(), chapters: new Set(), maxSequence: -1 };
}

export const supabaseSoloCampaignStore = {
  async list(ownerId: string): Promise<SoloCampaignListItem[]> {
    const { data, error } = await getSupabase()
      .from('solo_campaigns')
      .select('id,title,updated_at')
      .eq('owner_id', ownerId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at }));
  },

  async load(ownerId: string, campaignId?: string): Promise<SoloCampaign | null> {
    const supabase = getSupabase();
    let query = supabase
      .from('solo_campaigns')
      .select('*')
      .eq('owner_id', ownerId);
    if (campaignId) query = query.eq('id', campaignId);
    const { data: campaign, error } = await query
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!campaign) return null;

    const [messagesResult, memoriesResult, rollsResult, chaptersResult] = await Promise.all([
      supabase.from('solo_messages').select('id,role,content,sequence_number,created_at').eq('campaign_id', campaign.id).eq('owner_id', ownerId).order('sequence_number'),
      supabase.from('solo_memories').select('*').eq('campaign_id', campaign.id).eq('owner_id', ownerId).order('updated_at'),
      supabase.from('solo_rolls').select('*').eq('campaign_id', campaign.id).eq('owner_id', ownerId).order('created_at'),
      supabase.from('solo_chapters').select('*').eq('campaign_id', campaign.id).eq('owner_id', ownerId).order('end_sequence'),
    ]);
    if (messagesResult.error) throw messagesResult.error;
    if (memoriesResult.error) throw memoriesResult.error;
    if (rollsResult.error) throw rollsResult.error;
    if (chaptersResult.error) throw chaptersResult.error;

    const messages = (messagesResult.data || []).map(messageFromRow);
    const rolls = (rollsResult.data || []).map(rollFromRow);
    const chapters = (chaptersResult.data || []).map(chapterFromRow);
    const maxSequence = (messagesResult.data || []).reduce(
      (max: number, row: any) => Math.max(max, Number(row.sequence_number ?? -1)),
      -1,
    );
    syncStates.set(campaign.id, {
      messages: new Set(messages.map((item) => item.id)),
      rolls: new Set(rolls.map((item) => item.id)),
      chapters: new Set(chapters.map((item) => item.id)),
      maxSequence,
    });

    const fallback = createSoloCampaign(campaign.title);
    const rawCharData = campaign.character_data && typeof campaign.character_data === 'object'
      ? { ...campaign.character_data }
      : {};
    const campaignMeta = rawCharData.__campaignMeta && typeof rawCharData.__campaignMeta === 'object'
      ? rawCharData.__campaignMeta
      : null;
    delete rawCharData.__campaignMeta;

    const rawPending = campaign.pending_roll && typeof campaign.pending_roll === 'object'
      ? { ...campaign.pending_roll }
      : null;
    let pendingRolls: SoloRollRequest[] = [];
    let pendingRoll: SoloRollRequest | null = null;
    if (rawPending) {
      if (Array.isArray(rawPending.__queue)) {
        pendingRolls = rawPending.__queue as SoloRollRequest[];
      }
      delete rawPending.__queue;
      if (typeof rawPending.diceType === 'string') {
        pendingRoll = rawPending as SoloRollRequest;
      }
      if (!pendingRolls.length && pendingRoll) {
        pendingRolls = [pendingRoll];
      }
      if (!pendingRoll && pendingRolls.length) {
        pendingRoll = pendingRolls[0];
      }
    }

    const oocIdSet = new Set<string>(Array.isArray(campaignMeta?.oocMessageIds) ? campaignMeta.oocMessageIds : []);
    const messagesWithChannel = messages.map((msg) => (oocIdSet.has(msg.id) ? { ...msg, channel: 'ooc' as const } : msg));

    return {
      ...fallback,
      id: campaign.id,
      title: campaign.title,
      summary: campaign.summary,
      messages: messagesWithChannel,
      memories: (memoriesResult.data || []).map(memoryFromRow),
      chapters,
      rolls,
      character: normalizeCharacterProgression({
        ...fallback.character,
        ...rawCharData,
        attributes: { ...fallback.character.attributes, ...(rawCharData?.attributes || {}) },
        skills: { ...(fallback.character.skills || {}), ...(rawCharData?.skills || {}) },
        inventory: Array.isArray(rawCharData?.inventory) ? rawCharData.inventory : fallback.character.inventory,
      }),
      map: campaign.current_map || null,
      playerPosition: campaign.player_position || fallback.playerPosition,
      pendingRoll,
      pendingRolls,
      knowledge: Array.isArray(campaignMeta?.knowledge) ? campaignMeta.knowledge : [],
      rulesConfig: normalizeCampaignRules(campaignMeta?.rulesConfig),
      world: campaignMeta?.world,
      revision: Number(campaign.revision || 0),
      createdAt: campaign.created_at,
      updatedAt: campaign.updated_at,
    };
  },

  async save(campaign: SoloCampaign, ownerId: string): Promise<{ ok: boolean; error?: string }> {
    const supabase = getSupabase();
    const queue = campaign.pendingRolls?.length
      ? campaign.pendingRolls
      : campaign.pendingRoll
        ? [campaign.pendingRoll]
        : [];
    const serializedPending = queue.length
      ? { ...queue[0], ...(queue.length > 1 ? { __queue: queue } : {}) }
      : null;

    const { error: campaignError } = await supabase.from('solo_campaigns').upsert({
      id: campaign.id,
      owner_id: ownerId,
      title: campaign.title,
      summary: campaign.summary,
      character_data: {
        ...campaign.character,
        __campaignMeta: {
          knowledge: campaign.knowledge || [],
          rulesConfig: campaign.rulesConfig,
          world: campaign.world,
          oocMessageIds: campaign.messages.filter((m) => m.channel === 'ooc').map((m) => m.id),
        },
      },
      current_map: campaign.map,
      player_position: campaign.playerPosition,
      pending_roll: serializedPending,
      revision: campaign.revision,
      created_at: campaign.createdAt,
      updated_at: campaign.updatedAt,
    });
    if (campaignError) return { ok: false, error: campaignError.message };

    const previous = stateFor(campaign.id);
    let nextSeq = Math.max(previous.maxSequence + 1, campaign.messages.length - 1);
    const unseenMessages = campaign.messages.filter((message) => !previous.messages.has(message.id));
    nextSeq = Math.max(previous.maxSequence + 1, campaign.messages.length - unseenMessages.length);
    const newMessages = unseenMessages.map((message, offset) => ({
      id: message.id,
      campaign_id: campaign.id,
      owner_id: ownerId,
      role: message.role,
      content: message.content,
      sequence_number: nextSeq + offset,
      created_at: message.createdAt,
    }));
    if (newMessages.length) {
      const { error } = await supabase.from('solo_messages').upsert(newMessages, { onConflict: 'id' });
      if (error) return { ok: false, error: error.message };
      newMessages.forEach((message) => {
        previous.messages.add(message.id);
        previous.maxSequence = Math.max(previous.maxSequence, message.sequence_number);
      });
    }

    const newRolls = campaign.rolls.flatMap((roll) => previous.rolls.has(roll.id) ? [] : [{
      id: roll.id,
      campaign_id: campaign.id,
      owner_id: ownerId,
      request: roll.outcome ? { ...roll.request, __outcome: roll.outcome } : roll.request,
      formula: roll.formula,
      rolls: roll.rolls,
      total: roll.total,
      created_at: roll.createdAt,
    }]);
    if (newRolls.length) {
      const { error } = await supabase.from('solo_rolls').upsert(newRolls);
      if (error) return { ok: false, error: error.message };
      newRolls.forEach((roll) => previous.rolls.add(roll.id));
    }

    if (campaign.memories.length) {
      const dedupedMemories = new Map<string, typeof campaign.memories[number]>();
      for (const memory of campaign.memories) {
        dedupedMemories.set(`${memory.kind}|${memory.key}`, memory);
      }
      const { error: memoriesError } = await supabase.from('solo_memories').upsert(
        [...dedupedMemories.values()].map((memory) => ({
          campaign_id: campaign.id,
          owner_id: ownerId,
          kind: memory.kind,
          memory_key: memory.key,
          value: memory.value,
          pinned: memory.pinned === true,
          updated_at: memory.updatedAt,
        })),
        { onConflict: 'campaign_id,kind,memory_key' },
      );
      if (memoriesError) return { ok: false, error: memoriesError.message };
    }

    const newChapters = campaign.chapters.flatMap((chapter) => previous.chapters.has(chapter.id) ? [] : [{
      id: chapter.id,
      campaign_id: campaign.id,
      owner_id: ownerId,
      title: chapter.title,
      summary: chapter.summary,
      start_sequence: chapter.startSequence,
      end_sequence: chapter.endSequence,
      created_at: chapter.createdAt,
    }]);
    if (newChapters.length) {
      const { error } = await supabase.from('solo_chapters').upsert(newChapters);
      if (error) return { ok: false, error: error.message };
      newChapters.forEach((chapter) => previous.chapters.add(chapter.id));
    }

    syncStates.set(campaign.id, previous);
    return { ok: true };
  },

  async remove(campaignId: string, ownerId: string) {
    const { error } = await getSupabase()
      .from('solo_campaigns')
      .delete()
      .eq('id', campaignId)
      .eq('owner_id', ownerId);
    if (error) throw error;
    syncStates.delete(campaignId);
  },
};
