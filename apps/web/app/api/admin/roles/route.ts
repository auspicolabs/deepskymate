import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.roles");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const [{ data: roles, error: rolesError }, { data: permissions, error: permsError }, { data: links, error: linksError }] =
    await Promise.all([
      supabase.from("app_roles").select("*").order("key"),
      supabase.from("app_permissions").select("*").order("key"),
      supabase.from("app_role_permissions").select("role_key, permission_key"),
    ]);

  if (rolesError || permsError || linksError) {
    return Response.json(
      { error: rolesError?.message ?? permsError?.message ?? linksError?.message ?? "Load failed." },
      { status: 500 },
    );
  }

  const matrix: Record<string, string[]> = {};
  for (const row of links ?? []) {
    if (!matrix[row.role_key]) matrix[row.role_key] = [];
    matrix[row.role_key].push(row.permission_key);
  }

  return Response.json({
    roles: roles ?? [],
    permissions: permissions ?? [],
    matrix,
  });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.roles");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    role_key?: string;
    title?: string;
    description?: string;
    permissions?: string[];
  };

  const roleKey = body.role_key?.trim().toLowerCase();
  if (!roleKey || !/^[a-z][a-z0-9_]{0,31}$/.test(roleKey)) {
    return Response.json({ error: "role_key must be a short lowercase slug." }, { status: 400 });
  }

  const { error: roleError } = await supabase.from("app_roles").upsert({
    key: roleKey,
    title: body.title?.trim() || roleKey,
    description: body.description ?? "",
    updated_at: new Date().toISOString(),
  });
  if (roleError) return Response.json({ error: roleError.message }, { status: 500 });

  if (Array.isArray(body.permissions)) {
    await supabase.from("app_role_permissions").delete().eq("role_key", roleKey);
    const rows = body.permissions
      .map((key) => key.trim())
      .filter(Boolean)
      .map((permission_key) => ({ role_key: roleKey, permission_key }));
    if (rows.length) {
      const { error: linkError } = await supabase.from("app_role_permissions").insert(rows);
      if (linkError) return Response.json({ error: linkError.message }, { status: 500 });
    }
  }

  await writeAdminAudit({
    action: "role.upsert",
    entityType: "app_roles",
    entityId: roleKey,
    meta: { permissions: body.permissions ?? null },
  });

  return Response.json({ ok: true });
}

export async function DELETE(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.roles");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const roleKey = (url.searchParams.get("role_key") ?? "").trim().toLowerCase();
  if (!roleKey) return Response.json({ error: "role_key is required." }, { status: 400 });

  const { data: role } = await supabase.from("app_roles").select("is_system").eq("key", roleKey).maybeSingle();
  if (role?.is_system) {
    return Response.json({ error: "System roles cannot be deleted." }, { status: 400 });
  }

  const { count } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("role", roleKey);
  if ((count ?? 0) > 0) {
    return Response.json({ error: "Role is assigned to users. Reassign them first." }, { status: 400 });
  }

  const { error } = await supabase.from("app_roles").delete().eq("key", roleKey);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAdminAudit({
    action: "role.delete",
    entityType: "app_roles",
    entityId: roleKey,
  });
  return Response.json({ ok: true });
}
