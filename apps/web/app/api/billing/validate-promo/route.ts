import type { BillingRegion } from "@dss/core";
import { requireBillingUser } from "@/lib/billing/auth";
import { loadProPlan } from "@/lib/billing/catalog";
import { validatePromo } from "@/lib/billing/promos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const auth = await requireBillingUser(request);
  if ("error" in auth) return auth.error;

  let body: { region?: string; promoCode?: string } = {};
  try {
    body = (await request.json()) as { region?: string; promoCode?: string };
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const region: BillingRegion = body.region === "ROW" ? "ROW" : "IN";
  const plan = await loadProPlan();
  const baseAmount = region === "IN" ? plan.priceInrPaise : plan.priceUsdCents;
  const result = await validatePromo({
    code: body.promoCode ?? "",
    region,
    userId: auth.user.id,
    baseAmount,
  });

  if (!result.ok) return Response.json({ error: result.error }, { status: 400 });

  return Response.json({
    ok: true,
    code: result.promo.code,
    amount: result.amount,
    discount: result.discount,
    currency: result.currency,
    baseAmount,
  });
}
