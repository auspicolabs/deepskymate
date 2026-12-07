import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.flags");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("feature_flags").select("*").order("key");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ flags: data ?? [] });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.flags");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    key?: string;
    enabled?: boolean;
    description?: string | null;
  };
  const key = body.key?.trim();
  if (!key) return Response.json({ error: "key is required." }, { status: 400 });

  const { data, error } = await supabase
    .from("feature_flags")
    .upsert({
      key,
      enabled: Boolean(body.enabled),
      description: body.description ?? null,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAdminAudit({
    action: "feature_flag.upsert",
    entityType: "feature_flags",
    entityId: key,
    meta: { enabled: Boolean(body.enabled) },
  });
  return Response.json({ flag: data });
}
