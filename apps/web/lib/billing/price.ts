import type { BillingRegion, PlanCatalogEntry } from "@dss/core";
import { loadProPlan } from "./catalog";
import { validatePromo } from "./promos";
import type { PricedCheckout } from "./types";

export async function priceProCheckout(input: {
  region: BillingRegion;
  userId: string;
  promoCode?: string | null;
}): Promise<{ ok: true; priced: PricedCheckout } | { ok: false; error: string; status?: number }> {
  const plan = await loadProPlan();
  if (!plan.active) return { ok: false, error: "Pro is not available right now.", status: 503 };

  const baseAmount = input.region === "IN" ? plan.priceInrPaise : plan.priceUsdCents;
  const currency = input.region === "IN" ? "INR" : "USD";

  if (!input.promoCode?.trim()) {
    return {
      ok: true,
      priced: {
        region: input.region,
        plan,
        amount: baseAmount,
        currency,
        discount: 0,
        promo: null,
      },
    };
  }

  const validated = await validatePromo({
    code: input.promoCode,
    region: input.region,
    userId: input.userId,
    baseAmount,
  });
  if (!validated.ok) return { ok: false, error: validated.error, status: 400 };

  return {
    ok: true,
    priced: {
      region: input.region,
      plan,
      amount: validated.amount,
      currency: validated.currency,
      discount: validated.discount,
      promo: { id: validated.promo.id, code: validated.promo.code },
    },
  };
}
