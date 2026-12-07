import { withCors } from "@/lib/cors";
import { getServiceSupabase } from "@/lib/supabase-admin";

type Bucket = { resetAt: number; count: number };

const buckets = new Map<string, Bucket>();

const DEFAULT_LIMIT = 60;
const DEFAULT_WINDOW_MS = 60_000;

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function takeToken(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now >= current.resetAt) {
    buckets.set(key, { resetAt: now + windowMs, count: 1 });
    return { ok: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }
  if (current.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }
  current.count += 1;
  return { ok: true, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
}

export function bumpApiMetrics(input: {
  routeKey: string;
  requests?: number;
  rateLimited?: number;
  errors4xx?: number;
  errors5xx?: number;
}): void {
  const supabase = getServiceSupabase();
  if (!supabase) return;
  void supabase
    .rpc("bump_api_route_metrics", {
      p_route_key: input.routeKey,
      p_requests: input.requests ?? 0,
      p_rate_limited: input.rateLimited ?? 0,
      p_errors_4xx: input.errors4xx ?? 0,
      p_errors_5xx: input.errors5xx ?? 0,
    })
    .then(({ error }) => {
      if (error && process.env.NODE_ENV !== "production") {
        console.warn("[api-metrics]", error.message);
      }
    });
}

/** Rate-limit + record health counters for public planning APIs. */
export async function withPublicApiGuard(
  request: Request,
  routeKey: string,
  run: () => Promise<Response>,
  opts?: { limit?: number; windowMs?: number },
): Promise<Response> {
  const limit = opts?.limit ?? DEFAULT_LIMIT;
  const windowMs = opts?.windowMs ?? DEFAULT_WINDOW_MS;
  const key = `${routeKey}:${clientIp(request)}`;
  const token = takeToken(key, limit, windowMs);

  if (!token.ok) {
    bumpApiMetrics({ routeKey, requests: 1, rateLimited: 1 });
    return withCors(
      Response.json(
        { error: "Rate limit exceeded. Try again shortly." },
        {
          status: 429,
          headers: {
            "retry-after": String(token.retryAfterSec),
            "x-ratelimit-limit": String(limit),
          },
        },
      ),
    );
  }

  try {
    const response = await run();
    const status = response.status;
    bumpApiMetrics({
      routeKey,
      requests: 1,
      errors4xx: status >= 400 && status < 500 && status !== 429 ? 1 : 0,
      errors5xx: status >= 500 ? 1 : 0,
      rateLimited: status === 429 ? 1 : 0,
    });
    return response;
  } catch (error) {
    bumpApiMetrics({ routeKey, requests: 1, errors5xx: 1 });
    throw error;
  }
}
