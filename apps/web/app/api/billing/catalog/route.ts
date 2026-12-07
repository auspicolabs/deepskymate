import { formatPlanPrice, type BillingRegion } from "@dss/core";
import { loadPlanCatalog } from "@/lib/billing/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const region: BillingRegion = url.searchParams.get("region") === "ROW" ? "ROW" : "IN";
  const catalog = await loadPlanCatalog();
  return Response.json({
    region,
    plans: {
      free: {
        ...catalog.free,
        priceLabel: formatPlanPrice(catalog.free, region),
      },
      pro: {
        ...catalog.pro,
        priceLabel: formatPlanPrice(catalog.pro, region),
      },
    },
  });
}
