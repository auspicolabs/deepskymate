/**
 * Owner Panchang engine contract. Clients call the web proxy; the server holds the API key.
 */

export type PanchangRequest = {
  dateIso: string;
  latitudeDeg: number;
  longitudeDeg: number;
  timeZone: string;
};

export type PanchangDay = {
  dateIso: string;
  tithi: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  sunrise?: string;
  sunset?: string;
  moonrise?: string;
  moonset?: string;
  notes?: string;
};

export interface PanchangClient {
  getDay(request: PanchangRequest): Promise<PanchangDay>;
}

export class UnconfiguredPanchangClient implements PanchangClient {
  async getDay(_request: PanchangRequest): Promise<PanchangDay> {
    throw new Error("Panchang engine is not configured.");
  }
}

export type HttpPanchangClientOptions = {
  baseUrl: string;
  apiKey: string;
  /** Override fetch (tests). */
  fetchImpl?: typeof fetch;
  /** Default Authorization Bearer; set header name if the engine differs. */
  authHeader?: string;
  timeoutMs?: number;
};

/**
 * Framework-free HTTP client for the owner's Panchang engine.
 * Expects GET `{baseUrl}?date=&lat=&lon=&tz=` with Bearer auth by default.
 */
export class HttpPanchangClient implements PanchangClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly authHeader: string;
  private readonly timeoutMs: number;

  constructor(options: HttpPanchangClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.authHeader = options.authHeader ?? "Authorization";
    this.timeoutMs = options.timeoutMs ?? 12_000;
  }

  async getDay(request: PanchangRequest): Promise<PanchangDay> {
    const endpoint = new URL(this.baseUrl.includes("?") ? this.baseUrl : `${this.baseUrl}`);
    // If baseUrl is a path root, append /day; if it already looks like an endpoint, use as-is.
    if (!/[?&]/.test(this.baseUrl) && !/\/day\/?$/i.test(this.baseUrl)) {
      endpoint.pathname = `${endpoint.pathname.replace(/\/$/, "")}/day`;
    }
    endpoint.searchParams.set("date", request.dateIso);
    endpoint.searchParams.set("lat", String(request.latitudeDeg));
    endpoint.searchParams.set("lon", String(request.longitudeDeg));
    endpoint.searchParams.set("tz", request.timeZone);

    const headers: Record<string, string> = { accept: "application/json" };
    if (this.authHeader.toLowerCase() === "authorization") {
      headers.authorization = `Bearer ${this.apiKey}`;
    } else {
      headers[this.authHeader] = this.apiKey;
    }

    const response = await this.fetchImpl(endpoint.toString(), {
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      throw new Error(`Panchang engine returned ${response.status}.`);
    }
    return mapEnginePayload(await response.json(), request.dateIso);
  }
}

/** Map a loose engine JSON payload into our PanchangDay shape. */
export function mapEnginePayload(payload: unknown, fallbackDateIso: string): PanchangDay {
  const root = asRecord(payload) ?? {};
  const data = asRecord(root.data) ?? root;
  const dateIso = stringField(data, ["dateIso", "date", "day"]) ?? fallbackDateIso;
  return {
    dateIso,
    tithi: stringField(data, ["tithi", "Tithi"]) ?? "",
    nakshatra: stringField(data, ["nakshatra", "Nakshatra"]) ?? "",
    yoga: stringField(data, ["yoga", "Yoga"]) ?? "",
    karana: stringField(data, ["karana", "Karana"]) ?? "",
    sunrise: timeField(data, ["sunrise", "sunRise", "sun_rise"]),
    sunset: timeField(data, ["sunset", "sunSet", "sun_set"]),
    moonrise: timeField(data, ["moonrise", "moonRise", "moon_rise"]),
    moonset: timeField(data, ["moonset", "moonSet", "moon_set"]),
    notes: stringField(data, ["notes", "note"]) ?? undefined,
  };
}

/**
 * True when `time` is in the solar night: after sunset on the session date through the following sunrise.
 * Returns null when sunrise/sunset are missing so callers can fall back to astronomy-engine.
 */
export function isWithinSolarNight(time: Date, day: PanchangDay): boolean | null {
  const sunset = parseInstant(day.sunset);
  const sunrise = parseInstant(day.sunrise);
  if (!sunset || !sunrise) return null;
  // Observing night: sunset → next sunrise. If sunrise is before sunset on the clock, treat sunrise as next day.
  let dawn = sunrise;
  if (dawn.getTime() <= sunset.getTime()) {
    dawn = new Date(dawn.getTime() + 24 * 60 * 60 * 1000);
  }
  const t = time.getTime();
  return t >= sunset.getTime() && t < dawn.getTime();
}

/**
 * True when the Moon is above the horizon per rise/set.
 * Handles rise-before-set (moon up during the day) and set-before-rise (moon up overnight).
 * Returns null when rise/set are missing.
 */
export function isMoonUp(time: Date, day: PanchangDay): boolean | null {
  const rise = parseInstant(day.moonrise);
  const set = parseInstant(day.moonset);
  if (!rise && !set) return null;
  if (rise && !set) return time.getTime() >= rise.getTime();
  if (!rise && set) return time.getTime() < set.getTime();
  const riseMs = rise!.getTime();
  const setMs = set!.getTime();
  const t = time.getTime();
  if (riseMs <= setMs) {
    return t >= riseMs && t < setMs;
  }
  // Overnight: up before set or after rise.
  return t >= riseMs || t < setMs;
}

export function solarNightBounds(day: PanchangDay): { start: Date; end: Date } | null {
  const sunset = parseInstant(day.sunset);
  const sunrise = parseInstant(day.sunrise);
  if (!sunset || !sunrise) return null;
  let dawn = sunrise;
  if (dawn.getTime() <= sunset.getTime()) {
    dawn = new Date(dawn.getTime() + 24 * 60 * 60 * 1000);
  }
  return { start: sunset, end: dawn };
}

function parseInstant(value: string | undefined): Date | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringField(data: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function timeField(data: Record<string, unknown>, keys: string[]): string | undefined {
  const value = stringField(data, keys);
  return value ?? undefined;
}
