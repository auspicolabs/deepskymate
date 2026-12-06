import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Deletes the authenticated Supabase Auth user. Cascading FKs remove owned rows.
 * Requires Authorization: Bearer <user access token>.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = request.headers.get("authorization");
  const accessToken = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!accessToken) {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return Response.json({ error: "Account deletion is not configured on the server." }, { status: 503 });
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return Response.json({ error: "Invalid or expired session." }, { status: 401 });
  }

  const userId = userData.user.id;
  await supabase
    .from("profiles")
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", userId);

  const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
  if (deleteError) {
    return Response.json({ error: deleteError.message || "Could not delete account." }, { status: 500 });
  }

  return Response.json({ ok: true });
}
