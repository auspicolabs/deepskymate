import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function publicSupabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
}

function publicSupabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
}

export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(publicSupabaseUrl() && publicSupabaseAnonKey());
}

/** @deprecated Prefer isSupabaseBrowserConfigured() so env is read at call time. */
export const supabaseBrowserConfigured = isSupabaseBrowserConfigured();

let client: SupabaseClient | null | undefined;

/** Browser anon client. Null when public env is incomplete. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = publicSupabaseUrl();
  const anon = publicSupabaseAnonKey();
  if (!url || !anon) {
    client = null;
    return client;
  }
  client = createClient(url, anon, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}
