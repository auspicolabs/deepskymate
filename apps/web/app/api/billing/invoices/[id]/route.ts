import { requireBillingUser } from "@/lib/billing/auth";
import { buildInvoicePdf, type InvoicePayment } from "@/lib/billing/invoice";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const auth = await requireBillingUser(request);
  if ("error" in auth) return auth.error;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const { id } = await context.params;
  const { data, error } = await supabase
    .from("payments")
    .select("id, user_id, provider, amount_cents, currency, status, external_payment_id, created_at, raw")
    .eq("id", id)
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data || data.user_id !== auth.user.id) {
    return Response.json({ error: "Invoice not found." }, { status: 404 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", auth.user.id)
    .maybeSingle();

  const pdf = buildInvoicePdf(data as InvoicePayment, {
    displayName: profile?.display_name,
    email: auth.user.email,
  });

  return new Response(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
