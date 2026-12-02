import type { PanchangDay } from "@dss/core";
import { corsPreflight, withCors } from "@/lib/cors";
import { fetchPanchangDay } from "@/lib/panchang-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(): Response {
  return corsPreflight();
}

type CacheEntry = { at: number; day: PanchangDay };

const cache = new Map<string, CacheEntry>();
const ONE_HOUR = 60 * 60 * 1000;

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const latitude = Number(url.searchParams.get("lat"));
  const longitude = Number(url.searchParams.get("lon"));
  const timeZone = url.searchParams.get("tz") ?? "";
  const dateIso = url.searchParams.get("date") ?? "";

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return withCors(Response.json({ error: "Latitude is out of range." }, { status: 400 }));
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return withCors(Response.json({ error: "Longitude is out of range." }, { status: 400 }));
  }
  if (!isZone(timeZone)) {
    return withCors(Response.json({ error: "Timezone is not recognised." }, { status: 400 }));
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    return withCors(Response.json({ error: "Date must be YYYY-MM-DD." }, { status: 400 }));
  }

  const key = `${latitude.toFixed(2)}|${longitude.toFixed(2)}|${timeZone}|${dateIso}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ONE_HOUR) {
    return withCors(Response.json({ day: hit.day, cached: true }, { headers: cacheHeaders() }));
  }

  try {
    const day = await fetchPanchangDay({
      dateIso,
      latitudeDeg: latitude,
      longitudeDeg: longitude,
      timeZone,
    });
    cache.set(key, { at: Date.now(), day });
    return withCors(Response.json({ day, cached: false }, { headers: cacheHeaders() }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Panchang request failed.";
    const status = /not configured/i.test(message) ? 503 : 502;
    return withCors(Response.json({ error: message }, { status }));
  }
}

function cacheHeaders(): HeadersInit {
  return { "cache-control": "public, max-age=3600" };
}

function isZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}
