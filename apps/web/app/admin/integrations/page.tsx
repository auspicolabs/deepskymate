"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

type Status = {
  configured: boolean;
  baseUrl: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  source: "database" | "env" | "none";
  updatedAt: string | null;
};

export default function IntegrationsAdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/session");
      const body = (await response.json()) as { authenticated?: boolean };
      setAuthenticated(Boolean(body.authenticated));
      if (body.authenticated) await loadStatus();
    })();
  }, []);

  async function loadStatus() {
    const response = await fetch("/api/admin/panchang");
    if (!response.ok) {
      setAuthenticated(false);
      return;
    }
    const body = (await response.json()) as Status;
    setStatus(body);
    setBaseUrl(body.baseUrl ?? "");
  }

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Sign-in failed.");
        return;
      }
      setAuthenticated(true);
      setToken("");
      await loadStatus();
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setAuthenticated(false);
    setStatus(null);
  }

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

  if (authenticated === null) {
    return <p style={{ opacity: 0.75 }}>Checking admin session…</p>;
  }

  if (!authenticated) {
    return (
      <form onSubmit={onLogin} style={cardStyle}>
        <h2 style={headingStyle}>Sign in</h2>
        <p style={helpStyle}>Use the server `ADMIN_DASHBOARD_TOKEN`. It is never shipped in the mobile app.</p>
        <label style={labelStyle}>
          Admin token
          <input
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            autoComplete="current-password"
            style={inputStyle}
            required
          />
        </label>
        {message ? <p style={errorStyle}>{message}</p> : null}
        <button type="submit" disabled={busy} style={buttonStyle}>
          Continue
        </button>
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center" }}>
        <div>
          <h2 style={{ ...headingStyle, margin: 0 }}>Integrations</h2>
          <p style={{ ...helpStyle, margin: "0.35rem 0 0" }}>Panchang engine for night and moon planning windows.</p>
        </div>
        <button type="button" onClick={() => void onLogout()} style={ghostButtonStyle}>
          Sign out
        </button>
      </div>

      <form onSubmit={onSave} style={cardStyle}>
        <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Panchang engine</h3>
        <p style={helpStyle}>
          Status:{" "}
          {status?.configured ? (
            <strong>configured</strong>
          ) : (
            <strong>not configured</strong>
          )}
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
        {message ? <p style={message.includes("Connected") || message.startsWith("Saved") ? okStyle : errorStyle}>{message}</p> : null}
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

const headingStyle: CSSProperties = {
  margin: 0,
  fontFamily: "var(--font-display), Georgia, serif",
  fontSize: "1.35rem",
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
  background: "#c9a45c",
  color: "#1a1408",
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
