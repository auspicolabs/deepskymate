import { requirePermission } from "@/lib/admin-auth";
import { buildInvoicePdf, type InvoicePayment } from "@/lib/billing/invoice";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const denied = await requirePermission(request, ["admin.subscriptions", "admin.revenue", "admin.billing"]);
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const { id } = await context.params;
  const { data, error } = await supabase
    .from("payments")
    .select("id, user_id, provider, amount_cents, currency, status, external_payment_id, created_at, raw")
    .eq("id", id)
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: "Invoice not found." }, { status: 404 });

  let displayName: string | null = null;
  let email: string | null = null;
  if (data.user_id) {
    const [{ data: profile }, userResult] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", data.user_id).maybeSingle(),
      supabase.auth.admin.getUserById(data.user_id),
    ]);
    displayName = profile?.display_name ?? null;
    email = userResult.data.user?.email ?? null;
  }

  const pdf = buildInvoicePdf(data as InvoicePayment, { displayName, email });
  return new Response(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
