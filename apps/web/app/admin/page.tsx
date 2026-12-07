"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AdminChrome } from "@/components/admin-chrome";
import { downloadCsv, stampFilename } from "@/lib/download-csv";

type RouteHealth = {
  routeKey: string;
  requests: number;
  rateLimited: number;
  errors4xx: number;
  errors5xx: number;
};

type Stats = {
  users: number;
  activePro: number;
  succeededPayments: number;
  revenueInrPaise: number;
  revenueUsdCents: number;
  adsEnabled: number;
  adsTotal: number;
  flagsEnabled: number;
  flagsTotal: number;
  apiHealth?: {
    windowHours: number;
    requests: number;
    rateLimited: number;
    errors4xx: number;
    errors5xx: number;
    errorRatePct: number;
    routes: RouteHealth[];
  };
};

export default function AdminDashboardPage() {
  return (
    <AdminChrome title="Dashboard">
      <DashboardBody />
    </AdminChrome>
  );
}

function DashboardBody() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const response = await fetch("/api/admin/stats");
      if (!alive) return;
      if (!response.ok) {
        setError("Could not load stats.");
        setStats(null);
        return;
      }
      setStats((await response.json()) as Stats);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <p style={{ color: "#f0a8a0" }}>{error}</p>;
  if (!stats) return <p style={muted}>Loading…</p>;

  const health = stats.apiHealth;

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
        <StatCard label="Users" value={String(stats.users)} />
        <StatCard label="Active Pro" value={String(stats.activePro)} />
        <StatCard label="Succeeded payments" value={String(stats.succeededPayments)} />
        <StatCard label="Revenue INR" value={`₹${(stats.revenueInrPaise / 100).toFixed(0)}`} />
        <StatCard label="Revenue USD" value={`$${(stats.revenueUsdCents / 100).toFixed(0)}`} />
        <StatCard label="Ads enabled" value={`${stats.adsEnabled}/${stats.adsTotal}`} />
        <StatCard label="Flags on" value={`${stats.flagsEnabled}/${stats.flagsTotal}`} />
      </div>

      <section style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.05rem" }}>API health (24h)</h3>
            <p style={{ ...muted, margin: "4px 0 0" }}>
              Public routes: sky, weather, geocode, place. Counters persist after the metrics migration is applied.
            </p>
          </div>
          {health?.routes?.length ? (
            <button
              type="button"
              style={ghostBtn}
              onClick={() =>
                downloadCsv(
                  stampFilename("api-health-24h"),
                  ["route", "requests", "rate_limited", "errors_4xx", "errors_5xx"],
                  health.routes.map((row) => ({
                    route: row.routeKey,
                    requests: row.requests,
                    rate_limited: row.rateLimited,
                    errors_4xx: row.errors4xx,
                    errors_5xx: row.errors5xx,
                  })),
                )
              }
            >
              Export CSV
            </button>
          ) : null}
        </div>

        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <StatCard label="Requests" value={String(health?.requests ?? 0)} />
          <StatCard label="Rate-limit hits" value={String(health?.rateLimited ?? 0)} />
          <StatCard label="4xx" value={String(health?.errors4xx ?? 0)} />
          <StatCard label="5xx" value={String(health?.errors5xx ?? 0)} />
          <StatCard label="Error rate" value={`${(health?.errorRatePct ?? 0).toFixed(2)}%`} />
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {(health?.routes ?? []).map((row) => (
            <div key={row.routeKey} style={card}>
              <strong>/{row.routeKey}</strong>
              <div style={muted}>
                {row.requests} req · {row.rateLimited} rate-limited · {row.errors4xx} 4xx · {row.errors5xx} 5xx
              </div>
            </div>
          ))}
          {!health?.routes?.length ? (
            <p style={muted}>No API traffic recorded in the last 24 hours yet.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", opacity: 0.7 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600, marginTop: 6 }}>{value}</div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 14 };
const card: CSSProperties = {
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
};
const ghostBtn: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.9)",
  cursor: "pointer",
};
