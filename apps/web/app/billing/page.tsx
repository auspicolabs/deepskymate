"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { detectBillingRegion, formatPlanPrice, planFeatureLines, type BillingRegion } from "@dss/core";
import { useAuth } from "@/components/auth-context";
import { AuthModal } from "@/components/auth-modal";
import { useEntitlement } from "@/lib/use-entitlement";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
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

function BillingPageInner() {
  const auth = useAuth();
  const searchParams = useSearchParams();
  const { entitlement, catalog, loading, refresh } = useEntitlement();
  const [region, setRegion] = useState<BillingRegion>("ROW");
  const [promoCode, setPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [previewAmount, setPreviewAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    setRegion(detectBillingRegion());
  }, []);

  useEffect(() => {
    const fromQuery = searchParams.get("promo")?.trim().toUpperCase() ?? "";
    if (fromQuery) setPromoCode(fromQuery);
  }, [searchParams]);

  const proPriceLabel = useMemo(() => formatPlanPrice(catalog.pro, region), [catalog.pro, region]);
  const freeLines = useMemo(() => planFeatureLines("free", catalog.free.features), [catalog.free.features]);
  const proLines = useMemo(() => planFeatureLines("pro", catalog.pro.features), [catalog.pro.features]);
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
      <div className="billing-card billing-card-wide">
        <p className="billing-eyebrow">
          <Link href="/">← DeepSkyMate</Link>
        </p>
        <h1>Plans</h1>
        <p className="note">
          One-time lifetime Pro unlock. Price and checkout currency are based on your location
          {region === "IN" ? " (India · Razorpay)." : " (international · Stripe)."}
        </p>

        {loading ? <p className="note">Loading plan…</p> : null}

        {entitlement.isPro ? (
          <div className="billing-tier is-current">
            <strong>You are on Pro</strong>
            <p className="note">All planner modules are unlocked. Thanks for supporting DeepSkyMate.</p>
          </div>
        ) : (
          <>
            <div className="plan-cards">
              <article className="plan-card">
                <header className="plan-card-head">
                  <strong>{catalog.free.title}</strong>
                  <span className="plan-card-price">Free</span>
                </header>
                <p className="note">{catalog.free.description}</p>
                <ul className="plan-feature-list">
                  {freeLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </article>
              <article className="plan-card is-pro">
                <header className="plan-card-head">
                  <strong>{catalog.pro.title}</strong>
                  <span className="plan-card-price">
                    {displayAmount} <span className="note">one-time</span>
                  </span>
                </header>
                <p className="note">{catalog.pro.description}</p>
                <ul className="plan-feature-list">
                  {proLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <label className="field plan-promo-field">
                  Discount / promo code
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
                  <button type="button" className="upgrade-cta" onClick={() => setAuthOpen(true)}>
                    Sign in to purchase
                  </button>
                ) : (
                  <button type="button" className="upgrade-cta" disabled={busy} onClick={() => void startCheckout()}>
                    {busy ? "Working…" : `Unlock Pro · ${displayAmount}`}
                  </button>
                )}
              </article>
            </div>
          </>
        )}

        {message ? <p className="note">{message}</p> : null}
      </div>
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<main className="billing-page"><div className="billing-card"><p className="note">Loading…</p></div></main>}>
      <BillingPageInner />
    </Suspense>
  );
}
