"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AdminChrome } from "@/components/admin-chrome";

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

  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
      <StatCard label="Users" value={String(stats.users)} />
      <StatCard label="Active Pro" value={String(stats.activePro)} />
      <StatCard label="Succeeded payments" value={String(stats.succeededPayments)} />
      <StatCard label="Revenue INR" value={`₹${(stats.revenueInrPaise / 100).toFixed(0)}`} />
      <StatCard label="Revenue USD" value={`$${(stats.revenueUsdCents / 100).toFixed(0)}`} />
      <StatCard label="Ads enabled" value={`${stats.adsEnabled}/${stats.adsTotal}`} />
      <StatCard label="Flags on" value={`${stats.flagsEnabled}/${stats.flagsTotal}`} />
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
