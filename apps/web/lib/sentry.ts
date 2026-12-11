"use client";

/**
 * Optional browser Sentry. Intentionally separate from mobile (@sentry/react-native).
 * Shared pattern only — no isomorphic package (SDK packages differ).
 */
type SentryLike = {
  init: (options: { dsn: string; environment?: string; tracesSampleRate?: number }) => void;
  captureException: (error: unknown) => void;
};

let started = false;
let client: SentryLike | null = null;

async function loadSentry(): Promise<SentryLike | null> {
  if (client) return client;
  try {
    const importer = new Function("id", "return import(id)") as (id: string) => Promise<SentryLike>;
    client = await importer("@sentry/browser");
    return client;
  } catch {
    return null;
  }
}

/** Optional browser crash reporting. No-ops until NEXT_PUBLIC_SENTRY_DSN is set and @sentry/browser is installed. */
export function initWebSentry(): void {
  if (started || typeof window === "undefined") return;
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;
  started = true;
  void loadSentry().then((Sentry) => {
    if (!Sentry) {
      started = false;
      return;
    }
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0.1,
    });
  });
}

export function captureWebException(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()) return;
  void loadSentry().then((Sentry) => {
    Sentry?.captureException(error);
  });
}
