import { requireAdmin } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const [{ count: profileCount }, { count: proCount }, { count: paymentCount }, payments, ads, flags] =
    await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("subscriptions").select("*", { count: "exact", head: true }).eq("plan", "pro").eq("status", "active"),
      supabase.from("payments").select("*", { count: "exact", head: true }).eq("status", "succeeded"),
      supabase.from("payments").select("amount_cents, currency, status, created_at").eq("status", "succeeded").limit(5000),
      supabase.from("ad_placements").select("slot_key, enabled"),
      supabase.from("feature_flags").select("key, enabled"),
    ]);

  let revenueInrPaise = 0;
  let revenueUsdCents = 0;
  for (const row of payments.data ?? []) {
    if (row.currency === "INR") revenueInrPaise += Number(row.amount_cents) || 0;
    else if (row.currency === "USD") revenueUsdCents += Number(row.amount_cents) || 0;
  }

  return Response.json({
    users: profileCount ?? 0,
    activePro: proCount ?? 0,
    succeededPayments: paymentCount ?? 0,
    revenueInrPaise,
    revenueUsdCents,
    adsEnabled: (ads.data ?? []).filter((row) => row.enabled).length,
    adsTotal: (ads.data ?? []).length,
    flagsEnabled: (flags.data ?? []).filter((row) => row.enabled).length,
    flagsTotal: (flags.data ?? []).length,
  });
}
