"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";

type ContentRow = {
  key: string;
  title: string | null;
  body: string;
  enabled: boolean;
};

export default function AdminContentPage() {
  return (
    <AdminChrome title="Content">
      <ContentBody />
    </AdminChrome>
  );
}

function ContentBody() {
  const [rows, setRows] = useState<ContentRow[]>([]);
  const [key, setKey] = useState("home_notice");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const response = await fetch("/api/admin/content");
    if (!response.ok) {
      setMessage("Failed to load content.");
      return;
    }
    const json = (await response.json()) as { content?: ContentRow[] };
    setRows(json.content ?? []);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, title, body, enabled }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(json.error ?? "Save failed.");
        return;
      }
      setMessage("Saved.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <form onSubmit={onSave} style={card}>
        <label style={label}>
          Key
          <input value={key} onChange={(e) => setKey(e.target.value)} style={input} required />
        </label>
        <label style={label}>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} style={input} />
        </label>
        <label style={label}>
          Body
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ ...input, minHeight: 100 }} />
        </label>
        <label style={checkLabel}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} style={checkbox} />
          Enabled
        </label>
        {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}
        <button type="submit" disabled={busy} style={primaryBtn}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            style={{ ...card, textAlign: "left", cursor: "pointer" }}
            onClick={() => {
              setKey(row.key);
              setTitle(row.title ?? "");
              setBody(row.body);
              setEnabled(row.enabled);
            }}
          >
            <strong>{row.key}</strong>
            <div style={muted}>
              {row.title || "(no title)"} · {row.enabled ? "on" : "off"}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 13, marginTop: 4 };
const card: CSSProperties = {
  display: "grid",
  gap: 10,
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
  color: "#e8eef8",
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
const checkLabel: CSSProperties = {
  display: "inline-flex",
  gap: 8,
  alignItems: "center",
  fontSize: 14,
  lineHeight: 1.3,
  cursor: "pointer",
};
const checkbox: CSSProperties = {
  width: 14,
  height: 14,
  margin: 0,
  padding: 0,
  accentColor: "#7ad0e7",
  cursor: "pointer",
};
