"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useEntitlement } from "@/lib/use-entitlement";

export default function BillingSuccessPage() {
  const { entitlement, refresh, loading } = useEntitlement();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  return (
    <main className="billing-page">
      <div className="billing-card">
        <p className="billing-eyebrow">
          <Link href="/">← DeepSkyMate</Link>
        </p>
        <h1>You&apos;re set</h1>
        {loading ? <p className="note">Confirming your unlock…</p> : null}
        {entitlement.isPro ? (
          <p className="note">Pro is active. Advanced planners and imaging plans are unlocked.</p>
        ) : (
          <p className="note">
            Payment received. If Pro is not showing yet, wait a few seconds for the webhook and refresh.
          </p>
        )}
        <div className="billing-region">
          <Link className="primary" href="/">
            Back to planner
          </Link>
          <Link className="ghost" href="/billing">
            Billing
          </Link>
        </div>
      </div>
    </main>
  );
}
