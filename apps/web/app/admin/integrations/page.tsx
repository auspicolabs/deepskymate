"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { AdminChrome } from "@/components/admin-chrome";

type Status = {
  configured: boolean;
  baseUrl: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  source: "database" | "env" | "none";
  updatedAt: string | null;
};

export default function IntegrationsAdminPage() {
  return (
    <AdminChrome title="Integrations">
      <IntegrationsBody />
    </AdminChrome>
  );
}

function IntegrationsBody() {
  const [status, setStatus] = useState<Status | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadStatus() {
    const response = await fetch("/api/admin/panchang");
    if (!response.ok) {
      setMessage("Failed to load integration status.");
      return;
    }
    const body = (await response.json()) as Status;
    setStatus(body);
    setBaseUrl(body.baseUrl ?? "");
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/panchang", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey: apiKey.trim() || undefined }),
      });
      const body = (await response.json()) as Status & { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Save failed.");
        return;
      }
      setStatus(body);
      setApiKey("");
      setMessage("Saved. The key is encrypted server-side and never sent to mobile or web clients.");
    } finally {
      setBusy(false);
    }
  }

  async function onTest() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/panchang", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        sunrise?: string | null;
        sunset?: string | null;
        moonrise?: string | null;
        moonset?: string | null;
      };
      if (!response.ok || !body.ok) {
        setMessage(body.error ?? "Connection test failed.");
        return;
      }
      setMessage(
        `Connected. Sunrise ${body.sunrise ?? "—"}, sunset ${body.sunset ?? "—"}, moonrise ${body.moonrise ?? "—"}, moonset ${body.moonset ?? "—"}.`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <p style={{ ...helpStyle, margin: 0 }}>Panchang engine for night and moon planning windows.</p>

      <form onSubmit={onSave} style={cardStyle}>
        <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Panchang engine</h3>
        <p style={helpStyle}>
          Status:{" "}
          {status?.configured ? <strong>configured</strong> : <strong>not configured</strong>}
          {status?.source && status.source !== "none" ? ` (via ${status.source})` : null}
          {status?.apiKeyHint ? ` · key ${status.apiKeyHint}` : null}
        </p>
        <label style={labelStyle}>
          Base URL
          <input
            type="url"
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://panchang.example.com/api"
            style={inputStyle}
            required
          />
        </label>
        <label style={labelStyle}>
          API key {status?.apiKeyConfigured ? "(leave blank to keep current)" : ""}
          <input
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            autoComplete="off"
            style={inputStyle}
            placeholder={status?.apiKeyConfigured ? "••••••••" : "Required"}
            required={!status?.apiKeyConfigured}
          />
        </label>
        {message ? (
          <p style={message.includes("Connected") || message.startsWith("Saved") ? okStyle : errorStyle}>{message}</p>
        ) : null}
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
          <button type="submit" disabled={busy} style={buttonStyle}>
            Save
          </button>
          <button type="button" disabled={busy || !status?.configured} onClick={() => void onTest()} style={ghostButtonStyle}>
            Test connection
          </button>
        </div>
      </form>
    </div>
  );
}

const cardStyle: CSSProperties = {
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 16,
  padding: "1.25rem 1.35rem",
  display: "grid",
  gap: "0.85rem",
};

const helpStyle: CSSProperties = {
  margin: 0,
  opacity: 0.75,
  lineHeight: 1.45,
  fontSize: 14,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 6,
  fontSize: 13,
  opacity: 0.9,
};

const inputStyle: CSSProperties = {
  width: "100%",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(0,0,0,0.25)",
  color: "inherit",
  padding: "0.65rem 0.75rem",
  fontSize: 15,
};

const buttonStyle: CSSProperties = {
  border: 0,
  borderRadius: 999,
  padding: "0.65rem 1.1rem",
  background: "#7ad0e7",
  color: "#0a5566",
  fontWeight: 600,
  cursor: "pointer",
};

const ghostButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: "transparent",
  color: "#e8eef8",
  border: "1px solid rgba(255,255,255,0.22)",
};

const errorStyle: CSSProperties = { margin: 0, color: "#ffb4a8", fontSize: 14 };
const okStyle: CSSProperties = { margin: 0, color: "#b7e3c0", fontSize: 14 };
