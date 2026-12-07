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
  last_sign_in_at: string | null;
};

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

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p style={muted}>
        App customers (end users). Staff accounts are managed under <strong>Team</strong>.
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
                plan: row.plan,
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
        {rows.map((row) => (
          <div key={row.id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div>
                <strong>{row.display_name || row.email || row.id.slice(0, 8)}</strong>
                <div style={muted}>
                  {row.email ?? "no email"}
                  {row.banned ? " · banned" : ""} · plan {row.plan}
                  {row.subscription_status ? ` (${row.subscription_status})` : ""}
                  {row.last_sign_in_at
                    ? ` · last sign-in ${new Date(row.last_sign_in_at).toLocaleDateString()}`
                    : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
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
        ))}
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
  borderRadius: 8,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.85)",
  cursor: "pointer",
};
