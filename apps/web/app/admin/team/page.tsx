"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";
import { downloadCsv, stampFilename } from "@/lib/download-csv";

type RoleOption = { key: string; title: string };

type MemberRow = {
  id: string;
  display_name: string | null;
  role: string;
  email: string | null;
  banned: boolean;
  created_at: string;
  plan: string;
  subscription_status: string | null;
};

export default function AdminTeamPage() {
  return (
    <AdminChrome title="Team members">
      <TeamBody />
    </AdminChrome>
  );
}

function TeamBody() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([
    { key: "support", title: "Support" },
    { key: "admin", title: "Admin" },
  ]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("support");

  async function reload(query = q) {
    const response = await fetch(`/api/admin/users?team=1&q=${encodeURIComponent(query)}`);
    if (!response.ok) {
      setMessage("Failed to load team members.");
      return;
    }
    const body = (await response.json()) as { users?: MemberRow[]; roles?: RoleOption[] };
    setRows(body.users ?? []);
    const dashboardRoles = (body.roles ?? []).filter((item) => item.key !== "user");
    if (dashboardRoles.length) setRoles(dashboardRoles);
  }

  useEffect(() => {
    void reload("");
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    await reload(q);
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, username, role }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not add team member.");
        return;
      }
      setEmail("");
      setPassword("");
      setUsername("");
      setRole("support");
      setMessage("Team member added. They can sign in on /admin with email and password.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function patchMember(userId: string, patch: Record<string, unknown>) {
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

  async function removeMember(userId: string, label: string) {
    if (!window.confirm(`Remove team member “${label}”? Their account will be deleted.`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/users?user_id=${encodeURIComponent(userId)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Remove failed.");
        return;
      }
      setMessage("Team member removed.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p style={muted}>
        Staff who can open this dashboard. Assign a role under <strong>Roles</strong> so they only see the sections you
        allow. App customers live under <strong>Users</strong>.
      </p>

      <form onSubmit={onCreate} style={card}>
        <strong>Add team member</strong>
        <div style={grid2}>
          <label style={label}>
            Work email
            <input style={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label style={label}>
            Display name
            <input style={input} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="optional" />
          </label>
          <label style={label}>
            Temporary password
            <input style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </label>
          <label style={label}>
            Dashboard role
            <select style={input} value={role} onChange={(e) => setRole(e.target.value)}>
              {roles.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="submit" disabled={busy} style={primaryBtn}>
          {busy ? "Working…" : "Add member"}
        </button>
      </form>

      <form onSubmit={onSearch} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email / name"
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
              stampFilename("team-members"),
              ["id", "email", "display_name", "role", "banned", "created_at"],
              rows.map((row) => ({
                id: row.id,
                email: row.email,
                display_name: row.display_name,
                role: row.role,
                banned: row.banned,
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
                  {row.banned ? " · banned" : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select
                  style={input}
                  value={row.role}
                  disabled={busy}
                  onChange={(e) => void patchMember(row.id, { role: e.target.value })}
                >
                  {roles.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  style={ghostBtn}
                  disabled={busy}
                  onClick={() => void patchMember(row.id, { banned: !row.banned })}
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
                    void patchMember(row.id, { password: next });
                  }}
                >
                  Reset password
                </button>
                <button
                  type="button"
                  style={dangerBtn}
                  disabled={busy}
                  onClick={() => void removeMember(row.id, row.email || row.display_name || row.id)}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
        {rows.length === 0 ? <p style={muted}>No team members yet. Add someone above.</p> : null}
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
const grid2: CSSProperties = {
  display: "grid",
  gap: 10,
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
};
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 13 };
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
const dangerBtn: CSSProperties = {
  ...ghostBtn,
  borderColor: "rgba(240,168,160,0.45)",
  color: "#f0a8a0",
};
