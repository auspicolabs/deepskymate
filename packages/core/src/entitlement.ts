export type PlanKey = "free" | "pro";
export type EntitlementTier = "guest" | "free" | "pro";
export type AdMode = "standard" | "minimal" | "none";
export type BillingRegion = "IN" | "ROW";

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
  planKey: PlanKey;
  title: string;
  description: string;
  priceInrPaise: number;
  priceUsdCents: number;
  features: PlanFeatures;
  active: boolean;
};

export type Entitlement = {
  tier: EntitlementTier;
  planKey: PlanKey;
  title: string;
  features: PlanFeatures;
  signedIn: boolean;
  isPro: boolean;
};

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
    features: FREE_FEATURES,
    active: true,
  },
  pro: {
    planKey: "pro",
    title: "Pro",
    description: "Lifetime unlock: all planner modules and imaging plans, with minimal ads.",
    priceInrPaise: 50000,
    priceUsdCents: 1000,
    features: PRO_FEATURES,
    active: true,
  },
};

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
}): Entitlement {
  const freePlan = input.catalog?.free ?? DEFAULT_PLAN_CATALOG.free;
  const proPlan = input.catalog?.pro ?? DEFAULT_PLAN_CATALOG.pro;

  if (!input.signedIn) {
    return {
      tier: "guest",
      planKey: "free",
      title: "Guest",
      features: GUEST_FEATURES,
      signedIn: false,
      isPro: false,
    };
  }

  const isPro =
    input.subscription?.plan === "pro" &&
    (input.subscription.status === "active" || input.subscription.status === "trialing");

  if (isPro) {
    return {
      tier: "pro",
      planKey: "pro",
      title: proPlan.title,
      features: proPlan.features,
      signedIn: true,
      isPro: true,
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

/** Human-readable feature bullets for Free / Pro comparison cards. */
export function planFeatureLines(planKey: PlanKey, features: PlanFeatures = planKey === "pro" ? PRO_FEATURES : FREE_FEATURES): string[] {
  if (planKey === "pro") {
    return [
      "Everything in Free",
      features.advancedPlanners ? "All advanced planner modules" : null,
      features.imagingPlans ? "Imaging plans" : null,
      features.adMode === "none" ? "No ads" : features.adMode === "minimal" ? "Minimal ads" : null,
      "One-time lifetime unlock",
    ].filter((line): line is string => Boolean(line));
  }
  return [
    "Tonight shortlist",
    features.lists ? "Saved lists" : null,
    features.equipment ? "Equipment library" : null,
    features.locations ? "Saved locations" : null,
    features.catalogue ? "Catalogue browsing" : null,
    features.adMode === "standard" ? "Supported by ads" : null,
  ].filter((line): line is string => Boolean(line));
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
