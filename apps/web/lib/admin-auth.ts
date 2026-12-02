import { cookies } from "next/headers";
import { getServiceSupabase } from "./supabase-admin";

export const ADMIN_COOKIE = "dss-admin-token";

export function adminDashboardToken(): string | null {
  return process.env.ADMIN_DASHBOARD_TOKEN?.trim() || null;
}

export async function isAdminRequest(request?: Request): Promise<boolean> {
  const expected = adminDashboardToken();
  if (expected) {
    const header = request?.headers.get("authorization");
    if (header?.toLowerCase().startsWith("bearer ") && header.slice(7).trim() === expected) {
      return true;
    }
    const jar = await cookies();
    if (jar.get(ADMIN_COOKIE)?.value === expected) return true;
  }

  // Optional: Supabase user with profiles.role = admin (Bearer access token).
  const auth = request?.headers.get("authorization");
  const accessToken = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  if (!accessToken) return false;

  const supabase = getServiceSupabase();
  if (!supabase) return false;
  const { data: userData, error } = await supabase.auth.getUser(accessToken);
  if (error || !userData.user) return false;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  return profile?.role === "admin";
}

export async function requireAdmin(request?: Request): Promise<Response | null> {
  if (await isAdminRequest(request)) return null;
  return Response.json({ error: "Admin access required." }, { status: 401 });
}
