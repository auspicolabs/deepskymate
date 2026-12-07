"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/ads", label: "Ads" },
  { href: "/admin/billing", label: "Billing" },
  { href: "/admin/revenue", label: "Revenue" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/flags", label: "Flags" },
  { href: "/admin/integrations", label: "Integrations" },
] as const;

export function AdminChrome({
  title,
  children,
}: {
  title: string;
  children: ReactNode | ((helpers: { authenticated: boolean }) => ReactNode);
}) {
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [token, setToken] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/session");
      const body = (await response.json()) as { authenticated?: boolean };
      setAuthenticated(Boolean(body.authenticated));
    })();
  }, []);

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
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setAuthenticated(false);
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <nav style={navStyle} aria-label="Admin sections">
        {NAV.map((item) => {
          const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
          return (
            <Link key={item.href} href={item.href} style={active ? navLinkActive : navLink}>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: "1.35rem" }}>{title}</h2>
        {authenticated ? (
          <button type="button" onClick={() => void onLogout()} style={ghostBtn}>
            Sign out
          </button>
        ) : null}
      </div>

      {authenticated === null ? <p style={muted}>Checking session…</p> : null}

      {authenticated === false ? (
        <form onSubmit={onLogin} style={card}>
          <p style={{ ...muted, marginTop: 0 }}>Use `ADMIN_DASHBOARD_TOKEN` from the server env.</p>
          <label style={label}>
            Admin token
            <input
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              style={input}
              autoComplete="current-password"
              required
            />
          </label>
          {message ? <p style={{ color: "#f0a8a0", margin: 0 }}>{message}</p> : null}
          <button type="submit" disabled={busy} style={primaryBtn}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      ) : null}

      {authenticated ? (typeof children === "function" ? children({ authenticated }) : children) : null}
    </div>
  );
}

const muted: CSSProperties = { color: "rgba(232,238,248,0.72)", fontSize: 14, lineHeight: 1.45 };
const card: CSSProperties = {
  display: "grid",
  gap: 12,
  padding: 16,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
};
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 13, color: "rgba(232,238,248,0.8)" };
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
const navStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
};
const navLink: CSSProperties = {
  padding: "6px 10px",
  borderRadius: 999,
  border: "1px solid rgba(232,238,248,0.16)",
  color: "rgba(232,238,248,0.8)",
  textDecoration: "none",
  fontSize: 13,
};
const navLinkActive: CSSProperties = {
  ...navLink,
  borderColor: "rgba(122,208,231,0.55)",
  color: "#7ad0e7",
  background: "rgba(122,208,231,0.12)",
};
