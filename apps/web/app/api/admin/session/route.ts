import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_COOKIE,
  ALL_ADMIN_PERMISSIONS,
  adminDashboardToken,
  createAnonAuthClient,
  resolveAdminSession,
} from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cookie(name: string, value: string, maxAge: number): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export async function GET(request: Request): Promise<Response> {
  const session = await resolveAdminSession(request);
  return Response.json(session);
}

export async function POST(request: Request): Promise<Response> {
  let body: { token?: string; email?: string; password?: string } = {};
  try {
    body = (await request.json()) as { token?: string; email?: string; password?: string };
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  // Owner / break-glass token
  if (body.token?.trim()) {
    const expected = adminDashboardToken();
    if (!expected) {
      return Response.json({ error: "ADMIN_DASHBOARD_TOKEN is not set on the server." }, { status: 503 });
    }
    if (body.token.trim() !== expected) {
      return Response.json({ error: "Invalid admin token." }, { status: 401 });
    }
    const response = Response.json({
      authenticated: true,
      mode: "owner",
      role: "owner",
      email: null,
      permissions: [...ALL_ADMIN_PERMISSIONS],
    });
    response.headers.append("set-cookie", cookie(ADMIN_COOKIE, expected, 60 * 60 * 24 * 14));
    response.headers.append("set-cookie", cookie(ADMIN_ACCESS_COOKIE, "", 0));
    return response;
  }

  // Team member email/password
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return Response.json({ error: "Provide an admin token or team email/password." }, { status: 400 });
  }

  const anon = createAnonAuthClient();
  if (!anon) {
    return Response.json({ error: "Supabase public env is not configured." }, { status: 503 });
  }

  const signedIn = await anon.auth.signInWithPassword({ email, password });
  if (signedIn.error || !signedIn.data.session) {
    return Response.json({ error: signedIn.error?.message ?? "Sign-in failed." }, { status: 401 });
  }

  // Validate they have dashboard permissions via service role.
  const probe = new Request(request.url, {
    headers: { authorization: `Bearer ${signedIn.data.session.access_token}` },
  });
  const session = await resolveAdminSession(probe);
  if (!session.authenticated) {
    return Response.json(
      { error: "This account is not a dashboard team member. Assign a role with admin permissions first." },
      { status: 403 },
    );
  }

  const response = Response.json(session);
  response.headers.append("set-cookie", cookie(ADMIN_ACCESS_COOKIE, signedIn.data.session.access_token, 60 * 60 * 24 * 7));
  response.headers.append("set-cookie", cookie(ADMIN_COOKIE, "", 0));
  return response;
}

export async function DELETE(): Promise<Response> {
  const response = Response.json({ authenticated: false, mode: null, role: null, email: null, permissions: [] });
  response.headers.append("set-cookie", cookie(ADMIN_COOKIE, "", 0));
  response.headers.append("set-cookie", cookie(ADMIN_ACCESS_COOKIE, "", 0));
  return response;
}
