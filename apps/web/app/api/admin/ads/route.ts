import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.ads");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("ad_placements").select("*").order("slot_key");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ placements: data ?? [] });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.ads");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    slot_key?: string;
    network?: string;
    unit_id?: string | null;
    enabled?: boolean;
    platforms?: string[];
    fill_priority?: number;
    notes?: string | null;
  };
  const slotKey = body.slot_key?.trim();
  if (!slotKey) return Response.json({ error: "slot_key is required." }, { status: 400 });

  const { data, error } = await supabase
    .from("ad_placements")
    .upsert({
      slot_key: slotKey,
      network: body.network?.trim() || "admob",
      unit_id: body.unit_id?.trim() || null,
      enabled: Boolean(body.enabled),
      platforms: body.platforms?.length ? body.platforms : ["ios", "android", "web"],
      fill_priority: body.fill_priority ?? 100,
      notes: body.notes ?? null,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  await writeAdminAudit({
    action: "ad_placement.upsert",
    entityType: "ad_placements",
    entityId: slotKey,
    meta: { enabled: Boolean(body.enabled) },
  });
  return Response.json({ placement: data });
}
