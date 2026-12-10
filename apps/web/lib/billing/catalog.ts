import {
  DEFAULT_PLAN_CATALOG,
  mergePlanCatalogSources,
  planCatalogExtrasKey,
  type PlanCatalogEntry,
  type PlanKey,
} from "@dss/core";
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function loadActivePlans(): Promise<PlanCatalogEntry[]> {
  const fallback = mergePlanCatalogSources({ includeDefaults: true, activeOnly: true });
  const supabase = getServiceSupabase();
  if (!supabase) return fallback;

  const [catalogResult, extrasResult] = await Promise.all([
    // Load all rows; merge helper applies active filter.
    supabase.from("plan_catalog").select("*"),
    supabase.from("app_content").select("body, enabled").eq("key", planCatalogExtrasKey()).maybeSingle(),
  ]);

  if (catalogResult.error) {
    console.warn("[billing/catalog] plan_catalog load failed:", catalogResult.error.message);
  }
  if (extrasResult.error) {
    console.warn("[billing/catalog] plan extras load failed:", extrasResult.error.message);
  }

  const extrasRow = extrasResult.data;
  return mergePlanCatalogSources({
    catalogRows: (catalogResult.data ?? []) as Record<string, unknown>[],
    extrasBody: extrasRow && extrasRow.enabled === false ? null : extrasRow?.body,
    activeOnly: true,
    includeDefaults: true,
  });
}

export async function loadPlanCatalog(): Promise<Record<PlanKey, PlanCatalogEntry>> {
  const plans = await loadActivePlans();
  const next = { ...DEFAULT_PLAN_CATALOG };
  for (const plan of plans) {
    if (plan.planKey === "free" || plan.planKey === "pro") next[plan.planKey] = plan;
  }
  return next;
}

export async function loadProPlan(): Promise<PlanCatalogEntry> {
  const catalog = await loadPlanCatalog();
  return catalog.pro;
}

export async function loadPlanByKey(planKey: string): Promise<PlanCatalogEntry | null> {
  const key = planKey.trim().toLowerCase();
  if (!key) return null;
  const plans = await loadActivePlans();
  return plans.find((plan) => plan.planKey === key) ?? null;
}
