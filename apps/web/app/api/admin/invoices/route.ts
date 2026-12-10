import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, ["admin.subscriptions", "admin.revenue", "admin.billing"]);
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const userId = url.searchParams.get("user_id")?.trim() || "";
  let query = supabase
    .from("payments")
    .select("id, user_id, provider, amount_cents, currency, status, external_payment_id, created_at, raw")
    .order("created_at", { ascending: false })
    .limit(100);
  if (userId) query = query.eq("user_id", userId);

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({
    invoices: (data ?? []).map((row) => ({
      id: row.id,
      user_id: row.user_id,
      provider: row.provider,
      amount_cents: row.amount_cents,
      currency: row.currency,
      status: row.status,
      external_payment_id: row.external_payment_id,
      created_at: row.created_at,
      plan_key:
        typeof row.raw === "object" && row.raw && "plan_key" in row.raw
          ? String((row.raw as { plan_key?: string }).plan_key ?? "pro")
          : "pro",
      download_url: `/api/admin/invoices/${row.id}`,
    })),
  });
}
