"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AdminChrome } from "@/components/admin-chrome";
import { downloadCsv, stampFilename } from "@/lib/download-csv";

type PaymentRow = {
  id: string;
  user_id: string;
  provider: string;
  amount_cents: number;
  currency: string;
  status: string;
  external_payment_id: string | null;
  created_at: string;
};

export default function AdminRevenuePage() {
  return (
    <AdminChrome title="Revenue">
      <RevenueBody />
    </AdminChrome>
  );
}

function RevenueBody() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [inr, setInr] = useState(0);
  const [usd, setUsd] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/payments");
      if (!response.ok) {
        setMessage("Failed to load payments.");
        return;
      }
      const body = (await response.json()) as {
        payments?: PaymentRow[];
        totals?: { revenueInrPaise: number; revenueUsdCents: number };
      };
      setRows(body.payments ?? []);
      setInr(body.totals?.revenueInrPaise ?? 0);
      setUsd(body.totals?.revenueUsdCents ?? 0);
    })();
  }, []);

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          style={ghostBtn}
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              stampFilename("payments"),
              ["id", "user_id", "provider", "amount_cents", "currency", "status", "external_payment_id", "created_at"],
              rows.map((row) => ({
                id: row.id,
                user_id: row.user_id,
                provider: row.provider,
                amount_cents: row.amount_cents,
                currency: row.currency,
                status: row.status,
                external_payment_id: row.external_payment_id,
                created_at: row.created_at,
              })),
            )
          }
        >
          Export CSV
        </button>
      </div>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
        <div style={card}>
          <div style={kicker}>Succeeded INR</div>
          <div style={value}>₹{(inr / 100).toFixed(0)}</div>
        </div>
        <div style={card}>
          <div style={kicker}>Succeeded USD</div>
          <div style={value}>${(usd / 100).toFixed(0)}</div>
        </div>
      </div>
      {message ? <p style={{ color: "#f0a8a0", margin: 0 }}>{message}</p> : null}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <div key={row.id} style={card}>
            <strong>
              {row.currency} {(Number(row.amount_cents) / 100).toFixed(2)} · {row.status}
            </strong>
            <div style={muted}>
              {row.provider} · {row.external_payment_id ?? row.id} · {new Date(row.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 13, marginTop: 4 };
const card: CSSProperties = {
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
};
const kicker: CSSProperties = { fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", opacity: 0.7 };
const value: CSSProperties = { fontSize: 28, fontWeight: 600, marginTop: 6 };
const ghostBtn: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.9)",
  cursor: "pointer",
};
