import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.content");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("app_content").select("*").order("key");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ content: data ?? [] });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.content");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    key?: string;
    title?: string | null;
    body?: string;
    enabled?: boolean;
  };
  const key = body.key?.trim();
  if (!key) return Response.json({ error: "key is required." }, { status: 400 });

  const { data, error } = await supabase
    .from("app_content")
    .upsert({
      key,
      title: body.title ?? null,
      body: body.body ?? "",
      enabled: body.enabled ?? true,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAdminAudit({
    action: "app_content.upsert",
    entityType: "app_content",
    entityId: key,
  });
  return Response.json({ item: data });
}
