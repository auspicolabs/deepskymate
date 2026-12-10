import type { BillingRegion } from "@dss/core";
import { requireBillingUser } from "@/lib/billing/auth";
import { grantProLifetime } from "@/lib/billing/grant";
import { priceProCheckout } from "@/lib/billing/price";
import {
  appOrigin,
  getRazorpay,
  getStripe,
  publicRazorpayKeyId,
  razorpayConfigured,
  stripeConfigured,
} from "@/lib/billing/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const auth = await requireBillingUser(request);
  if ("error" in auth) return auth.error;

  let body: { region?: string; promoCode?: string; planKey?: string } = {};
  try {
    body = (await request.json()) as { region?: string; promoCode?: string; planKey?: string };
  } catch {
    body = {};
  }

  const region: BillingRegion = body.region === "ROW" ? "ROW" : "IN";
  const priced = await priceProCheckout({
    region,
    userId: auth.user.id,
    promoCode: body.promoCode,
    planKey: body.planKey,
  });
  if (!priced.ok) {
    return Response.json({ error: priced.error }, { status: priced.status ?? 400 });
  }

  const { amount, currency, plan, discount, promo } = priced.priced;

  // 100% off — grant immediately without a gateway charge.
  if (amount <= 0) {
    const grant = await grantProLifetime({
      userId: auth.user.id,
      provider: "manual",
      planKey: String(plan.planKey),
      externalPaymentId: `promo-free-${promo?.code ?? "none"}-${auth.user.id.slice(0, 8)}-${Date.now()}`,
      amountCents: 0,
      currency,
      promoCodeId: promo?.id ?? null,
      promoCode: promo?.code ?? null,
      raw: { reason: "zero_amount_checkout", discount, plan_key: plan.planKey },
    });
    if (grant.error) return Response.json({ error: grant.error }, { status: 500 });
    return Response.json({
      provider: "manual",
      unlocked: true,
      amount: 0,
      currency,
      discount,
      promoCode: promo?.code ?? null,
    });
  }

  if (region === "IN") {
    if (!razorpayConfigured()) {
      return Response.json(
        { error: "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET." },
        { status: 503 },
      );
    }
    const razorpay = getRazorpay();
    const keyId = publicRazorpayKeyId();
    if (!razorpay || !keyId) {
      return Response.json({ error: "Razorpay is not configured." }, { status: 503 });
    }
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `dsm-pro-${auth.user.id.slice(0, 8)}-${Date.now()}`.slice(0, 40),
      notes: {
        user_id: auth.user.id,
        plan_key: plan.planKey,
        promo_code: promo?.code ?? "",
        promo_code_id: promo?.id ?? "",
      },
    });
    return Response.json({
      provider: "razorpay",
      orderId: order.id,
      keyId,
      amount: Number(order.amount),
      currency: "INR",
      discount,
      promoCode: promo?.code ?? null,
      name: plan.title,
      description: plan.description,
      prefillEmail: auth.user.email ?? undefined,
    });
  }

  if (!stripeConfigured()) {
    return Response.json(
      { error: "Stripe is not configured yet. Add STRIPE_SECRET_KEY." },
      { status: 503 },
    );
  }
  const stripe = getStripe();
  if (!stripe) return Response.json({ error: "Stripe is not configured." }, { status: 503 });

  const origin = appOrigin(request);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: auth.user.email ?? undefined,
    client_reference_id: auth.user.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: amount,
          product_data: {
            name: `DeepSkyMate ${plan.title}`,
            description: plan.description,
          },
        },
      },
    ],
    success_url: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/billing?cancelled=1`,
    metadata: {
      user_id: auth.user.id,
      plan_key: plan.planKey,
      promo_code: promo?.code ?? "",
      promo_code_id: promo?.id ?? "",
    },
  });

  return Response.json({
    provider: "stripe",
    url: session.url,
    sessionId: session.id,
    amount,
    currency: "USD",
    discount,
    promoCode: promo?.code ?? null,
  });
}
