import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { loadActivePlans } from "@/lib/billing/catalog";
import { grantProLifetime } from "@/lib/billing/grant";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  // Users tab and Billing both need to set plans manually.
  const denied = await requirePermission(request, ["admin.billing", "admin.users", "admin.subscriptions"]);
  if (denied) return denied;

  const body = (await request.json()) as {
    userId?: string;
    email?: string;
    revoke?: boolean;
    plan?: string;
  };
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  let userId = body.userId?.trim() || "";
  if (!userId && body.email?.trim()) {
    const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const found = data.users.find((user) => user.email?.toLowerCase() === body.email!.trim().toLowerCase());
    if (!found) return Response.json({ error: "User not found for that email." }, { status: 404 });
    userId = found.id;
  }
  if (!userId) return Response.json({ error: "userId or email is required." }, { status: 400 });

  const requestedPlan = (body.plan?.trim().toLowerCase() || (body.revoke ? "free" : "pro")).replace(/[^a-z0-9_]/g, "");
  const revoke = body.revoke === true || requestedPlan === "free";

  if (revoke) {
    const { error } = await supabase.from("subscriptions").upsert(
      {
        user_id: userId,
        plan: "free",
        status: "canceled",
        provider: "manual",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) return Response.json({ error: error.message }, { status: 500 });
    await writeAdminAudit({
      action: "subscription.set_plan",
      entityType: "subscriptions",
      entityId: userId,
      meta: { plan: "free", status: "canceled" },
    });
    return Response.json({ ok: true, revoked: true, userId, plan: "free" });
  }

  const plans = await loadActivePlans();
  const plan = plans.find((row) => row.planKey === requestedPlan);
  if (!plan) return Response.json({ error: `Unknown plan: ${requestedPlan}` }, { status: 400 });

  const grant = await grantProLifetime({
    userId,
    provider: "manual",
    planKey: requestedPlan,
    externalPaymentId: `manual-grant-${requestedPlan}-${userId.slice(0, 8)}-${Date.now()}`,
    amountCents: 0,
    currency: "INR",
    raw: { reason: "admin_grant", plan_key: requestedPlan },
  });
  if (grant.error) return Response.json({ error: grant.error }, { status: 500 });
  await writeAdminAudit({
    action: "subscription.set_plan",
    entityType: "subscriptions",
    entityId: userId,
    meta: { plan: requestedPlan, paymentId: grant.paymentId },
  });
  return Response.json({ ok: true, userId, plan: requestedPlan, paymentId: grant.paymentId });
}
