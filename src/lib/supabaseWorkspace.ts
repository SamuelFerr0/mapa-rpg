import { getSupabase } from '@/lib/supabase';
import type { LocalCharacter } from '@/lib/localWorkspace';

function fromRow(row: any): LocalCharacter {
  const charData = row.character_data && typeof row.character_data === 'object' ? row.character_data : null;
  return {
    id: row.id,
    name: row.name,
    archetype: row.archetype,
    description: row.description || '',
    ...(charData?.visual ? { visual: charData.visual } : {}),
    createdAt: row.created_at,
  };
}

export const supabaseWorkspace = {
  async listCharacters(ownerId: string): Promise<LocalCharacter[]> {
    const { data, error } = await getSupabase()
      .from('workspace_characters')
      .select('*')
      .eq('owner_id', ownerId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(fromRow);
  },

  async saveCharacter(character: LocalCharacter, ownerId: string) {
    const basePayload = {
      id: character.id,
      owner_id: ownerId,
      name: character.name,
      archetype: character.archetype,
      description: character.description,
      created_at: character.createdAt,
      updated_at: new Date().toISOString(),
    };
    const { error } = await getSupabase().from('workspace_characters').upsert({
      ...basePayload,
      character_data: character.visual ? { visual: character.visual } : {},
    });
    if (error) {
      const msg = `${error.code || ''} ${error.message || ''}`;
      if (/42703|PGRST204|character_data/i.test(msg)) {
        const retry = await getSupabase().from('workspace_characters').upsert(basePayload);
        if (retry.error) throw retry.error;
        return;
      }
      throw error;
    }
  },

  async removeCharacter(id: string, ownerId: string) {
    const { error } = await getSupabase()
      .from('workspace_characters')
      .delete()
      .eq('id', id)
      .eq('owner_id', ownerId);
    if (error) throw error;
  },
};
