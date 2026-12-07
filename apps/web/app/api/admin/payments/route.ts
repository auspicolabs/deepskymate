import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.revenue");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const { data, error } = await supabase
    .from("payments")
    .select("id, user_id, provider, amount_cents, currency, status, external_payment_id, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let inr = 0;
  let usd = 0;
  for (const row of data ?? []) {
    if (row.status !== "succeeded") continue;
    if (row.currency === "INR") inr += Number(row.amount_cents) || 0;
    if (row.currency === "USD") usd += Number(row.amount_cents) || 0;
  }

  return Response.json({
    totals: { revenueInrPaise: inr, revenueUsdCents: usd },
    payments: data ?? [],
  });
}
