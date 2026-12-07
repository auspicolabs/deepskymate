import { requirePermission } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("promo_codes").select("*").order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ promos: data ?? [] });
}

export async function POST(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    code?: string;
    percent_off?: number | null;
    amount_off_inr_paise?: number | null;
    amount_off_usd_cents?: number | null;
    regions?: string[];
    valid_from?: string | null;
    valid_until?: string | null;
    max_redemptions?: number | null;
    active?: boolean;
    notes?: string | null;
  };

  const code = (body.code ?? "").trim().toUpperCase();
  if (!code) return Response.json({ error: "Code is required." }, { status: 400 });

  const { data, error } = await supabase
    .from("promo_codes")
    .insert({
      code,
      percent_off: body.percent_off ?? null,
      amount_off_inr_paise: body.amount_off_inr_paise ?? null,
      amount_off_usd_cents: body.amount_off_usd_cents ?? null,
      regions: body.regions?.length ? body.regions : ["IN", "ROW"],
      valid_from: body.valid_from || null,
      valid_until: body.valid_until || null,
      max_redemptions: body.max_redemptions ?? null,
      active: body.active ?? true,
      notes: body.notes ?? null,
    })
    .select("*")
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ promo: data });
}

export async function PATCH(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    id?: string;
    active?: boolean;
    percent_off?: number | null;
    amount_off_inr_paise?: number | null;
    amount_off_usd_cents?: number | null;
    regions?: string[];
    valid_from?: string | null;
    valid_until?: string | null;
    max_redemptions?: number | null;
    notes?: string | null;
  };
  if (!body.id) return Response.json({ error: "id is required." }, { status: 400 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.active === "boolean") patch.active = body.active;
  if ("percent_off" in body) patch.percent_off = body.percent_off;
  if ("amount_off_inr_paise" in body) patch.amount_off_inr_paise = body.amount_off_inr_paise;
  if ("amount_off_usd_cents" in body) patch.amount_off_usd_cents = body.amount_off_usd_cents;
  if (body.regions) patch.regions = body.regions;
  if ("valid_from" in body) patch.valid_from = body.valid_from;
  if ("valid_until" in body) patch.valid_until = body.valid_until;
  if ("max_redemptions" in body) patch.max_redemptions = body.max_redemptions;
  if ("notes" in body) patch.notes = body.notes;

  const { data, error } = await supabase
    .from("promo_codes")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ promo: data });
}
