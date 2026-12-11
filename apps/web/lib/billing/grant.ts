/**
 * Server-only Pro grant: upserts subscriptions + payments after Stripe/Razorpay/admin.
 * Must stay idempotent with webhook_events. Do not call from the browser.
 */
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function grantProLifetime(input: {
  userId: string;
  provider: "razorpay" | "stripe" | "manual";
  planKey?: string;
  externalCustomerId?: string | null;
  externalPaymentId?: string | null;
  amountCents: number;
  currency: string;
  raw?: Record<string, unknown>;
  promoCodeId?: string | null;
  promoCode?: string | null;
}): Promise<{ paymentId: string | null; error?: string }> {
  const supabase = getServiceSupabase();
  if (!supabase) return { paymentId: null, error: "Supabase is not configured." };

  const planKey = (input.planKey?.trim().toLowerCase() || "pro").replace(/[^a-z0-9_]/g, "") || "pro";
  const now = new Date().toISOString();
  const { data: sub, error: subError } = await supabase
    .from("subscriptions")
    .upsert(
      {
        user_id: input.userId,
        plan: planKey,
        status: "active",
        provider: input.provider,
        external_customer_id: input.externalCustomerId ?? null,
        external_subscription_id: input.externalPaymentId ?? null,
        current_period_end: null,
        updated_at: now,
      },
      { onConflict: "user_id" },
    )
    .select("id")
    .maybeSingle();

  if (subError) return { paymentId: null, error: subError.message };

  let paymentId: string | null = null;
  if (input.externalPaymentId) {
    const { data: existing } = await supabase
      .from("payments")
      .select("id")
      .eq("provider", input.provider)
      .eq("external_payment_id", input.externalPaymentId)
      .maybeSingle();
    paymentId = existing?.id ?? null;
  }

  if (!paymentId) {
    const { data: inserted, error: insertError } = await supabase
      .from("payments")
      .insert({
        user_id: input.userId,
        subscription_id: sub?.id ?? null,
        provider: input.provider,
        external_payment_id: input.externalPaymentId ?? null,
        amount_cents: input.amountCents,
        currency: input.currency,
        status: "succeeded",
        raw: {
          ...(input.raw ?? {}),
          plan_key: planKey,
          promo_code: input.promoCode ?? null,
          promo_code_id: input.promoCodeId ?? null,
        },
      })
      .select("id")
      .maybeSingle();
    if (insertError) return { paymentId: null, error: insertError.message };
    paymentId = inserted?.id ?? null;
  }

  if (input.promoCodeId) {
    await supabase.from("promo_redemptions").upsert(
      {
        promo_code_id: input.promoCodeId,
        user_id: input.userId,
        payment_id: paymentId,
      },
      { onConflict: "promo_code_id,user_id" },
    );
    const { data: promo } = await supabase
      .from("promo_codes")
      .select("redemption_count")
      .eq("id", input.promoCodeId)
      .maybeSingle();
    if (promo) {
      await supabase
        .from("promo_codes")
        .update({
          redemption_count: (promo.redemption_count ?? 0) + 1,
          updated_at: now,
        })
        .eq("id", input.promoCodeId);
    }
  }

  return { paymentId };
}

export async function recordWebhookEvent(input: {
  provider: "razorpay" | "stripe";
  eventId: string;
  eventType: string;
  payload: unknown;
}): Promise<"new" | "duplicate" | "error"> {
  const supabase = getServiceSupabase();
  if (!supabase) return "error";
  const { error } = await supabase.from("webhook_events").insert({
    provider: input.provider,
    event_id: input.eventId,
    event_type: input.eventType,
    payload: input.payload ?? {},
  });
  if (!error) return "new";
  if (error.message.toLowerCase().includes("duplicate") || error.code === "23505") return "duplicate";
  return "error";
}
