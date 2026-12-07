"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { AdminChrome } from "@/components/admin-chrome";
import { downloadCsv, stampFilename } from "@/lib/download-csv";

type SubRow = {
  user_id: string;
  plan: string;
  status: string;
  provider: string | null;
  display_name: string | null;
  updated_at: string;
};

export default function AdminSubscriptionsPage() {
  return (
    <AdminChrome title="Subscriptions">
      <SubsBody />
    </AdminChrome>
  );
}

function SubsBody() {
  const [rows, setRows] = useState<SubRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/subscriptions");
      if (!response.ok) {
        setMessage("Failed to load subscriptions.");
        return;
      }
      const body = (await response.json()) as { subscriptions?: SubRow[] };
      setRows(body.subscriptions ?? []);
    })();
  }, []);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <p style={muted}>
          Manual Pro grant/revoke is on <Link href="/admin/billing">Billing</Link>.
        </p>
        <button
          type="button"
          style={ghostBtn}
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              stampFilename("subscriptions"),
              ["user_id", "display_name", "plan", "status", "provider", "updated_at"],
              rows.map((row) => ({
                user_id: row.user_id,
                display_name: row.display_name,
                plan: row.plan,
                status: row.status,
                provider: row.provider,
                updated_at: row.updated_at,
              })),
            )
          }
        >
          Export CSV
        </button>
      </div>
      {message ? <p style={{ color: "#f0a8a0", margin: 0 }}>{message}</p> : null}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <div key={row.user_id} style={card}>
            <strong>{row.display_name || row.user_id.slice(0, 8)}</strong>
            <div style={muted}>
              {row.plan} · {row.status}
              {row.provider ? ` · ${row.provider}` : ""}
            </div>
          </div>
        ))}
        {rows.length === 0 ? <p style={muted}>No subscriptions yet.</p> : null}
      </div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 13, margin: 0 };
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
