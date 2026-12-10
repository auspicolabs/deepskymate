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

type PlanOption = {
  planKey: string;
  title: string;
};

type InvoiceRow = {
  id: string;
  user_id: string | null;
  provider: string;
  amount_cents: number;
  currency: string;
  status: string;
  plan_key: string;
  created_at: string;
  download_url: string;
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
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const [subsRes, plansRes] = await Promise.all([
      fetch("/api/admin/subscriptions"),
      fetch("/api/admin/billing/plans"),
    ]);
    if (!subsRes.ok) {
      setMessage("Failed to load subscriptions.");
      return;
    }
    const subsBody = (await subsRes.json()) as { subscriptions?: SubRow[] };
    setRows(subsBody.subscriptions ?? []);
    if (plansRes.ok) {
      const plansBody = (await plansRes.json()) as {
        plans?: { plan_key: string; title: string }[];
      };
      setPlans(
        (plansBody.plans ?? []).map((plan) => ({
          planKey: plan.plan_key,
          title: plan.title,
        })),
      );
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function setPlan(userId: string, plan: string) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/billing/grant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, plan }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not update subscription.");
        return;
      }
      setMessage(`Updated plan to ${plan}.`);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function loadInvoices(userId: string) {
    setExpandedUser(userId);
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/invoices?user_id=${encodeURIComponent(userId)}`);
      const body = (await response.json().catch(() => ({}))) as { invoices?: InvoiceRow[]; error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not load invoices.");
        setInvoices([]);
        return;
      }
      setInvoices(body.invoices ?? []);
    } finally {
      setBusy(false);
    }
  }

  function money(amount: number, currency: string): string {
    const value = amount / 100;
    if (currency.toUpperCase() === "INR") return `₹${value.toFixed(value % 1 ? 2 : 0)}`;
    return `$${value.toFixed(value % 1 ? 2 : 0)}`;
  }

  const planOptions =
    plans.length > 0
      ? plans
      : [
          { planKey: "free", title: "Free" },
          { planKey: "pro", title: "Pro" },
        ];

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <p style={muted}>
          Change a user’s plan, or open invoices for download. Plan catalog is managed under{" "}
          <Link href="/admin/billing">Billing</Link>.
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
      {message ? <p style={{ color: "#9fd9e8", margin: 0 }}>{message}</p> : null}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <div key={row.user_id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <strong>{row.display_name || row.user_id.slice(0, 8)}</strong>
                <div style={muted}>
                  {row.status}
                  {row.provider ? ` · ${row.provider}` : ""} · {new Date(row.updated_at).toLocaleString()}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select
                  style={select}
                  value={row.plan}
                  disabled={busy}
                  onChange={(event) => void setPlan(row.user_id, event.target.value)}
                >
                  {!planOptions.some((plan) => plan.planKey === row.plan) ? (
                    <option value={row.plan}>{row.plan}</option>
                  ) : null}
                  {planOptions.map((plan) => (
                    <option key={plan.planKey} value={plan.planKey}>
                      {plan.title}
                    </option>
                  ))}
                </select>
                <button type="button" style={ghostBtn} disabled={busy} onClick={() => void loadInvoices(row.user_id)}>
                  Invoices
                </button>
              </div>
            </div>
            {expandedUser === row.user_id ? (
              <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                {invoices.length === 0 ? <p style={muted}>No invoices for this user.</p> : null}
                {invoices.map((invoice) => (
                  <div key={invoice.id} style={invoiceRow}>
                    <div style={{ minWidth: 0 }}>
                      <strong>
                        {money(invoice.amount_cents, invoice.currency)} · {invoice.status}
                      </strong>
                      <div style={muted}>
                        {invoice.plan_key} · {invoice.provider} · {new Date(invoice.created_at).toLocaleString()}
                      </div>
                    </div>
                    <a href={invoice.download_url} target="_blank" rel="noreferrer" style={ghostBtn}>
                      Download PDF
                    </a>
                  </div>
                ))}
              </div>
            ) : null}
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
const invoiceRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 10,
  flexWrap: "wrap",
  alignItems: "center",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(232,238,248,0.1)",
  background: "rgba(0,0,0,0.18)",
};
const ghostBtn: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.9)",
  cursor: "pointer",
  textDecoration: "none",
  fontSize: 13,
};
const select: CSSProperties = {
  minWidth: 140,
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "rgba(0,0,0,0.25)",
  color: "#e8eef8",
  padding: "8px 10px",
};
