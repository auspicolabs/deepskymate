/**
 * Freemium plan features, defaults, and entitlement resolution (Free/Pro/custom).
 * Catalog merge with DB extras: plan-catalog-merge.ts
 * Clients: apps/web/lib/use-entitlement.ts, apps/mobile entitlement context
 */
export type PlanKey = "free" | "pro";
export type EntitlementTier = "guest" | "free" | "pro";
export type AdMode = "standard" | "minimal" | "none";
export type BillingRegion = "IN" | "ROW";
export type BillingInterval = "one_time" | "monthly" | "yearly";

export type PlanFeatures = {
  lists: boolean;
  equipment: boolean;
  locations: boolean;
  catalogue: boolean;
  advancedPlanners: boolean;
  imagingPlans: boolean;
  adMode: AdMode;
};

export type PlanCatalogEntry = {
  planKey: PlanKey | string;
  title: string;
  description: string;
  priceInrPaise: number;
  priceUsdCents: number;
  billingInterval: BillingInterval;
  features: PlanFeatures;
  active: boolean;
};

export type Entitlement = {
  tier: EntitlementTier;
  planKey: PlanKey | string;
  title: string;
  features: PlanFeatures;
  signedIn: boolean;
  isPro: boolean;
};

export function planUnlocksPro(features: PlanFeatures): boolean {
  return features.advancedPlanners || features.imagingPlans;
}

/**
 * Whether ad placeholders / units should render for this plan.
 * `none` hides all; `standard` and `minimal` both show placeholders
 * (density can differ once real ad networks are wired).
 */
export function planShowsAds(adMode: AdMode): boolean {
  return adMode === "standard" || adMode === "minimal";
}

export function sortPlanEntries(plans: PlanCatalogEntry[]): PlanCatalogEntry[] {
  const rank = (plan: PlanCatalogEntry): number => {
    if (plan.planKey === "free") return 0;
    if (plan.planKey === "pro") return 1;
    if (plan.priceInrPaise <= 0 && plan.priceUsdCents <= 0) return 2;
    return 3;
  };
  return [...plans].sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank !== 0) return byRank;
    return a.title.localeCompare(b.title);
  });
}

const GUEST_FEATURES: PlanFeatures = {
  lists: false,
  equipment: false,
  locations: false,
  catalogue: false,
  advancedPlanners: false,
  imagingPlans: false,
  adMode: "standard",
};

const FREE_FEATURES: PlanFeatures = {
  lists: true,
  equipment: true,
  locations: true,
  catalogue: true,
  advancedPlanners: false,
  imagingPlans: false,
  adMode: "standard",
};

const PRO_FEATURES: PlanFeatures = {
  lists: true,
  equipment: true,
  locations: true,
  catalogue: true,
  advancedPlanners: true,
  imagingPlans: true,
  adMode: "minimal",
};

export const DEFAULT_PLAN_CATALOG: Record<PlanKey, PlanCatalogEntry> = {
  free: {
    planKey: "free",
    title: "Free",
    description: "Tonight planning plus signed-in lists, equipment, and locations.",
    priceInrPaise: 0,
    priceUsdCents: 0,
    billingInterval: "one_time",
    features: FREE_FEATURES,
    active: true,
  },
  pro: {
    planKey: "pro",
    title: "Pro",
    description: "Lifetime unlock: all planner modules and imaging plans, with minimal ads.",
    priceInrPaise: 50000,
    priceUsdCents: 1000,
    billingInterval: "one_time",
    features: PRO_FEATURES,
    active: true,
  },
};

export function parseBillingInterval(raw: unknown, fallback: BillingInterval = "one_time"): BillingInterval {
  return raw === "monthly" || raw === "yearly" || raw === "one_time" ? raw : fallback;
}

export function slugifyPlanKey(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  if (/^[a-z][a-z0-9_]{0,31}$/.test(slug)) return slug;
  return `plan_${Date.now().toString(36).slice(-6)}`;
}

export function billingIntervalLabel(interval: BillingInterval): string {
  if (interval === "monthly") return "Monthly";
  if (interval === "yearly") return "Yearly";
  return "One-time";
}

export function parsePlanFeatures(raw: unknown, fallback: PlanFeatures): PlanFeatures {
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Record<string, unknown>;
  const adMode =
    value.adMode === "minimal" || value.adMode === "none" || value.adMode === "standard"
      ? value.adMode
      : fallback.adMode;
  return {
    lists: typeof value.lists === "boolean" ? value.lists : fallback.lists,
    equipment: typeof value.equipment === "boolean" ? value.equipment : fallback.equipment,
    locations: typeof value.locations === "boolean" ? value.locations : fallback.locations,
    catalogue: typeof value.catalogue === "boolean" ? value.catalogue : fallback.catalogue,
    advancedPlanners:
      typeof value.advancedPlanners === "boolean" ? value.advancedPlanners : fallback.advancedPlanners,
    imagingPlans: typeof value.imagingPlans === "boolean" ? value.imagingPlans : fallback.imagingPlans,
    adMode,
  };
}

export function resolveEntitlement(input: {
  signedIn: boolean;
  subscription?: { plan?: string | null; status?: string | null } | null;
  catalog?: Partial<Record<PlanKey, PlanCatalogEntry>> | null;
  plans?: PlanCatalogEntry[] | null;
}): Entitlement {
  const freePlan = input.catalog?.free ?? DEFAULT_PLAN_CATALOG.free;
  const proPlan = input.catalog?.pro ?? DEFAULT_PLAN_CATALOG.pro;
  const plansByKey = new Map<string, PlanCatalogEntry>();
  for (const plan of input.plans ?? []) plansByKey.set(plan.planKey, plan);
  if (input.catalog?.free) plansByKey.set("free", input.catalog.free);
  if (input.catalog?.pro) plansByKey.set("pro", input.catalog.pro);

  if (!input.signedIn) {
    return {
      tier: "guest",
      planKey: "free",
      title: "Guest",
      features: {
        ...GUEST_FEATURES,
        // Guest ad chrome follows the Free plan setting from the catalog.
        adMode: freePlan.features.adMode,
      },
      signedIn: false,
      isPro: false,
    };
  }

  const subPlanKey = (input.subscription?.plan ?? "free").trim().toLowerCase() || "free";
  const active =
    input.subscription?.status === "active" || input.subscription?.status === "trialing";
  const matched = active ? plansByKey.get(subPlanKey) : null;

  if (matched && planUnlocksPro(matched.features)) {
    return {
      tier: "pro",
      planKey: matched.planKey,
      title: matched.title,
      features: matched.features,
      signedIn: true,
      isPro: true,
    };
  }

  if (subPlanKey === "pro" && active) {
    return {
      tier: "pro",
      planKey: "pro",
      title: proPlan.title,
      features: proPlan.features,
      signedIn: true,
      isPro: true,
    };
  }

  if (matched) {
    return {
      tier: planUnlocksPro(matched.features) ? "pro" : "free",
      planKey: matched.planKey,
      title: matched.title,
      features: matched.features,
      signedIn: true,
      isPro: planUnlocksPro(matched.features),
    };
  }

  return {
    tier: "free",
    planKey: "free",
    title: freePlan.title,
    features: freePlan.features,
    signedIn: true,
    isPro: false,
  };
}

export function formatPlanPrice(entry: PlanCatalogEntry, region: BillingRegion): string {
  if (region === "IN") {
    const rupees = entry.priceInrPaise / 100;
    return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(2)}`;
  }
  const dollars = entry.priceUsdCents / 100;
  return `$${dollars % 1 === 0 ? dollars.toFixed(0) : dollars.toFixed(2)}`;
}

/** Infer checkout region from timezone (India → INR / Razorpay; otherwise USD / Stripe). */
export function detectBillingRegion(timeZone?: string | null): BillingRegion {
  const tz =
    (timeZone && timeZone.trim()) ||
    (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "") ||
    "";
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IN";
  return "ROW";
}

/** Human-readable feature bullets for plan comparison cards. */
export function planFeatureLines(
  planKey: PlanKey | string,
  features: PlanFeatures = planKey === "pro" ? PRO_FEATURES : FREE_FEATURES,
  billingInterval?: BillingInterval,
): string[] {
  const lines = [
    features.lists ? "Saved lists" : null,
    features.equipment ? "Equipment library" : null,
    features.locations ? "Saved locations" : null,
    features.catalogue ? "Catalogue browsing" : null,
    features.advancedPlanners ? "Advanced planner modules" : null,
    features.imagingPlans ? "Imaging plans" : null,
    features.adMode === "none" ? "No ads" : features.adMode === "minimal" ? "Minimal ads" : "Supported by ads",
  ].filter((line): line is string => Boolean(line));

  if (planKey === "free" && !features.advancedPlanners) {
    return ["Tonight shortlist", ...lines];
  }
  if (billingInterval === "one_time" && (planKey === "pro" || planUnlocksPro(features))) {
    return [...lines, "One-time unlock"];
  }
  if (billingInterval === "monthly") return [...lines, "Billed monthly"];
  if (billingInterval === "yearly") return [...lines, "Billed yearly"];
  return lines;
}

export function applyPromoToAmount(input: {
  amount: number;
  percentOff?: number | null;
  amountOff?: number | null;
}): { amount: number; discount: number } {
  const base = Math.max(0, Math.floor(input.amount));
  let discount = 0;
  if (input.percentOff != null && input.percentOff > 0) {
    discount = Math.floor((base * Math.min(100, input.percentOff)) / 100);
  } else if (input.amountOff != null && input.amountOff > 0) {
    discount = Math.min(base, Math.floor(input.amountOff));
  }
  return { amount: Math.max(0, base - discount), discount };
}
