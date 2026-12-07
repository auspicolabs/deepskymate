import { DEFAULT_PLAN_CATALOG, type PlanCatalogEntry, type PlanKey } from "@dss/core";
import { getServiceSupabase } from "@/lib/supabase-admin";
import { catalogRowToEntry, type CatalogRow } from "./types";

export async function loadPlanCatalog(): Promise<Record<PlanKey, PlanCatalogEntry>> {
  const fallback = { ...DEFAULT_PLAN_CATALOG };
  const supabase = getServiceSupabase();
  if (!supabase) return fallback;

  const { data, error } = await supabase.from("plan_catalog").select("*").eq("active", true);
  if (error || !data?.length) return fallback;

  const next = { ...fallback };
  for (const row of data as CatalogRow[]) {
    if (row.plan_key !== "free" && row.plan_key !== "pro") continue;
    next[row.plan_key] = catalogRowToEntry(row, fallback[row.plan_key]);
  }
  return next;
}

export async function loadProPlan(): Promise<PlanCatalogEntry> {
  const catalog = await loadPlanCatalog();
  return catalog.pro;
}
