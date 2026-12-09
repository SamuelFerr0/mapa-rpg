import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env;
const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let supabase: SupabaseClient | null = null;
let userIdPromise: Promise<string> | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabase) {
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error(
        'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.'
      );
    }
    supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: { 'x-application-name': 'forja-de-mapas-rpg' },
      },
    });
  }
  return supabase;
}

export async function ensureSupabaseUser(): Promise<string> {
  if (!userIdPromise) {
    userIdPromise = (async () => {
      const client = getSupabase();
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (sessionData.session?.user.id) return sessionData.session.user.id;

      const { data, error } = await client.auth.signInAnonymously();
      if (error) {
        if (error.code === 'anonymous_provider_disabled') {
          throw new Error('Ative o login anônimo em Supabase → Authentication → Sign In / Providers → Anonymous.');
        }
        throw error;
      }
      if (!data.user?.id) throw new Error('O Supabase não retornou um usuário para a sessão anônima.');
      return data.user.id;
    })();
  }

  try {
    return await userIdPromise;
  } catch (error) {
    userIdPromise = null;
    throw error;
  }
}

export { supabase };
