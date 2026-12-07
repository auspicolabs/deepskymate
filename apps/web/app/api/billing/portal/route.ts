import { requireBillingUser } from "@/lib/billing/auth";
import { appOrigin, getStripe, stripeConfigured } from "@/lib/billing/providers";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const auth = await requireBillingUser(request);
  if ("error" in auth) return auth.error;

  const supabase = getServiceSupabase();
  if (!supabase) {
    return Response.json({ error: "Billing is not configured." }, { status: 503 });
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("provider, external_customer_id, plan, status")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (sub?.plan === "pro" && sub.status === "active" && sub.provider === "stripe" && sub.external_customer_id) {
    if (!stripeConfigured()) {
      return Response.json({ error: "Stripe is not configured." }, { status: 503 });
    }
    const stripe = getStripe();
    if (!stripe) return Response.json({ error: "Stripe is not configured." }, { status: 503 });
    const session = await stripe.billingPortal.sessions.create({
      customer: sub.external_customer_id,
      return_url: `${appOrigin(request)}/billing`,
    });
    return Response.json({ url: session.url });
  }

  return Response.json({
    url: null,
    message:
      "Pro is a lifetime unlock. There is no recurring portal. For refunds or billing help, email support from your account email.",
  });
}
