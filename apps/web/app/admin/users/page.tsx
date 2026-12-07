"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";

type UserRow = {
  id: string;
  display_name: string | null;
  role: string;
  email: string | null;
  created_at: string;
  plan: string;
  subscription_status: string | null;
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

  async function reload(query = q) {
    const response = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`);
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

  async function setRole(userId: string, role: "user" | "admin") {
    setMessage(null);
    const response = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ user_id: userId, role }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setMessage(body.error ?? "Role update failed.");
      return;
    }
    setMessage(`Updated role to ${role}.`);
    await reload();
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <form onSubmit={onSearch} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email / username / id"
          style={input}
        />
        <button type="submit" style={primaryBtn}>
          Search
        </button>
      </form>
      {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <div key={row.id} style={card}>
            <strong>{row.display_name || row.email || row.id.slice(0, 8)}</strong>
            <div style={muted}>
              {row.email ?? "no email"} · role {row.role} · plan {row.plan}
              {row.subscription_status ? ` (${row.subscription_status})` : ""}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button type="button" style={ghostBtn} onClick={() => void setRole(row.id, "user")}>
                Make user
              </button>
              <button type="button" style={ghostBtn} onClick={() => void setRole(row.id, "admin")}>
                Make admin
              </button>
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
const input: CSSProperties = {
  flex: 1,
  minWidth: 220,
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
