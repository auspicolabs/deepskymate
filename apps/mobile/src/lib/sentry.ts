/**
 * Optional React Native Sentry. Parallel to apps/web/lib/sentry.ts (different SDK).
 */
type SentryLike = {
  init: (options: { dsn: string; tracesSampleRate?: number }) => void;
  captureException: (error: unknown) => void;
};

let started = false;
let client: SentryLike | null = null;

async function loadSentry(): Promise<SentryLike | null> {
  if (client) return client;
  try {
    const importer = new Function("id", "return import(id)") as (id: string) => Promise<SentryLike>;
    client = await importer("@sentry/react-native");
    return client;
  } catch {
    return null;
  }
}

/** Optional crash reporting. No-ops until EXPO_PUBLIC_SENTRY_DSN is set and @sentry/react-native is installed. */
export function initMobileSentry(): void {
  if (started) return;
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;
  started = true;
  void loadSentry().then((Sentry) => {
    if (!Sentry) {
      started = false;
      return;
    }
    Sentry.init({
      dsn,
      tracesSampleRate: 0.1,
    });
  });
}

export function captureMobileException(error: unknown): void {
  if (!process.env.EXPO_PUBLIC_SENTRY_DSN?.trim()) return;
  void loadSentry().then((Sentry) => {
    Sentry?.captureException(error);
  });
}
