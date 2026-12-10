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
    name?: string | null;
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

  const hasPercent = body.percent_off != null && Number.isFinite(Number(body.percent_off)) && Number(body.percent_off) > 0;
  const inrOff = body.amount_off_inr_paise != null ? Math.max(0, Math.round(Number(body.amount_off_inr_paise) || 0)) : 0;
  const usdOff = body.amount_off_usd_cents != null ? Math.max(0, Math.round(Number(body.amount_off_usd_cents) || 0)) : 0;
  const hasFixed = inrOff > 0 || usdOff > 0;
  if (!hasPercent && !hasFixed) {
    return Response.json({ error: "Set a percent off or a fixed amount off." }, { status: 400 });
  }
  if (hasPercent) {
    const pct = Math.round(Number(body.percent_off));
    if (pct < 1 || pct > 100) {
      return Response.json({ error: "Percent off must be between 1 and 100." }, { status: 400 });
    }
  }

  const displayName = body.name?.trim() || null;
  const row: Record<string, unknown> = {
    code,
    percent_off: hasPercent ? Math.round(Number(body.percent_off)) : null,
    amount_off_inr_paise: hasFixed ? inrOff || null : null,
    amount_off_usd_cents: hasFixed ? usdOff || null : null,
    regions: body.regions?.length ? body.regions : ["IN", "ROW"],
    valid_from: body.valid_from || null,
    valid_until: body.valid_until || null,
    max_redemptions: body.max_redemptions ?? null,
    active: body.active ?? true,
    // Always store display name in notes so create works before/without name-column migration.
    notes: displayName || body.notes || null,
  };

  let { data, error } = await supabase
    .from("promo_codes")
    .insert({ ...row, name: displayName })
    .select("*")
    .maybeSingle();

  // Fallback when `name` column has not been migrated yet.
  if (error && /name/i.test(error.message)) {
    const retry = await supabase.from("promo_codes").insert(row).select("*").maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (error.code === "23505") {
      return Response.json({ error: "That promo code already exists." }, { status: 409 });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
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
    name?: string | null;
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
  if ("name" in body || "notes" in body) {
    const displayName = ("name" in body ? body.name?.trim() : null) || body.notes || null;
    patch.notes = displayName;
    patch.name = displayName;
  }

  let { data, error } = await supabase
    .from("promo_codes")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .maybeSingle();

  if (error && /name/i.test(error.message)) {
    const { name: _ignored, ...withoutName } = patch;
    const retry = await supabase.from("promo_codes").update(withoutName).eq("id", body.id).select("*").maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ promo: data });
}
