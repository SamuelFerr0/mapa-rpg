import { ensureSupabaseUser, getSupabase } from '@/lib/supabase';

const BUCKET = 'campaign-assets';
const SIGNED_URL_SECONDS = 60 * 60 * 24 * 7;

export async function uploadCampaignModel(id: string, file: File) {
  const ownerId = await ensureSupabaseUser();
  const path = `${ownerId}/${id}.glb`;
  const { error } = await getSupabase().storage.from(BUCKET).upload(path, file, {
    contentType: 'model/gltf-binary',
    upsert: true,
    cacheControl: '3600',
  });
  if (error) throw error;
  return path;
}

export async function getCampaignModelUrl(path: string) {
  const ownerId = await ensureSupabaseUser();
  if (!path.startsWith(`${ownerId}/`)) throw new Error('Este modelo pertence a outra conta.');
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}
