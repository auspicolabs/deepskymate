import { billingIntervalLabel, formatPlanPrice, planFeatureLines, type BillingRegion } from "@dss/core";
import { loadActivePlans, loadPlanCatalog } from "@/lib/billing/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const region: BillingRegion = url.searchParams.get("region") === "ROW" ? "ROW" : "IN";
  const [catalog, plans] = await Promise.all([loadPlanCatalog(), loadActivePlans()]);

  return Response.json(
    {
      region,
      plans: plans.map((plan) => ({
        ...plan,
        priceLabel: formatPlanPrice(plan, region),
        intervalLabel: billingIntervalLabel(plan.billingInterval),
        featureLines: planFeatureLines(plan.planKey, plan.features, plan.billingInterval),
      })),
      // Back-compat for older clients
      free: {
        ...catalog.free,
        priceLabel: formatPlanPrice(catalog.free, region),
      },
      pro: {
        ...catalog.pro,
        priceLabel: formatPlanPrice(catalog.pro, region),
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
