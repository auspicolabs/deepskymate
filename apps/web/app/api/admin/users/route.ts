import { requireAdmin } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, display_name, role, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const ids = (profiles ?? []).map((row) => row.id);
  const [{ data: subs }, usersRes] = await Promise.all([
    ids.length
      ? supabase.from("subscriptions").select("user_id, plan, status, provider").in("user_id", ids)
      : Promise.resolve({ data: [] as { user_id: string; plan: string; status: string; provider: string | null }[] }),
    supabase.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  const emailById = new Map<string, string>();
  for (const user of usersRes.data?.users ?? []) {
    if (user.email) emailById.set(user.id, user.email);
  }
  const subById = new Map((subs ?? []).map((row) => [row.user_id, row]));

  let rows = (profiles ?? []).map((profile) => {
    const sub = subById.get(profile.id);
    return {
      id: profile.id,
      display_name: profile.display_name,
      role: profile.role ?? "user",
      email: emailById.get(profile.id) ?? null,
      created_at: profile.created_at,
      plan: sub?.plan ?? "free",
      subscription_status: sub?.status ?? null,
      provider: sub?.provider ?? null,
    };
  });

  if (q) {
    rows = rows.filter((row) => {
      const hay = `${row.email ?? ""} ${row.display_name ?? ""} ${row.id}`.toLowerCase();
      return hay.includes(q);
    });
  }

  return Response.json({ users: rows.slice(0, limit) });
}

export async function PATCH(request: Request): Promise<Response> {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as { user_id?: string; role?: string };
  if (!body.user_id) return Response.json({ error: "user_id is required." }, { status: 400 });
  if (body.role !== "user" && body.role !== "admin") {
    return Response.json({ error: "role must be user or admin." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ role: body.role })
    .eq("id", body.user_id)
    .select("id, role")
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAdminAudit({
    action: "user.role_update",
    entityType: "profiles",
    entityId: body.user_id,
    meta: { role: body.role },
  });
  return Response.json({ user: data });
}
