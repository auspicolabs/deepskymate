import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.subscriptions");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const plan = url.searchParams.get("plan");

  let query = supabase
    .from("subscriptions")
    .select("user_id, plan, status, provider, external_customer_id, current_period_end, updated_at, created_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  if (plan) query = query.eq("plan", plan);

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const ids = (data ?? []).map((row) => row.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, display_name").in("id", ids)
    : { data: [] as { id: string; display_name: string | null }[] };
  const nameById = new Map((profiles ?? []).map((row) => [row.id, row.display_name]));

  return Response.json({
    subscriptions: (data ?? []).map((row) => ({
      ...row,
      display_name: nameById.get(row.user_id) ?? null,
    })),
  });
}
