import { applyPromoToAmount, type BillingRegion } from "@dss/core";
import { getServiceSupabase } from "@/lib/supabase-admin";
import type { PromoRow } from "./types";

export type PromoValidation =
  | { ok: true; promo: PromoRow; amount: number; discount: number; currency: "INR" | "USD" }
  | { ok: false; error: string };

export async function validatePromo(input: {
  code: string;
  region: BillingRegion;
  userId: string;
  baseAmount: number;
}): Promise<PromoValidation> {
  const code = input.code.trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a promo code." };

  const supabase = getServiceSupabase();
  if (!supabase) return { ok: false, error: "Billing is not configured." };

  const { data, error } = await supabase.from("promo_codes").select("*").eq("code", code).maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "That promo code was not found." };

  const promo = data as PromoRow;
  if (!promo.active) return { ok: false, error: "That promo code is no longer active." };

  const now = Date.now();
  if (promo.valid_from && new Date(promo.valid_from).getTime() > now) {
    return { ok: false, error: "That promo code is not active yet." };
  }
  if (promo.valid_until && new Date(promo.valid_until).getTime() < now) {
    return { ok: false, error: "That promo code has expired." };
  }

  const regions = promo.regions?.length ? promo.regions : ["IN", "ROW"];
  if (!regions.includes(input.region)) {
    return { ok: false, error: "That promo code is not valid for this region." };
  }

  if (promo.max_redemptions != null && promo.redemption_count >= promo.max_redemptions) {
    return { ok: false, error: "That promo code has reached its redemption limit." };
  }

  const { data: prior } = await supabase
    .from("promo_redemptions")
    .select("id")
    .eq("promo_code_id", promo.id)
    .eq("user_id", input.userId)
    .maybeSingle();
  if (prior) return { ok: false, error: "You have already used this promo code." };

  const currency = input.region === "IN" ? "INR" : "USD";
  const amountOff =
    input.region === "IN" ? promo.amount_off_inr_paise : promo.amount_off_usd_cents;
  const priced = applyPromoToAmount({
    amount: input.baseAmount,
    percentOff: promo.percent_off,
    amountOff,
  });

  return {
    ok: true,
    promo,
    amount: priced.amount,
    discount: priced.discount,
    currency,
  };
}
