import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { getServiceSupabase } from "./supabase-admin";

export const ADMIN_COOKIE = "dss-admin-token";
export const ADMIN_ACCESS_COOKIE = "dss-admin-access";

export const ALL_ADMIN_PERMISSIONS = [
  "admin.dashboard",
  "admin.users",
  "admin.team",
  "admin.roles",
  "admin.subscriptions",
  "admin.ads",
  "admin.billing",
  "admin.revenue",
  "admin.content",
  "admin.flags",
  "admin.integrations",
] as const;

export type AdminPermission = (typeof ALL_ADMIN_PERMISSIONS)[number];

export type AdminSession = {
  authenticated: boolean;
  mode: "owner" | "team" | null;
  role: string | null;
  email: string | null;
  permissions: string[];
};

export function adminDashboardToken(): string | null {
  return process.env.ADMIN_DASHBOARD_TOKEN?.trim() || null;
}

function readBearer(request?: Request): string | null {
  const auth = request?.headers.get("authorization");
  if (!auth?.toLowerCase().startsWith("bearer ")) return null;
  return auth.slice(7).trim() || null;
}

async function permissionsForRole(role: string): Promise<string[]> {
  const supabase = getServiceSupabase();
  if (!supabase) return role === "admin" ? [...ALL_ADMIN_PERMISSIONS] : [];
  const { data } = await supabase.from("app_role_permissions").select("permission_key").eq("role_key", role);
  if (data?.length) return data.map((row) => row.permission_key);
  // Fallback before migration / seed: only classic admin role.
  return role === "admin" ? [...ALL_ADMIN_PERMISSIONS] : [];
}

export async function resolveAdminSession(request?: Request): Promise<AdminSession> {
  const empty: AdminSession = {
    authenticated: false,
    mode: null,
    role: null,
    email: null,
    permissions: [],
  };

  const expected = adminDashboardToken();
  const bearer = readBearer(request);
  const jar = await cookies();

  if (expected) {
    if (bearer === expected || jar.get(ADMIN_COOKIE)?.value === expected) {
      return {
        authenticated: true,
        mode: "owner",
        role: "owner",
        email: null,
        permissions: [...ALL_ADMIN_PERMISSIONS],
      };
    }
  }

  const accessToken = (bearer && bearer !== expected ? bearer : null) || jar.get(ADMIN_ACCESS_COOKIE)?.value || null;
  if (!accessToken) return empty;

  const supabase = getServiceSupabase();
  if (!supabase) return empty;
  const { data: userData, error } = await supabase.auth.getUser(accessToken);
  if (error || !userData.user) return empty;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  const role = profile?.role ?? "user";
  const permissions = await permissionsForRole(role);
  if (permissions.length === 0) return empty;

  return {
    authenticated: true,
    mode: "team",
    role,
    email: userData.user.email ?? null,
    permissions,
  };
}

export async function isAdminRequest(request?: Request): Promise<boolean> {
  const session = await resolveAdminSession(request);
  return session.authenticated;
}

export async function requireAdmin(request?: Request): Promise<Response | null> {
  if (await isAdminRequest(request)) return null;
  return Response.json({ error: "Admin access required." }, { status: 401 });
}

export async function requirePermission(
  request: Request | undefined,
  permission: AdminPermission | AdminPermission[],
): Promise<Response | null> {
  const session = await resolveAdminSession(request);
  if (!session.authenticated) {
    return Response.json({ error: "Admin access required." }, { status: 401 });
  }
  const needed = Array.isArray(permission) ? permission : [permission];
  const ok = needed.some((key) => session.permissions.includes(key));
  if (!ok) {
    return Response.json({ error: "You do not have permission for this action." }, { status: 403 });
  }
  return null;
}

export function createAnonAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
