import { parsePlanFeatures, type BillingRegion, type PlanCatalogEntry, type PlanKey } from "@dss/core";

export type CatalogRow = {
  plan_key: PlanKey;
  title: string;
  description: string;
  price_inr_paise: number;
  price_usd_cents: number;
  features: unknown;
  active: boolean;
};

export type PromoRow = {
  id: string;
  code: string;
  percent_off: number | null;
  amount_off_inr_paise: number | null;
  amount_off_usd_cents: number | null;
  regions: string[] | null;
  valid_from: string | null;
  valid_until: string | null;
  max_redemptions: number | null;
  redemption_count: number;
  active: boolean;
  notes: string | null;
};

export type PricedCheckout = {
  region: BillingRegion;
  plan: PlanCatalogEntry;
  amount: number;
  currency: "INR" | "USD";
  discount: number;
  promo?: { id: string; code: string } | null;
};

export function catalogRowToEntry(row: CatalogRow, fallback: PlanCatalogEntry): PlanCatalogEntry {
  return {
    planKey: row.plan_key,
    title: row.title || fallback.title,
    description: row.description || fallback.description,
    priceInrPaise: row.price_inr_paise,
    priceUsdCents: row.price_usd_cents,
    features: parsePlanFeatures(row.features, fallback.features),
    active: row.active,
  };
}
