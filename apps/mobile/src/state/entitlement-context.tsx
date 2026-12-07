import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_PLAN_CATALOG,
  parsePlanFeatures,
  resolveEntitlement,
  type Entitlement,
  type PlanCatalogEntry,
  type PlanKey,
} from "@dss/core";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/state/auth-context";

type CatalogMap = Record<PlanKey, PlanCatalogEntry>;

type EntitlementContextValue = {
  entitlement: Entitlement;
  catalog: CatalogMap;
  loading: boolean;
  refresh: () => Promise<void>;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

function mapCatalogRows(
  rows: {
    plan_key: string;
    title: string;
    description: string;
    price_inr_paise: number;
    price_usd_cents: number;
    features: unknown;
    active: boolean;
  }[],
): CatalogMap {
  const next: CatalogMap = { ...DEFAULT_PLAN_CATALOG };
  for (const row of rows) {
    if (row.plan_key !== "free" && row.plan_key !== "pro") continue;
    const key = row.plan_key;
    next[key] = {
      planKey: key,
      title: row.title,
      description: row.description,
      priceInrPaise: row.price_inr_paise,
      priceUsdCents: row.price_usd_cents,
      features: parsePlanFeatures(row.features, DEFAULT_PLAN_CATALOG[key].features),
      active: row.active,
    };
  }
  return next;
}

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [catalog, setCatalog] = useState<CatalogMap>(DEFAULT_PLAN_CATALOG);
  const [subscription, setSubscription] = useState<{ plan?: string | null; status?: string | null } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  async function refresh() {
    if (!supabase) {
      setCatalog(DEFAULT_PLAN_CATALOG);
      setSubscription(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const [{ data: plans }, subResult] = await Promise.all([
      supabase.from("plan_catalog").select("*").eq("active", true),
      auth.user
        ? supabase.from("subscriptions").select("plan, status").eq("user_id", auth.user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (plans?.length) setCatalog(mapCatalogRows(plans));
    else setCatalog(DEFAULT_PLAN_CATALOG);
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
      }),
      catalog,
      loading: loading || auth.loading,
      refresh,
    }),
    [auth.user, auth.loading, subscription, catalog, loading],
  );

  return <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>;
}

export function useEntitlement(): EntitlementContextValue {
  const value = useContext(EntitlementContext);
  if (!value) throw new Error("EntitlementProvider missing");
  return value;
}
