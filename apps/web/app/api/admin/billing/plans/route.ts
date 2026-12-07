import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("plan_catalog").select("*").order("plan_key");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ plans: data ?? [] });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    plan_key?: string;
    title?: string;
    description?: string;
    price_inr_paise?: number;
    price_usd_cents?: number;
    features?: Record<string, unknown>;
    active?: boolean;
  };
  if (body.plan_key !== "free" && body.plan_key !== "pro") {
    return Response.json({ error: "plan_key must be free or pro." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("plan_catalog")
    .upsert({
      plan_key: body.plan_key,
      title: body.title ?? (body.plan_key === "pro" ? "Pro" : "Free"),
      description: body.description ?? "",
      price_inr_paise: body.price_inr_paise ?? 0,
      price_usd_cents: body.price_usd_cents ?? 0,
      features: body.features ?? {},
      active: body.active ?? true,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ plan: data });
}
