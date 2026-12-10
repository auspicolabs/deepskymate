import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_PLAN_CATALOG,
  mergePlanCatalogSources,
  planCatalogExtrasKey,
  resolveEntitlement,
  sortPlanEntries,
  type Entitlement,
  type PlanCatalogEntry,
  type PlanKey,
} from "@dss/core";
import { getApiBase } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/state/auth-context";

type CatalogMap = Record<PlanKey, PlanCatalogEntry>;

type EntitlementContextValue = {
  entitlement: Entitlement;
  catalog: CatalogMap;
  plans: PlanCatalogEntry[];
  loading: boolean;
  refresh: () => Promise<void>;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

function toCatalogMap(plans: PlanCatalogEntry[]): CatalogMap {
  const next: CatalogMap = { ...DEFAULT_PLAN_CATALOG };
  for (const plan of plans) {
    if (plan.planKey === "free" || plan.planKey === "pro") next[plan.planKey] = plan;
  }
  return next;
}

async function loadPlansFromSupabase(): Promise<PlanCatalogEntry[] | null> {
  if (!supabase) return null;
  const [catalogResult, extrasResult] = await Promise.all([
    supabase.from("plan_catalog").select("*").eq("active", true),
    supabase.from("app_content").select("body").eq("key", planCatalogExtrasKey()).maybeSingle(),
  ]);
  if (catalogResult.error && !extrasResult.data?.body) return null;
  return mergePlanCatalogSources({
    catalogRows: catalogResult.data ?? [],
    extrasBody: extrasResult.data?.body,
    activeOnly: true,
    includeDefaults: true,
  });
}

async function loadPlansFromApi(): Promise<PlanCatalogEntry[] | null> {
  try {
    const response = await fetch(`${getApiBase()}/api/billing/catalog`, { cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as { plans?: PlanCatalogEntry[] };
    if (!body.plans?.length) return null;
    return mergePlanCatalogSources({
      catalogRows: body.plans.map((plan) => ({
        planKey: plan.planKey,
        title: plan.title,
        description: plan.description,
        priceInrPaise: plan.priceInrPaise,
        priceUsdCents: plan.priceUsdCents,
        billingInterval: plan.billingInterval,
        features: plan.features,
        active: plan.active,
      })),
      activeOnly: true,
      includeDefaults: true,
    });
  } catch {
    return null;
  }
}

function mergeClientPlanLists(a: PlanCatalogEntry[] | null, b: PlanCatalogEntry[] | null): PlanCatalogEntry[] {
  return mergePlanCatalogSources({
    catalogRows: [...(a ?? []), ...(b ?? [])].map((plan) => ({
      planKey: plan.planKey,
      title: plan.title,
      description: plan.description,
      priceInrPaise: plan.priceInrPaise,
      priceUsdCents: plan.priceUsdCents,
      billingInterval: plan.billingInterval,
      features: plan.features,
      active: plan.active,
    })),
    activeOnly: true,
    includeDefaults: true,
  });
}

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [catalog, setCatalog] = useState<CatalogMap>(DEFAULT_PLAN_CATALOG);
  const [plans, setPlans] = useState<PlanCatalogEntry[]>(sortPlanEntries(Object.values(DEFAULT_PLAN_CATALOG)));
  const [subscription, setSubscription] = useState<{ plan?: string | null; status?: string | null } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    const [apiPlans, supabasePlans, subResult] = await Promise.all([
      loadPlansFromApi(),
      loadPlansFromSupabase(),
      auth.user && supabase
        ? supabase.from("subscriptions").select("plan, status").eq("user_id", auth.user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const nextPlans = mergeClientPlanLists(apiPlans, supabasePlans);
    setPlans(nextPlans);
    setCatalog(toCatalogMap(nextPlans));
    setSubscription(subResult.data ?? null);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.user?.id, auth.loading]);

  const value = useMemo<EntitlementContextValue>(
    () => ({
      entitlement: resolveEntitlement({
        signedIn: Boolean(auth.user),
        subscription,
        catalog,
        plans,
      }),
      catalog,
      plans,
      loading: loading || auth.loading,
      refresh,
    }),
    [auth.user, auth.loading, subscription, catalog, plans, loading],
  );

  return <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>;
}

export function useEntitlement(): EntitlementContextValue {
  const value = useContext(EntitlementContext);
  if (!value) throw new Error("EntitlementProvider missing");
  return value;
}
