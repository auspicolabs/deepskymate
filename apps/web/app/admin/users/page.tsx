"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";
import { downloadCsv, stampFilename } from "@/lib/download-csv";

type UserRow = {
  id: string;
  display_name: string | null;
  role: string;
  email: string | null;
  banned: boolean;
  created_at: string;
  plan: string;
  subscription_status: string | null;
  provider?: string | null;
  last_sign_in_at: string | null;
};

function effectivePlan(row: UserRow): string {
  if (row.subscription_status === "active" || row.subscription_status === "trialing") {
    return row.plan || "free";
  }
  return "free";
}

export default function AdminUsersPage() {
  return (
    <AdminChrome title="Users">
      <UsersBody />
    </AdminChrome>
  );
}

function UsersBody() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<UserRow[]>([]);
  const [planOptions, setPlanOptions] = useState<{ planKey: string; title: string }[]>([
    { planKey: "free", title: "Free" },
    { planKey: "pro", title: "Pro" },
  ]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload(query = q) {
    const response = await fetch(`/api/admin/users?end=1&q=${encodeURIComponent(query)}`);
    if (!response.ok) {
      setMessage("Failed to load users.");
      return;
    }
    const body = (await response.json()) as { users?: UserRow[] };
    setRows(body.users ?? []);
  }

  useEffect(() => {
    void reload("");
    void (async () => {
      const response = await fetch("/api/admin/billing/plans");
      if (!response.ok) return;
      const body = (await response.json()) as { plans?: { plan_key: string; title: string }[] };
      if (body.plans?.length) {
        setPlanOptions(body.plans.map((plan) => ({ planKey: plan.plan_key, title: plan.title })));
      }
    })();
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    await reload(q);
  }

  async function patchUser(userId: string, patch: Record<string, unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: userId, ...patch }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Update failed.");
        return;
      }
      setMessage("Updated.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function setSubscription(userId: string, plan: string, current: string) {
    if (plan === current) return;
    const label = planOptions.find((row) => row.planKey === plan)?.title ?? plan;
    if (!window.confirm(`Set this user to ${label}?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/billing/grant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, plan }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not change subscription.");
        return;
      }
      setMessage(`Updated plan to ${label}.`);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p style={muted}>
        App customers (end users). Staff accounts are managed under <strong>Team</strong>. Change Plan to grant or revoke
        Pro without opening Billing.
      </p>

      <form onSubmit={onSearch} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email / username / id"
          style={{ ...input, flex: 1, minWidth: 220 }}
        />
        <button type="submit" style={primaryBtn}>
          Search
        </button>
        <button
          type="button"
          style={ghostBtn}
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              stampFilename("end-users"),
              ["id", "email", "display_name", "plan", "subscription_status", "banned", "last_sign_in_at", "created_at"],
              rows.map((row) => ({
                id: row.id,
                email: row.email,
                display_name: row.display_name,
                plan: effectivePlan(row),
                subscription_status: row.subscription_status,
                banned: row.banned,
                last_sign_in_at: row.last_sign_in_at,
                created_at: row.created_at,
              })),
            )
          }
        >
          Export CSV
        </button>
      </form>

      {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}

      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => {
          const plan = effectivePlan(row);
          return (
            <div key={row.id} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ display: "grid", gap: 6, minWidth: 0, flex: "1 1 220px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong>{row.display_name || row.email || row.id.slice(0, 8)}</strong>
                    <span style={plan !== "free" ? planBadgePro : planBadgeFree}>
                      {planOptions.find((row) => row.planKey === plan)?.title ?? plan}
                    </span>
                    {row.banned ? <span style={bannedBadge}>Banned</span> : null}
                  </div>
                  <div style={muted}>
                    {row.email ?? "no email"}
                    {row.subscription_status ? ` · status ${row.subscription_status}` : " · no subscription row"}
                    {row.provider ? ` · ${row.provider}` : ""}
                    {row.last_sign_in_at
                      ? ` · last sign-in ${new Date(row.last_sign_in_at).toLocaleDateString()}`
                      : ""}
                  </div>
                </div>

                <div style={actionsRow}>
                  <select
                    value={plan}
                    disabled={busy}
                    style={select}
                    aria-label={`Plan for ${row.email ?? row.id}`}
                    onChange={(event) => void setSubscription(row.id, event.target.value, plan)}
                  >
                    {!planOptions.some((option) => option.planKey === plan) ? (
                      <option value={plan}>{plan}</option>
                    ) : null}
                    {planOptions.map((option) => (
                      <option key={option.planKey} value={option.planKey}>
                        {option.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    style={ghostBtn}
                    disabled={busy}
                    onClick={() => void patchUser(row.id, { banned: !row.banned })}
                  >
                    {row.banned ? "Unban" : "Ban"}
                  </button>
                  <button
                    type="button"
                    style={ghostBtn}
                    disabled={busy}
                    onClick={() => {
                      const next = window.prompt("New password (min 8 chars)", "");
                      if (!next) return;
                      void patchUser(row.id, { password: next });
                    }}
                  >
                    Reset password
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {rows.length === 0 ? <p style={muted}>No end users matched.</p> : null}
      </div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 13, marginTop: 0 };
const card: CSSProperties = {
  display: "grid",
  gap: 10,
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
};
const input: CSSProperties = {
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(232,238,248,0.18)",
  background: "rgba(8,12,22,0.85)",
  color: "#e8eef8",
};
const select: CSSProperties = {
  ...input,
  padding: "6px 10px",
  minWidth: 88,
  height: 34,
};
const actionsRow: CSSProperties = {
  display: "flex",
  flexDirection: "row",
  flexWrap: "nowrap",
  alignItems: "center",
  gap: 8,
  flex: "0 0 auto",
};
const planBadgeFree: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 8px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 650,
  color: "rgba(232,238,248,0.9)",
  background: "rgba(232,238,248,0.12)",
  border: "1px solid rgba(232,238,248,0.18)",
};
const planBadgePro: CSSProperties = {
  ...planBadgeFree,
  color: "#0a5566",
  background: "#7ad0e7",
  borderColor: "transparent",
};
const bannedBadge: CSSProperties = {
  ...planBadgeFree,
  color: "#ffd0d0",
  background: "rgba(220,80,80,0.25)",
  borderColor: "rgba(255,140,140,0.35)",
};
const primaryBtn: CSSProperties = {
  padding: "10px 14px",
  borderRadius: 10,
  border: "none",
  background: "#7ad0e7",
  color: "#0a5566",
  fontWeight: 600,
  cursor: "pointer",
};
const ghostBtn: CSSProperties = {
  padding: "6px 10px",
  height: 34,
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.85)",
  cursor: "pointer",
  whiteSpace: "nowrap",
  flex: "0 0 auto",
};
