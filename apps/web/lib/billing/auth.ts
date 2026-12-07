import type { User } from "@supabase/supabase-js";
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function requireBillingUser(
  request: Request,
): Promise<{ user: User } | { error: Response }> {
  const auth = request.headers.get("authorization");
  const accessToken = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!accessToken) {
    return { error: Response.json({ error: "Sign in required." }, { status: 401 }) };
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return {
      error: Response.json({ error: "Billing is not configured on the server." }, { status: 503 }),
    };
  }

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    return { error: Response.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }
  return { user: data.user };
}
