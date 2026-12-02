import { ADMIN_COOKIE, adminDashboardToken, isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const ok = await isAdminRequest(request);
  return Response.json({ authenticated: ok });
}

export async function POST(request: Request): Promise<Response> {
  const expected = adminDashboardToken();
  if (!expected) {
    return Response.json(
      { error: "ADMIN_DASHBOARD_TOKEN is not set on the server." },
      { status: 503 },
    );
  }
  let body: { token?: string } = {};
  try {
    body = (await request.json()) as { token?: string };
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if ((body.token ?? "").trim() !== expected) {
    return Response.json({ error: "Invalid admin token." }, { status: 401 });
  }
  const response = Response.json({ authenticated: true });
  response.headers.append(
    "set-cookie",
    `${ADMIN_COOKIE}=${encodeURIComponent(expected)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}`,
  );
  return response;
}

export async function DELETE(): Promise<Response> {
  const response = Response.json({ authenticated: false });
  response.headers.append("set-cookie", `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return response;
}
