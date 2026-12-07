import { requirePermission } from "@/lib/admin-auth";
import { grantProLifetime } from "@/lib/billing/grant";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;

  const body = (await request.json()) as { userId?: string; email?: string; revoke?: boolean };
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

  if (body.revoke) {
    const { error } = await supabase
      .from("subscriptions")
      .upsert(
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
    return Response.json({ ok: true, revoked: true, userId });
  }

  const grant = await grantProLifetime({
    userId,
    provider: "manual",
    externalPaymentId: `manual-grant-${userId.slice(0, 8)}-${Date.now()}`,
    amountCents: 0,
    currency: "INR",
    raw: { reason: "admin_grant" },
  });
  if (grant.error) return Response.json({ error: grant.error }, { status: 500 });
  return Response.json({ ok: true, userId, paymentId: grant.paymentId });
}
