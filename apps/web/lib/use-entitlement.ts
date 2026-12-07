"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PLAN_CATALOG,
  parsePlanFeatures,
  resolveEntitlement,
  type Entitlement,
  type PlanCatalogEntry,
  type PlanKey,
} from "@dss/core";
import { useAuth } from "@/components/auth-context";
import { getBrowserSupabase } from "@/lib/supabase-browser";

type CatalogMap = Record<PlanKey, PlanCatalogEntry>;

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

export function useEntitlement(): {
  entitlement: Entitlement;
  catalog: CatalogMap;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const auth = useAuth();
  const [catalog, setCatalog] = useState<CatalogMap>(DEFAULT_PLAN_CATALOG);
  const [subscription, setSubscription] = useState<{ plan?: string | null; status?: string | null } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const supabase = getBrowserSupabase();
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
        ? supabase
            .from("subscriptions")
            .select("plan, status")
            .eq("user_id", auth.user.id)
            .maybeSingle()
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

  const entitlement = useMemo(
    () =>
      resolveEntitlement({
        signedIn: Boolean(auth.user),
        subscription,
        catalog,
      }),
    [auth.user, subscription, catalog],
  );

  return { entitlement, catalog, loading: loading || auth.loading, refresh };
}
