"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";

type Placement = {
  slot_key: string;
  network: string;
  unit_id: string | null;
  enabled: boolean;
  platforms: string[];
  fill_priority: number;
  notes: string | null;
};

export default function AdminAdsPage() {
  return (
    <AdminChrome title="Ads">
      <AdsBody />
    </AdminChrome>
  );
}

function AdsBody() {
  const [rows, setRows] = useState<Placement[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draftKey, setDraftKey] = useState("tonight_inline_banner");
  const [draftUnit, setDraftUnit] = useState("");
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftPlatforms, setDraftPlatforms] = useState("ios,android,web");

  async function reload() {
    const response = await fetch("/api/admin/ads");
    if (!response.ok) {
      setMessage("Failed to load placements.");
      return;
    }
    const body = (await response.json()) as { placements?: Placement[] };
    setRows(body.placements ?? []);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/ads", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slot_key: draftKey.trim(),
          unit_id: draftUnit.trim() || null,
          enabled: draftEnabled,
          platforms: draftPlatforms
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean),
          network: "admob",
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Save failed.");
        return;
      }
      setMessage("Saved.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  function edit(row: Placement) {
    setDraftKey(row.slot_key);
    setDraftUnit(row.unit_id ?? "");
    setDraftEnabled(row.enabled);
    setDraftPlatforms((row.platforms ?? []).join(","));
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <form onSubmit={save} style={card}>
        <strong>Upsert placement</strong>
        <label style={label}>
          Slot key
          <input value={draftKey} onChange={(e) => setDraftKey(e.target.value)} style={input} required />
        </label>
        <label style={label}>
          Ad unit ID
          <input value={draftUnit} onChange={(e) => setDraftUnit(e.target.value)} style={input} placeholder="ca-app-pub-…" />
        </label>
        <label style={label}>
          Platforms (comma-separated)
          <input value={draftPlatforms} onChange={(e) => setDraftPlatforms(e.target.value)} style={input} />
        </label>
        <label style={checkLabel}>
          <input
            type="checkbox"
            checked={draftEnabled}
            onChange={(e) => setDraftEnabled(e.target.checked)}
            style={checkbox}
          />
          Enabled
        </label>
        {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}
        <button type="submit" disabled={busy} style={primaryBtn}>
          {busy ? "Saving…" : "Save placement"}
        </button>
      </form>

      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <button key={row.slot_key} type="button" onClick={() => edit(row)} style={{ ...card, textAlign: "left", cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <strong>{row.slot_key}</strong>
              <span style={{ color: row.enabled ? "#9fd9e8" : "rgba(232,238,248,0.55)" }}>{row.enabled ? "enabled" : "disabled"}</span>
            </div>
            <div style={muted}>{row.unit_id || "No unit id"} · {(row.platforms ?? []).join(", ")}</div>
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
