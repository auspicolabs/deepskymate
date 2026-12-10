import { requireBillingUser } from "@/lib/billing/auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const auth = await requireBillingUser(request);
  if ("error" in auth) return auth.error;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const { data, error } = await supabase
    .from("payments")
    .select("id, provider, amount_cents, currency, status, external_payment_id, created_at, raw")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({
    invoices: (data ?? []).map((row) => ({
      id: row.id,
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
      download_url: `/api/billing/invoices/${row.id}`,
    })),
  });
}
