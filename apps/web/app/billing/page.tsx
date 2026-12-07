"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatPlanPrice, type BillingRegion } from "@dss/core";
import { useAuth } from "@/components/auth-context";
import { AuthModal } from "@/components/auth-modal";
import { useEntitlement } from "@/lib/use-entitlement";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function defaultRegion(): BillingRegion {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IN";
  } catch {
    /* ignore */
  }
  return "ROW";
}

async function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function BillingPage() {
  const auth = useAuth();
  const { entitlement, catalog, loading, refresh } = useEntitlement();
  const [region, setRegion] = useState<BillingRegion>("IN");
  const [promoCode, setPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [previewAmount, setPreviewAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    setRegion(defaultRegion());
  }, []);

  const proPriceLabel = useMemo(() => formatPlanPrice(catalog.pro, region), [catalog.pro, region]);
  const displayAmount =
    previewAmount != null
      ? region === "IN"
        ? `₹${(previewAmount / 100).toFixed(previewAmount % 100 === 0 ? 0 : 2)}`
      : `$${(previewAmount / 100).toFixed(previewAmount % 100 === 0 ? 0 : 2)}`
      : proPriceLabel;

  async function applyPromo() {
    if (!auth.session?.access_token) {
      setAuthOpen(true);
      return;
    }
    setBusy(true);
    setPromoMessage(null);
    try {
      const response = await fetch("/api/billing/validate-promo", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ region, promoCode }),
      });
      const body = (await response.json()) as { error?: string; amount?: number; discount?: number };
      if (!response.ok) {
        setPreviewAmount(null);
        setPromoMessage(body.error ?? "Could not apply promo.");
        return;
      }
      setPreviewAmount(body.amount ?? null);
      setPromoMessage(
        body.discount
          ? `Promo applied. You save ${region === "IN" ? `₹${((body.discount ?? 0) / 100).toFixed(0)}` : `$${((body.discount ?? 0) / 100).toFixed(2)}`}.`
          : "Promo applied.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startCheckout() {
    if (!auth.session?.access_token) {
      setAuthOpen(true);
      return;
    }
    if (entitlement.isPro) {
      setMessage("You already have Pro.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ region, promoCode: promoCode.trim() || undefined }),
      });
      const body = (await response.json()) as {
        error?: string;
        provider?: string;
        unlocked?: boolean;
        url?: string;
        orderId?: string;
        keyId?: string;
        amount?: number;
        currency?: string;
        name?: string;
        description?: string;
        prefillEmail?: string;
      };
      if (!response.ok) {
        setMessage(body.error ?? "Checkout failed.");
        return;
      }
      if (body.unlocked || body.provider === "manual") {
        await refresh();
        window.location.href = "/billing/success";
        return;
      }
      if (body.provider === "stripe" && body.url) {
        window.location.href = body.url;
        return;
      }
      if (body.provider === "razorpay" && body.orderId && body.keyId) {
        const ok = await loadRazorpayScript();
        if (!ok || !window.Razorpay) {
          setMessage("Could not load Razorpay Checkout.");
          return;
        }
        const rzp = new window.Razorpay({
          key: body.keyId,
          amount: body.amount,
          currency: body.currency ?? "INR",
          name: "DeepSkyMate",
          description: body.description ?? body.name ?? "Pro lifetime unlock",
          order_id: body.orderId,
          prefill: { email: body.prefillEmail },
          handler: () => {
            window.location.href = "/billing/success";
          },
        });
        rzp.open();
        return;
      }
      setMessage("Unexpected checkout response.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="billing-page">
      <div className="billing-card">
        <p className="billing-eyebrow">
          <Link href="/">← DeepSkyMate</Link>
        </p>
        <h1>Upgrade to Pro</h1>
        <p className="note">
          One-time lifetime unlock. India pays in INR via Razorpay; everyone else uses Stripe (USD).
        </p>

        {loading ? <p className="note">Loading plan…</p> : null}

        {entitlement.isPro ? (
          <div className="billing-tier is-current">
            <strong>You are on Pro</strong>
            <p className="note">All planner modules are unlocked. Thanks for supporting DeepSkyMate.</p>
          </div>
        ) : (
          <>
            <div className="billing-region">
              <button
                type="button"
                className={region === "IN" ? "primary" : "ghost"}
                onClick={() => {
                  setRegion("IN");
                  setPreviewAmount(null);
                  setPromoMessage(null);
                }}
              >
                India (₹)
              </button>
              <button
                type="button"
                className={region === "ROW" ? "primary" : "ghost"}
                onClick={() => {
                  setRegion("ROW");
                  setPreviewAmount(null);
                  setPromoMessage(null);
                }}
              >
                International ($)
              </button>
            </div>

            <div className="billing-tiers">
              <div className="billing-tier">
                <strong>{catalog.free.title}</strong>
                <p className="note">{catalog.free.description}</p>
                <p>
                  <strong>Free</strong>
                </p>
              </div>
              <div className="billing-tier is-pro">
                <strong>{catalog.pro.title}</strong>
                <p className="note">{catalog.pro.description}</p>
                <p>
                  <strong>{displayAmount}</strong> <span className="note">one-time</span>
                </p>
              </div>
            </div>

            <label className="field">
              Promo code
              <div className="billing-promo-row">
                <input
                  value={promoCode}
                  autoCapitalize="characters"
                  placeholder="FESTIVE20"
                  onChange={(event) => {
                    setPromoCode(event.target.value.toUpperCase());
                    setPreviewAmount(null);
                  }}
                />
                <button type="button" className="ghost" disabled={busy || !promoCode.trim()} onClick={() => void applyPromo()}>
                  Apply
                </button>
              </div>
            </label>
            {promoMessage ? <p className="note">{promoMessage}</p> : null}

            {!auth.user ? (
              <button type="button" className="primary" onClick={() => setAuthOpen(true)}>
                Sign in to purchase
              </button>
            ) : (
              <button type="button" className="primary" disabled={busy} onClick={() => void startCheckout()}>
                {busy ? "Working…" : `Unlock Pro · ${displayAmount}`}
              </button>
            )}
          </>
        )}

        {message ? <p className="note">{message}</p> : null}
      </div>
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  );
}
