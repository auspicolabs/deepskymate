import type { PanchangDay } from "@dss/core";

export async function fetchPanchangDay(input: {
  latitude: number;
  longitude: number;
  timeZone: string;
  dateIso: string;
  signal?: AbortSignal;
}): Promise<PanchangDay | null> {
  const params = new URLSearchParams({
    lat: input.latitude.toFixed(4),
    lon: input.longitude.toFixed(4),
    tz: input.timeZone,
    date: input.dateIso,
  });
  try {
    const response = await fetch(`/api/panchang?${params}`, { signal: input.signal });
    if (!response.ok) return null;
    const body = (await response.json()) as { day?: PanchangDay };
    return body.day ?? null;
  } catch {
    return null;
  }
}
