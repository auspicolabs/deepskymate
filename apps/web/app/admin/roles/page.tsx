"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";

type RoleRow = {
  key: string;
  title: string;
  description: string;
  is_system: boolean;
};

type PermissionRow = {
  key: string;
  title: string;
  description: string;
  category: string;
};

export default function AdminRolesPage() {
  return (
    <AdminChrome title="Roles & permissions">
      <RolesBody />
    </AdminChrome>
  );
}

function RolesBody() {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);
  const [matrix, setMatrix] = useState<Record<string, string[]>>({});
  const [selected, setSelected] = useState<string>("admin");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [newKey, setNewKey] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload(preferRole?: string) {
    const response = await fetch("/api/admin/roles");
    if (!response.ok) {
      setMessage("Failed to load roles. Apply the roles migration if tables are missing.");
      return;
    }
    const body = (await response.json()) as {
      roles?: RoleRow[];
      permissions?: PermissionRow[];
      matrix?: Record<string, string[]>;
    };
    const nextRoles = body.roles ?? [];
    setRoles(nextRoles);
    setPermissions(body.permissions ?? []);
    setMatrix(body.matrix ?? {});
    const roleKey = preferRole ?? selected ?? nextRoles[0]?.key ?? "admin";
    setSelected(roleKey);
    const role = nextRoles.find((row) => row.key === roleKey);
    setTitle(role?.title ?? roleKey);
    setDescription(role?.description ?? "");
    const granted = new Set((body.matrix ?? {})[roleKey] ?? []);
    const nextChecked: Record<string, boolean> = {};
    for (const perm of body.permissions ?? []) nextChecked[perm.key] = granted.has(perm.key);
    setChecked(nextChecked);
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRole = useMemo(() => roles.find((row) => row.key === selected) ?? null, [roles, selected]);

  function chooseRole(roleKey: string) {
    setSelected(roleKey);
    const role = roles.find((row) => row.key === roleKey);
    setTitle(role?.title ?? roleKey);
    setDescription(role?.description ?? "");
    const granted = new Set(matrix[roleKey] ?? []);
    const nextChecked: Record<string, boolean> = {};
    for (const perm of permissions) nextChecked[perm.key] = granted.has(perm.key);
    setChecked(nextChecked);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/roles", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          role_key: selected,
          title,
          description,
          permissions: Object.entries(checked)
            .filter(([, on]) => on)
            .map(([key]) => key),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Save failed.");
        return;
      }
      setMessage("Role saved.");
      await reload(selected);
    } finally {
      setBusy(false);
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    const key = newKey.trim().toLowerCase();
    if (!key) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/roles", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          role_key: key,
          title: key,
          description: "",
          permissions: [],
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not create role.");
        return;
      }
      setNewKey("");
      setMessage("Role created.");
      await reload(key);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!selectedRole || selectedRole.is_system) return;
    if (!window.confirm(`Delete role “${selectedRole.key}”?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/roles?role_key=${encodeURIComponent(selectedRole.key)}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Delete failed.");
        return;
      }
      setMessage("Role deleted.");
      await reload("admin");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p style={muted}>
        Dashboard roles control which sidebar sections a team member can open. Assign a role on{" "}
        <strong>Team</strong>, then tick the sections below. App end-users keep the system role{" "}
        <code>user</code> and never see this dashboard.
      </p>

    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(180px, 220px) minmax(0, 1fr)" }} className="admin-roles-layout">
      <aside style={card}>
        <strong>Roles</strong>
        <div style={{ display: "grid", gap: 6 }}>
          {roles.map((role) => (
            <button
              key={role.key}
              type="button"
              onClick={() => chooseRole(role.key)}
              style={role.key === selected ? roleBtnActive : roleBtn}
            >
              {role.title}
              {role.is_system ? <span style={{ opacity: 0.6, fontSize: 11 }}> system</span> : null}
            </button>
          ))}
        </div>
        <form onSubmit={onCreate} style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <input
            style={input}
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="new_role_key"
          />
          <button type="submit" disabled={busy || !newKey.trim()} style={primaryBtn}>
            Add role
          </button>
        </form>
      </aside>

      <form onSubmit={onSave} style={{ ...card, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <strong>Permissions for `{selected}`</strong>
          {selectedRole && !selectedRole.is_system ? (
            <button type="button" style={dangerBtn} disabled={busy} onClick={() => void onDelete()}>
              Delete role
            </button>
          ) : null}
        </div>
        <label style={label}>
          Title
          <input style={input} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label style={label}>
          Description
          <input style={input} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div style={{ display: "grid", gap: 10 }}>
          {permissions.map((perm) => (
            <label key={perm.key} style={checkRow}>
              <input
                type="checkbox"
                checked={Boolean(checked[perm.key])}
                onChange={(e) => setChecked((current) => ({ ...current, [perm.key]: e.target.checked }))}
                style={checkbox}
              />
              <span style={checkText}>
                <strong style={checkTitle}>{perm.title}</strong>
                <span style={checkMeta}>
                  {perm.key} · {perm.description}
                </span>
              </span>
            </label>
          ))}
          {permissions.length === 0 ? (
            <p style={muted}>No permissions loaded. Apply `20261207_admin_roles_permissions.sql` on Supabase.</p>
          ) : null}
        </div>
        {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}
        <button type="submit" disabled={busy} style={primaryBtn}>
          {busy ? "Saving…" : "Save role"}
        </button>
      </form>
    </div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 12, marginTop: 2 };
const checkRow: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "14px minmax(0, 1fr)",
  columnGap: 10,
  alignItems: "start",
  cursor: "pointer",
};
const checkbox: CSSProperties = {
  width: 14,
  height: 14,
  margin: "3px 0 0",
  padding: 0,
  flexShrink: 0,
  accentColor: "#7ad0e7",
  cursor: "pointer",
};
const checkText: CSSProperties = {
  display: "grid",
  gap: 2,
  minWidth: 0,
  lineHeight: 1.35,
};
const checkTitle: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  lineHeight: 1.3,
  color: "#e8eef8",
};
const checkMeta: CSSProperties = {
  fontSize: 12,
  lineHeight: 1.35,
  color: "rgba(232,238,248,0.72)",
};
const card: CSSProperties = {
  display: "grid",
  gap: 10,
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
  alignContent: "start",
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
const roleBtn: CSSProperties = {
  textAlign: "left",
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid transparent",
  background: "transparent",
  color: "rgba(232,238,248,0.85)",
  cursor: "pointer",
};
const roleBtnActive: CSSProperties = {
  ...roleBtn,
  borderColor: "rgba(122,208,231,0.4)",
  background: "rgba(122,208,231,0.12)",
  color: "#7ad0e7",
  fontWeight: 600,
};
const dangerBtn: CSSProperties = {
  padding: "6px 10px",
  borderRadius: 8,
  border: "1px solid rgba(240,168,160,0.45)",
  background: "transparent",
  color: "#f0a8a0",
  cursor: "pointer",
};
