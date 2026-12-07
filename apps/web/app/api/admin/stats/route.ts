import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.dashboard");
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

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: metricRows } = await supabase
    .from("api_route_metrics")
    .select("route_key, requests, rate_limited, errors_4xx, errors_5xx, bucket_hour")
    .gte("bucket_hour", since);

  const byRoute = new Map<
    string,
    { routeKey: string; requests: number; rateLimited: number; errors4xx: number; errors5xx: number }
  >();
  let requests24h = 0;
  let rateLimited24h = 0;
  let errors4xx24h = 0;
  let errors5xx24h = 0;
  for (const row of metricRows ?? []) {
    const routeKey = row.route_key;
    const current = byRoute.get(routeKey) ?? {
      routeKey,
      requests: 0,
      rateLimited: 0,
      errors4xx: 0,
      errors5xx: 0,
    };
    current.requests += Number(row.requests) || 0;
    current.rateLimited += Number(row.rate_limited) || 0;
    current.errors4xx += Number(row.errors_4xx) || 0;
    current.errors5xx += Number(row.errors_5xx) || 0;
    byRoute.set(routeKey, current);
    requests24h += Number(row.requests) || 0;
    rateLimited24h += Number(row.rate_limited) || 0;
    errors4xx24h += Number(row.errors_4xx) || 0;
    errors5xx24h += Number(row.errors_5xx) || 0;
  }

  const errorTotal = errors4xx24h + errors5xx24h;
  const errorRatePct = requests24h > 0 ? (errorTotal / requests24h) * 100 : 0;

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
    apiHealth: {
      windowHours: 24,
      requests: requests24h,
      rateLimited: rateLimited24h,
      errors4xx: errors4xx24h,
      errors5xx: errors5xx24h,
      errorRatePct: Number(errorRatePct.toFixed(2)),
      routes: [...byRoute.values()].sort((a, b) => b.requests - a.requests),
    },
  });
}
