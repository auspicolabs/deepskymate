"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

const NAV = [
  { href: "/admin", label: "Dashboard", permission: "admin.dashboard" },
  { href: "/admin/users", label: "Users", permission: "admin.users" },
  { href: "/admin/team", label: "Team", permission: "admin.team" },
  { href: "/admin/roles", label: "Roles", permission: "admin.roles" },
  { href: "/admin/subscriptions", label: "Subscriptions", permission: "admin.subscriptions" },
  { href: "/admin/ads", label: "Ads", permission: "admin.ads" },
  { href: "/admin/billing", label: "Billing", permission: "admin.billing" },
  { href: "/admin/revenue", label: "Revenue", permission: "admin.revenue" },
  { href: "/admin/content", label: "Content", permission: "admin.content" },
  { href: "/admin/flags", label: "Flags", permission: "admin.flags" },
  { href: "/admin/integrations", label: "Integrations", permission: "admin.integrations" },
] as const;

type SessionState = {
  authenticated: boolean;
  mode: "owner" | "team" | null;
  role: string | null;
  email: string | null;
  permissions: string[];
};

export function AdminChrome({
  title,
  children,
}: {
  title: string;
  children: ReactNode | ((helpers: { authenticated: boolean }) => ReactNode);
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [loginMode, setLoginMode] = useState<"team" | "owner">("team");
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authenticated = session?.authenticated === true;
  const permissions = session?.permissions ?? [];

  const visibleNav = useMemo(
    () => NAV.filter((item) => permissions.includes(item.permission)),
    [permissions],
  );

  const requiredPermission = useMemo(() => {
    const match = NAV.find(
      (item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)),
    );
    return match?.permission ?? "admin.dashboard";
  }, [pathname]);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/session");
      const body = (await response.json()) as SessionState;
      setSession({
        authenticated: Boolean(body.authenticated),
        mode: body.mode ?? null,
        role: body.role ?? null,
        email: body.email ?? null,
        permissions: body.permissions ?? [],
      });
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
        body: JSON.stringify(loginMode === "owner" ? { token } : { email, password }),
      });
      const body = (await response.json()) as SessionState & { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Sign-in failed.");
        return;
      }
      setSession({
        authenticated: true,
        mode: body.mode ?? (loginMode === "owner" ? "owner" : "team"),
        role: body.role ?? null,
        email: body.email ?? null,
        permissions: body.permissions ?? [],
      });
      setToken("");
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setSession({ authenticated: false, mode: null, role: null, email: null, permissions: [] });
  }

  const canViewPage = authenticated && permissions.includes(requiredPermission);

  const brand = (
    <header style={authenticated ? brandHeader : brandHeaderLogin}>
      <p style={brandKicker}>DeepSkyMate</p>
      <h1 style={brandTitle}>Admin</h1>
    </header>
  );

  if (!authenticated) {
    return (
      <div style={shellLoggedOut}>
        {brand}
        {session === null ? <p style={{ ...muted, textAlign: "center", margin: 0 }}>Checking session…</p> : null}
        {session ? (
          <form onSubmit={onLogin} style={card}>
            <div style={loginTabs}>
              <button
                type="button"
                style={loginMode === "team" ? tabActive : tab}
                onClick={() => setLoginMode("team")}
              >
                Team member
              </button>
              <button
                type="button"
                style={loginMode === "owner" ? tabActive : tab}
                onClick={() => setLoginMode("owner")}
              >
                Owner
              </button>
            </div>

            {loginMode === "team" ? (
              <>
                <label style={label}>
                  Email
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    style={input}
                    autoComplete="username"
                    required
                  />
                </label>
                <label style={label}>
                  Password
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    style={input}
                    autoComplete="current-password"
                    required
                  />
                </label>
              </>
            ) : (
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
            )}

            {message ? <p style={{ color: "#f0a8a0", margin: 0 }}>{message}</p> : null}
            <button type="submit" disabled={busy} style={primaryBtn}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : null}
      </div>
    );
  }

  return (
    <div style={authenticatedWrap}>
      {brand}
      <div className="admin-shell" style={shell}>
        <aside className="admin-sidebar" style={sidebar} aria-label="Admin sections">
          <p style={sideKicker}>Sections</p>
          <nav style={navStyle}>
            {visibleNav.map((item) => {
              const active =
                pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "admin-nav-link is-active" : "admin-nav-link"}
                  style={active ? navLinkActive : navLink}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <p style={{ ...muted, margin: "8px 0 0", fontSize: 12 }}>
            {session?.mode === "owner" ? "Owner" : session?.email || "Team member"}
            {session?.role ? ` · ${session.role}` : ""}
          </p>
          <button type="button" onClick={() => void onLogout()} style={sideLogout}>
            Sign out
          </button>
        </aside>

        <div className="admin-main" style={main}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1.35rem" }}>{title}</h2>
          </div>

          {!canViewPage ? (
            <div style={card}>
              <p style={{ margin: 0 }}>You do not have permission to open this section.</p>
              <button type="button" style={primaryBtn} onClick={() => router.push(visibleNav[0]?.href ?? "/admin")}>
                Go to allowed section
              </button>
            </div>
          ) : typeof children === "function" ? (
            children({ authenticated })
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}

const authenticatedWrap: CSSProperties = {
  maxWidth: 1180,
  margin: "0 auto",
  display: "grid",
  gap: 24,
};

const shell: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "220px minmax(0, 1fr)",
  gap: 20,
  alignItems: "start",
};

const shellLoggedOut: CSSProperties = {
  minHeight: "calc(100vh - 6rem)",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: 20,
  width: "100%",
  maxWidth: 400,
  margin: "0 auto",
};

const brandHeader: CSSProperties = {
  margin: 0,
};

const brandHeaderLogin: CSSProperties = {
  margin: 0,
  textAlign: "center",
};

const brandKicker: CSSProperties = {
  margin: 0,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  fontSize: 12,
  opacity: 0.7,
};

const brandTitle: CSSProperties = {
  margin: "0.35rem 0 0",
  fontFamily: "var(--font-display), Georgia, serif",
  fontSize: "1.85rem",
};

const loginTabs: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 8,
};

const sidebar: CSSProperties = {
  position: "sticky",
  top: 16,
  display: "grid",
  gap: 10,
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(232,238,248,0.14)",
  background: "rgba(10,16,28,0.55)",
};

const sideKicker: CSSProperties = {
  margin: 0,
  fontSize: 11,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  opacity: 0.65,
};

const navStyle: CSSProperties = {
  display: "grid",
  gap: 4,
};

const navLink: CSSProperties = {
  display: "block",
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid transparent",
  color: "rgba(232,238,248,0.82)",
  textDecoration: "none",
  fontSize: 14,
};

const navLinkActive: CSSProperties = {
  ...navLink,
  borderColor: "rgba(122,208,231,0.4)",
  color: "#7ad0e7",
  background: "rgba(122,208,231,0.12)",
  fontWeight: 600,
};

const sideLogout: CSSProperties = {
  marginTop: 4,
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid rgba(232,238,248,0.22)",
  background: "transparent",
  color: "rgba(232,238,248,0.85)",
  cursor: "pointer",
  textAlign: "left",
};

const main: CSSProperties = {
  display: "grid",
  gap: 16,
  minWidth: 0,
};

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
const tab: CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  borderRadius: 999,
  border: "1px solid rgba(232,238,248,0.18)",
  background: "transparent",
  color: "rgba(232,238,248,0.8)",
  cursor: "pointer",
};
const tabActive: CSSProperties = {
  ...tab,
  borderColor: "rgba(122,208,231,0.45)",
  background: "rgba(122,208,231,0.12)",
  color: "#7ad0e7",
};
