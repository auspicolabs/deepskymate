import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const supabaseBrowserConfigured = Boolean(url && anon);

let client: SupabaseClient | null | undefined;

/** Browser anon client. Null when public env is incomplete. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!supabaseBrowserConfigured) {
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
