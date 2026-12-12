import { aiClient } from '@/lib/ai-client';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { SoloCampaign, SoloMessage } from '@/lib/solo-engine';

interface SemanticMessageRow {
  id: string;
  role: SoloMessage['role'];
  content: string;
  created_at: string;
  similarity: number;
}

/**
 * Indexa uma mensagem sem bloquear a narrativa. O upsert contém todos os
 * campos obrigatórios para não depender de uma corrida com o autosave.
 */
export async function indexCampaignMessage(campaign: SoloCampaign, message: SoloMessage, ownerId: string) {
  if (!isSupabaseConfigured || message.role === 'system') return;
  const embedding = await aiClient.embed(`${message.role === 'master' ? 'Mestre' : 'Jogador'}: ${message.content}`);
  if (!embedding) return;
  const sequenceNumber = campaign.messages.findIndex((item) => item.id === message.id);
  if (sequenceNumber < 0) return;

  const { error } = await getSupabase()
    .from('solo_messages')
    .upsert({
      id: message.id,
      campaign_id: campaign.id,
      owner_id: ownerId,
      role: message.role,
      content: message.content,
      sequence_number: sequenceNumber,
      created_at: message.createdAt,
      embedding: JSON.stringify(embedding),
    });
  if (error) {
    // A memória lexical e os capítulos continuam disponíveis; não interrompemos o jogo.
    console.warn('Não foi possível indexar a memória semântica:', error.message);
  }
}

export async function findSemanticMessages(campaign: SoloCampaign, action: string): Promise<SoloMessage[]> {
  if (!isSupabaseConfigured || !action.trim() || campaign.messages.length < 20) return [];
  const embedding = await aiClient.embed(action);
  if (!embedding) return [];

  try {
    const { data, error } = await getSupabase().rpc('match_solo_messages', {
      p_campaign_id: campaign.id,
      query_embedding: JSON.stringify(embedding),
      match_count: 10,
    });
    if (error || !Array.isArray(data)) return [];
    return (data as SemanticMessageRow[])
      .filter((row) => row.similarity >= 0.55)
      .map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        createdAt: row.created_at,
      }));
  } catch {
    return [];
  }
}
