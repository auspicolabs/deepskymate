/**
 * Merge plan_catalog rows with optional app_content extras (plan_catalog_extras).
 * Used by admin APIs and client entitlement loaders.
 */
import {
  DEFAULT_PLAN_CATALOG,
  parseBillingInterval,
  parsePlanFeatures,
  sortPlanEntries,
  type PlanCatalogEntry,
} from "./entitlement";

export type RawPlanCatalogRow = {
  plan_key?: string;
  planKey?: string;
  title?: string;
  description?: string;
  price_inr_paise?: number;
  priceInrPaise?: number;
  price_usd_cents?: number;
  priceUsdCents?: number;
  billing_interval?: string | null;
  billingInterval?: string | null;
  features?: unknown;
  active?: boolean;
};

const EXTRAS_CONTENT_KEY = "plan_catalog_extras";

export function planCatalogExtrasKey(): string {
  return EXTRAS_CONTENT_KEY;
}

function rowPlanKey(row: RawPlanCatalogRow): string | null {
  const key = (row.plan_key ?? row.planKey ?? "").trim().toLowerCase();
  return key || null;
}

export function rawPlanRowToEntry(row: RawPlanCatalogRow): PlanCatalogEntry | null {
  const planKey = rowPlanKey(row);
  if (!planKey) return null;
  const fallback =
    planKey === "pro" ? DEFAULT_PLAN_CATALOG.pro : planKey === "free" ? DEFAULT_PLAN_CATALOG.free : DEFAULT_PLAN_CATALOG.pro;
  return {
    planKey,
    title: (row.title ?? "").trim() || planKey,
    description: (row.description ?? "").trim(),
    priceInrPaise: Math.max(0, Math.round(Number(row.price_inr_paise ?? row.priceInrPaise) || 0)),
    priceUsdCents: Math.max(0, Math.round(Number(row.price_usd_cents ?? row.priceUsdCents) || 0)),
    billingInterval: parseBillingInterval(row.billing_interval ?? row.billingInterval, fallback.billingInterval),
    features: parsePlanFeatures(row.features, fallback.features),
    active: row.active !== false,
  };
}

export function parseExtrasBody(body: unknown): PlanCatalogEntry[] {
  if (body == null) return [];
  let parsed: unknown = body;
  if (typeof body === "string") {
    const trimmed = body.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((row) => rawPlanRowToEntry(row as RawPlanCatalogRow))
    .filter((row): row is PlanCatalogEntry => Boolean(row));
}

/** Merge plan_catalog rows + optional extras JSON; keep active plans (or all if activeOnly=false). */
export function mergePlanCatalogSources(input: {
  catalogRows?: RawPlanCatalogRow[] | null;
  extrasBody?: unknown;
  activeOnly?: boolean;
  includeDefaults?: boolean;
}): PlanCatalogEntry[] {
  const activeOnly = input.activeOnly !== false;
  const byKey = new Map<string, PlanCatalogEntry>();

  if (input.includeDefaults !== false) {
    for (const plan of Object.values(DEFAULT_PLAN_CATALOG)) byKey.set(plan.planKey, plan);
  }

  for (const row of input.catalogRows ?? []) {
    const entry = rawPlanRowToEntry(row);
    if (!entry) continue;
    if (activeOnly && !entry.active) continue;
    byKey.set(entry.planKey, entry);
  }

  for (const entry of parseExtrasBody(input.extrasBody)) {
    if (activeOnly && !entry.active) continue;
    if (!byKey.has(entry.planKey)) byKey.set(entry.planKey, entry);
  }

  const plans = [...byKey.values()].filter((plan) => (activeOnly ? plan.active : true));
  return sortPlanEntries(plans);
}
