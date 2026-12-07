"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

type PlanRow = {
  plan_key: string;
  title: string;
  description: string;
  price_inr_paise: number;
  price_usd_cents: number;
  active: boolean;
};

type PromoRow = {
  id: string;
  code: string;
  percent_off: number | null;
  active: boolean;
  redemption_count: number;
  max_redemptions: number | null;
  notes: string | null;
};

export default function AdminBillingPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [token, setToken] = useState("");
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [proInr, setProInr] = useState("500");
  const [proUsd, setProUsd] = useState("10");
  const [promoCode, setPromoCode] = useState("");
  const [promoPercent, setPromoPercent] = useState("20");
  const [grantEmail, setGrantEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/admin/session");
      const body = (await response.json()) as { authenticated?: boolean };
      setAuthenticated(Boolean(body.authenticated));
      if (body.authenticated) await reload();
    })();
  }, []);

  async function reload() {
    const [plansRes, promosRes] = await Promise.all([
      fetch("/api/admin/billing/plans"),
      fetch("/api/admin/billing/promos"),
    ]);
    if (!plansRes.ok || !promosRes.ok) {
      setAuthenticated(false);
      return;
    }
    const plansBody = (await plansRes.json()) as { plans?: PlanRow[] };
    const promosBody = (await promosRes.json()) as { promos?: PromoRow[] };
    setPlans(plansBody.plans ?? []);
    setPromos(promosBody.promos ?? []);
    const pro = (plansBody.plans ?? []).find((row) => row.plan_key === "pro");
    if (pro) {
      setProInr(String(pro.price_inr_paise / 100));
      setProUsd(String(pro.price_usd_cents / 100));
    }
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
      if (!response.ok) {
        setMessage("Sign-in failed.");
        return;
      }
      setAuthenticated(true);
      setToken("");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function saveProPrices(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const pro = plans.find((row) => row.plan_key === "pro");
      const response = await fetch("/api/admin/billing/plans", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          plan_key: "pro",
          title: pro?.title ?? "Pro",
          description: pro?.description ?? "",
          price_inr_paise: Math.round(Number(proInr) * 100),
          price_usd_cents: Math.round(Number(proUsd) * 100),
          features: {
            lists: true,
            equipment: true,
            locations: true,
            catalogue: true,
            advancedPlanners: true,
            imagingPlans: true,
            adMode: "minimal",
          },
          active: true,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Save failed.");
        return;
      }
      setMessage("Pro prices updated. Next checkout uses the new amounts.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function createPromo(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/billing/promos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: promoCode,
          percent_off: Number(promoPercent),
          regions: ["IN", "ROW"],
          active: true,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not create promo.");
        return;
      }
      setPromoCode("");
      setMessage("Promo created.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function togglePromo(id: string, active: boolean) {
    setBusy(true);
    try {
      await fetch("/api/admin/billing/promos", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, active: !active }),
      });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function grantPro(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/billing/grant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: grantEmail }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Grant failed.");
        return;
      }
      setMessage(`Granted Pro to ${grantEmail}.`);
      setGrantEmail("");
    } finally {
      setBusy(false);
    }
  }

  if (authenticated === null) return <p style={muted}>Checking session…</p>;

  if (!authenticated) {
    return (
      <form onSubmit={onLogin} style={card}>
        <h2 style={heading}>Admin sign-in</h2>
        <p style={muted}>Use ADMIN_DASHBOARD_TOKEN.</p>
        <input
          style={input}
          type="password"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="Dashboard token"
        />
        <button style={button} disabled={busy || !token.trim()} type="submit">
          Sign in
        </button>
        {message ? <p style={muted}>{message}</p> : null}
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <p style={muted}>
        <Link href="/admin/integrations" style={{ color: "#9ecbff" }}>
          Integrations
        </Link>
        {" · "}
        Billing
      </p>

      <form onSubmit={saveProPrices} style={card}>
        <h2 style={heading}>Pro prices</h2>
        <label style={label}>
          INR (rupees)
          <input style={input} value={proInr} onChange={(event) => setProInr(event.target.value)} />
        </label>
        <label style={label}>
          USD (dollars)
          <input style={input} value={proUsd} onChange={(event) => setProUsd(event.target.value)} />
        </label>
        <button style={button} disabled={busy} type="submit">
          Save Pro prices
        </button>
      </form>

      <form onSubmit={createPromo} style={card}>
        <h2 style={heading}>New promo code</h2>
        <label style={label}>
          Code
          <input style={input} value={promoCode} onChange={(event) => setPromoCode(event.target.value.toUpperCase())} />
        </label>
        <label style={label}>
          Percent off
          <input style={input} value={promoPercent} onChange={(event) => setPromoPercent(event.target.value)} />
        </label>
        <button style={button} disabled={busy || !promoCode.trim()} type="submit">
          Create promo
        </button>
        <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
          {promos.map((promo) => (
            <div key={promo.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>
                <strong>{promo.code}</strong> · {promo.percent_off ?? 0}% · used {promo.redemption_count}
                {promo.max_redemptions != null ? `/${promo.max_redemptions}` : ""} · {promo.active ? "active" : "off"}
              </span>
              <button style={ghost} type="button" disabled={busy} onClick={() => void togglePromo(promo.id, promo.active)}>
                {promo.active ? "Disable" : "Enable"}
              </button>
            </div>
          ))}
        </div>
      </form>

      <form onSubmit={grantPro} style={card}>
        <h2 style={heading}>Manual Pro grant</h2>
        <label style={label}>
          User email
          <input style={input} value={grantEmail} onChange={(event) => setGrantEmail(event.target.value)} />
        </label>
        <button style={button} disabled={busy || !grantEmail.trim()} type="submit">
          Grant Pro
        </button>
      </form>

      {message ? <p style={muted}>{message}</p> : null}
    </div>
  );
}

const card: CSSProperties = {
  display: "grid",
  gap: 10,
  padding: 16,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.03)",
};
const heading: CSSProperties = { margin: 0, fontSize: 18 };
const muted: CSSProperties = { margin: 0, opacity: 0.75, fontSize: 14 };
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 13, opacity: 0.9 };
const input: CSSProperties = {
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(0,0,0,0.25)",
  color: "#e8eef8",
  padding: "10px 12px",
};
const button: CSSProperties = {
  borderRadius: 10,
  border: 0,
  background: "#7ad0e7",
  color: "#0a5566",
  fontWeight: 600,
  padding: "10px 14px",
  cursor: "pointer",
};
const ghost: CSSProperties = {
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.2)",
  background: "transparent",
  color: "#e8eef8",
  padding: "6px 10px",
  cursor: "pointer",
};
