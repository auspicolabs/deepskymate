import { requirePermission } from "@/lib/admin-auth";
import { getPanchangConfigStatus, savePanchangConfig, testPanchangConnection } from "@/lib/panchang-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.integrations");
  if (denied) return denied;
  const status = await getPanchangConfigStatus();
  return Response.json(status);
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.integrations");
  if (denied) return denied;
  let body: { baseUrl?: string; apiKey?: string } = {};
  try {
    body = (await request.json()) as { baseUrl?: string; apiKey?: string };
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    const status = await savePanchangConfig({
      baseUrl: body.baseUrl ?? "",
      apiKey: body.apiKey,
    });
    return Response.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Save failed.";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.integrations");
  if (denied) return denied;
  let body: { dateIso?: string; latitudeDeg?: number; longitudeDeg?: number; timeZone?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const dateIso = body.dateIso ?? new Date().toISOString().slice(0, 10);
  const latitudeDeg = Number(body.latitudeDeg ?? 17.385);
  const longitudeDeg = Number(body.longitudeDeg ?? 78.4867);
  const timeZone = body.timeZone ?? "Asia/Kolkata";
  try {
    const day = await testPanchangConnection({
      dateIso,
      latitudeDeg,
      longitudeDeg,
      timeZone,
    });
    return Response.json({
      ok: true,
      sunrise: day.sunrise ?? null,
      sunset: day.sunset ?? null,
      moonrise: day.moonrise ?? null,
      moonset: day.moonset ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Test failed.";
    return Response.json({ ok: false, error: message }, { status: 502 });
  }
}
