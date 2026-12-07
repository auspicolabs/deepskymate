import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const teamOnly = url.searchParams.get("team") === "1";
  const endOnly = url.searchParams.get("end") === "1";
  const denied = await requirePermission(request, teamOnly ? "admin.team" : "admin.users");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));

  const [{ data: profiles, error }, { data: roles }, { data: rolePerms }, usersRes] = await Promise.all([
    supabase.from("profiles").select("id, display_name, role, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("app_roles").select("key, title").order("key"),
    supabase.from("app_role_permissions").select("role_key"),
    supabase.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const dashboardRoles = new Set(
    (rolePerms ?? []).map((row) => row.role_key).concat(["admin", "support"]),
  );

  const ids = (profiles ?? []).map((row) => row.id);
  const { data: subs } = ids.length
    ? await supabase.from("subscriptions").select("user_id, plan, status, provider").in("user_id", ids)
    : { data: [] as { user_id: string; plan: string; status: string; provider: string | null }[] };

  const authById = new Map(
    (usersRes.data?.users ?? []).map((user) => [
      user.id,
      {
        email: user.email ?? null,
        banned: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now()),
        last_sign_in_at: user.last_sign_in_at ?? null,
      },
    ]),
  );
  const subById = new Map((subs ?? []).map((row) => [row.user_id, row]));

  let rows = (profiles ?? []).map((profile) => {
    const auth = authById.get(profile.id);
    const sub = subById.get(profile.id);
    return {
      id: profile.id,
      display_name: profile.display_name,
      role: profile.role ?? "user",
      email: auth?.email ?? null,
      banned: auth?.banned ?? false,
      last_sign_in_at: auth?.last_sign_in_at ?? null,
      created_at: profile.created_at,
      plan: sub?.plan ?? "free",
      subscription_status: sub?.status ?? null,
      provider: sub?.provider ?? null,
    };
  });

  if (teamOnly) {
    rows = rows.filter((row) => dashboardRoles.has(row.role) && row.role !== "user");
  } else if (endOnly) {
    rows = rows.filter((row) => row.role === "user" || !dashboardRoles.has(row.role));
  }

  if (q) {
    rows = rows.filter((row) => {
      const hay = `${row.email ?? ""} ${row.display_name ?? ""} ${row.id}`.toLowerCase();
      return hay.includes(q);
    });
  }

  return Response.json({
    users: rows.slice(0, limit),
    roles: roles ?? [
      { key: "support", title: "Support" },
      { key: "admin", title: "Admin" },
    ],
  });
}

export async function POST(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.team");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    email?: string;
    password?: string;
    username?: string;
    role?: string;
  };
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  const username = body.username?.trim() ?? "";
  const role = (body.role ?? "support").trim().toLowerCase() || "support";

  if (!email || !email.includes("@")) return Response.json({ error: "Valid email is required." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  if (role === "user") {
    return Response.json({ error: "Pick a dashboard role (not the end-user app role)." }, { status: 400 });
  }

  const created = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: username ? { display_name: username, username } : {},
  });
  if (created.error || !created.data.user) {
    return Response.json({ error: created.error?.message ?? "Could not create user." }, { status: 400 });
  }

  const userId = created.data.user.id;
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: userId,
    display_name: username || null,
    role,
  });
  if (profileError) {
    return Response.json({ error: profileError.message }, { status: 500 });
  }

  await writeAdminAudit({
    action: "user.create",
    entityType: "profiles",
    entityId: userId,
    meta: { email, role },
  });

  return Response.json({ user: { id: userId, email, role, display_name: username || null } });
}

export async function PATCH(request: Request): Promise<Response> {
  const body = (await request.json()) as {
    user_id?: string;
    role?: string;
    display_name?: string | null;
    banned?: boolean;
    password?: string;
  };
  if (!body.user_id) return Response.json({ error: "user_id is required." }, { status: 400 });

  // Role changes need Team. Ban/password allowed with Users or Team.
  const denied = await requirePermission(
    request,
    body.role != null ? "admin.team" : ["admin.users", "admin.team"],
  );
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  if (body.role != null) {
    const role = body.role.trim().toLowerCase();
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(role)) {
      return Response.json({ error: "Invalid role key." }, { status: 400 });
    }
    const { error } = await supabase.from("profiles").update({ role }).eq("id", body.user_id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    await writeAdminAudit({
      action: "user.role_update",
      entityType: "profiles",
      entityId: body.user_id,
      meta: { role },
    });
  }

  if (body.display_name !== undefined) {
    const displayName = body.display_name?.trim() || null;
    const { error } = await supabase.from("profiles").update({ display_name: displayName }).eq("id", body.user_id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    await supabase.auth.admin.updateUserById(body.user_id, {
      user_metadata: { display_name: displayName, username: displayName },
    });
    await writeAdminAudit({
      action: "user.profile_update",
      entityType: "profiles",
      entityId: body.user_id,
      meta: { display_name: displayName },
    });
  }

  if (typeof body.banned === "boolean") {
    const updated = await supabase.auth.admin.updateUserById(body.user_id, {
      ban_duration: body.banned ? "876000h" : "none",
    });
    if (updated.error) return Response.json({ error: updated.error.message }, { status: 500 });
    await writeAdminAudit({
      action: body.banned ? "user.ban" : "user.unban",
      entityType: "auth.users",
      entityId: body.user_id,
    });
  }

  if (body.password) {
    if (body.password.length < 8) {
      return Response.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    const updated = await supabase.auth.admin.updateUserById(body.user_id, { password: body.password });
    if (updated.error) return Response.json({ error: updated.error.message }, { status: 500 });
    await writeAdminAudit({
      action: "user.password_reset",
      entityType: "auth.users",
      entityId: body.user_id,
    });
  }

  return Response.json({ ok: true });
}

export async function DELETE(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.team");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const userId = (url.searchParams.get("user_id") ?? "").trim();
  if (!userId) return Response.json({ error: "user_id is required." }, { status: 400 });

  const deleted = await supabase.auth.admin.deleteUser(userId);
  if (deleted.error) return Response.json({ error: deleted.error.message }, { status: 500 });

  await writeAdminAudit({
    action: "user.delete",
    entityType: "auth.users",
    entityId: userId,
  });
  return Response.json({ ok: true });
}
