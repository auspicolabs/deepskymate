"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  billingIntervalLabel,
  detectBillingRegion,
  formatPlanPrice,
  planFeatureLines,
  planUnlocksPro,
  type BillingRegion,
  type PlanCatalogEntry,
} from "@dss/core";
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
  const { entitlement, plans, loading, refresh } = useEntitlement();
  const [region, setRegion] = useState<BillingRegion>("ROW");
  const [promoCode, setPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [previewAmount, setPreviewAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>("pro");

  useEffect(() => {
    setRegion(detectBillingRegion());
  }, []);

  useEffect(() => {
    const fromQuery = searchParams.get("promo")?.trim().toUpperCase() ?? "";
    if (fromQuery) setPromoCode(fromQuery);
    const planFromQuery = searchParams.get("plan")?.trim().toLowerCase();
    if (planFromQuery) setSelectedPlanKey(planFromQuery);
  }, [searchParams]);

  useEffect(() => {
    if (!plans.length) return;
    if (plans.some((plan) => plan.planKey === selectedPlanKey)) return;
    const fallback = plans.find((plan) => plan.planKey === "pro") ?? plans.find((plan) => plan.planKey !== "free");
    if (fallback) setSelectedPlanKey(fallback.planKey);
  }, [plans, selectedPlanKey]);

  const selectedPlan: PlanCatalogEntry | null =
    plans.find((plan) => plan.planKey === selectedPlanKey) ??
    plans.find((plan) => plan.planKey === "pro") ??
    null;

  const selectedPriceLabel = useMemo(
    () => (selectedPlan ? formatPlanPrice(selectedPlan, region) : ""),
    [selectedPlan, region],
  );
  const displayAmount =
    previewAmount != null
      ? region === "IN"
        ? `₹${(previewAmount / 100).toFixed(previewAmount % 100 === 0 ? 0 : 2)}`
        : `$${(previewAmount / 100).toFixed(previewAmount % 100 === 0 ? 0 : 2)}`
      : selectedPriceLabel;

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
        body: JSON.stringify({ region, promoCode, planKey: selectedPlanKey }),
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

  async function startCheckout(planKey: string) {
    if (!auth.session?.access_token) {
      setAuthOpen(true);
      return;
    }
    if (entitlement.planKey === planKey && entitlement.isPro) {
      setMessage("You already have this plan.");
      return;
    }
    setSelectedPlanKey(planKey);
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ region, promoCode: promoCode.trim() || undefined, planKey }),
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
          description: body.description ?? body.name ?? "Plan unlock",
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
          Plans are managed from the admin dashboard. Checkout currency follows your location
          {region === "IN" ? " (India · Razorpay)." : " (international · Stripe)."}
        </p>

        {loading ? <p className="note">Loading plans…</p> : null}

        {entitlement.signedIn ? (
          <div className="billing-tier is-current">
            <strong>Current plan: {entitlement.title}</strong>
            <p className="note">Switch or upgrade using the plans below.</p>
          </div>
        ) : null}

        <div className="plan-cards">
          {plans.map((plan) => {
            const isCurrent = entitlement.signedIn && entitlement.planKey === plan.planKey;
            const isPaid = plan.planKey !== "free" && (plan.priceInrPaise > 0 || plan.priceUsdCents > 0);
            const priceLabel =
              plan.planKey === "free" || (!isPaid && !planUnlocksPro(plan.features))
                ? "Free"
                : selectedPlanKey === plan.planKey && previewAmount != null
                  ? displayAmount
                  : formatPlanPrice(plan, region);
            const lines = planFeatureLines(plan.planKey, plan.features, plan.billingInterval);
            return (
              <article
                key={plan.planKey}
                className={`plan-card${planUnlocksPro(plan.features) || plan.planKey === "pro" ? " is-pro" : ""}${isCurrent ? " is-current" : ""}`}
              >
                <header className="plan-card-head">
                  <div className="plan-card-title">
                    <strong>{plan.title}</strong>
                    {isCurrent ? <span className="plan-card-badge">Current plan</span> : null}
                  </div>
                  <span className="plan-card-price">
                    {priceLabel}{" "}
                    {isPaid ? (
                      <span className="note">{billingIntervalLabel(plan.billingInterval).toLowerCase()}</span>
                    ) : null}
                  </span>
                </header>
                <p className="note">{plan.description}</p>
                <ul className="plan-feature-list">
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {isPaid && !isCurrent ? (
                  <>
                    <label className="field plan-promo-field">
                      Discount / promo code
                      <div className="billing-promo-row">
                        <input
                          value={selectedPlanKey === plan.planKey ? promoCode : ""}
                          autoCapitalize="characters"
                          placeholder="FESTIVE20"
                          onFocus={() => setSelectedPlanKey(plan.planKey)}
                          onChange={(event) => {
                            setSelectedPlanKey(plan.planKey);
                            setPromoCode(event.target.value.toUpperCase());
                            setPreviewAmount(null);
                          }}
                        />
                        <button
                          type="button"
                          className="ghost"
                          disabled={busy || !promoCode.trim() || selectedPlanKey !== plan.planKey}
                          onClick={() => void applyPromo()}
                        >
                          Apply
                        </button>
                      </div>
                    </label>
                    {selectedPlanKey === plan.planKey && promoMessage ? <p className="note">{promoMessage}</p> : null}
                    {!auth.user ? (
                      <button type="button" className="upgrade-cta" onClick={() => setAuthOpen(true)}>
                        Sign in to purchase
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="upgrade-cta"
                        disabled={busy}
                        onClick={() => void startCheckout(plan.planKey)}
                      >
                        {busy && selectedPlanKey === plan.planKey
                          ? "Working…"
                          : `Choose ${plan.title} · ${priceLabel}`}
                      </button>
                    )}
                  </>
                ) : null}
              </article>
            );
          })}
        </div>

        {message ? <p className="note">{message}</p> : null}
      </div>
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <main className="billing-page">
          <div className="billing-card">
            <p className="note">Loading…</p>
          </div>
        </main>
      }
    >
      <BillingPageInner />
    </Suspense>
  );
}
