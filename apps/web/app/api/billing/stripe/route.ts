import { grantProLifetime, recordWebhookEvent } from "@/lib/billing/grant";
import { getStripe } from "@/lib/billing/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) {
    return Response.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature." }, { status: 400 });

  const rawBody = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature.";
    return Response.json({ error: message }, { status: 400 });
  }

  const recorded = await recordWebhookEvent({
    provider: "stripe",
    eventId: event.id,
    eventType: event.type,
    payload: event,
  });
  if (recorded === "duplicate") return Response.json({ ok: true, duplicate: true });
  if (recorded === "error") return Response.json({ error: "Could not record webhook." }, { status: 500 });

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const userId =
      (typeof session.client_reference_id === "string" && session.client_reference_id) ||
      (typeof session.metadata?.user_id === "string" ? session.metadata.user_id : null);
    if (!userId) return Response.json({ error: "Missing user id on session." }, { status: 400 });

    const amount = session.amount_total ?? 0;
    const currency = (session.currency ?? "usd").toUpperCase();
    const planKey =
      typeof session.metadata?.plan_key === "string" && session.metadata.plan_key.trim()
        ? session.metadata.plan_key
        : "pro";
    const grant = await grantProLifetime({
      userId,
      provider: "stripe",
      planKey,
      externalCustomerId: typeof session.customer === "string" ? session.customer : null,
      externalPaymentId: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
      amountCents: amount,
      currency,
      promoCode: session.metadata?.promo_code || null,
      promoCodeId: session.metadata?.promo_code_id || null,
      raw: { sessionId: session.id, eventId: event.id, plan_key: planKey },
    });
    if (grant.error) return Response.json({ error: grant.error }, { status: 500 });
  }

  return Response.json({ ok: true });
}
