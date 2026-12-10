"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import {
  billingIntervalLabel,
  parsePlanFeatures,
  type AdMode,
  type BillingInterval,
  type PlanFeatures,
} from "@dss/core";
import { AdminChrome } from "@/components/admin-chrome";

type PlanRow = {
  plan_key: string;
  title: string;
  description: string;
  price_inr_paise: number;
  price_usd_cents: number;
  billing_interval?: BillingInterval | string | null;
  features?: (Partial<PlanFeatures> & { billingInterval?: string }) | null;
  active: boolean;
};

const FEATURE_TOGGLES: { key: keyof Omit<PlanFeatures, "adMode">; label: string }[] = [
  { key: "lists", label: "Saved lists" },
  { key: "equipment", label: "Equipment library" },
  { key: "locations", label: "Saved locations" },
  { key: "catalogue", label: "Catalogue browsing" },
  { key: "advancedPlanners", label: "Advanced planner modules" },
  { key: "imagingPlans", label: "Imaging plans" },
];

const DEFAULT_DRAFT_FEATURES: PlanFeatures = {
  lists: true,
  equipment: true,
  locations: true,
  catalogue: true,
  advancedPlanners: false,
  imagingPlans: false,
  adMode: "standard",
};

type PromoRow = {
  id: string;
  code: string;
  name?: string | null;
  percent_off: number | null;
  amount_off_inr_paise?: number | null;
  amount_off_usd_cents?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  active: boolean;
  redemption_count: number;
  max_redemptions: number | null;
  notes: string | null;
};

type DiscountKind = "percent" | "fixed";
type UsageKind = "once_global" | "once_per_user";
type ValidityKind = "none" | "date_range" | "days";

type PlanDraft = {
  plan_key: string;
  title: string;
  description: string;
  priceInr: string;
  priceUsd: string;
  billing_interval: BillingInterval;
  features: PlanFeatures;
  active: boolean;
};

const EMPTY_DRAFT: PlanDraft = {
  plan_key: "",
  title: "",
  description: "",
  priceInr: "0",
  priceUsd: "0",
  billing_interval: "one_time",
  features: { ...DEFAULT_DRAFT_FEATURES },
  active: true,
};

const SYSTEM_KEYS = new Set(["free", "pro"]);

function intervalOf(row: PlanRow & { features?: { billingInterval?: string } | null }): BillingInterval {
  const fromColumn = row.billing_interval;
  if (fromColumn === "monthly" || fromColumn === "yearly" || fromColumn === "one_time") return fromColumn;
  const fromFeatures = row.features?.billingInterval;
  if (fromFeatures === "monthly" || fromFeatures === "yearly" || fromFeatures === "one_time") return fromFeatures;
  return "one_time";
}

function draftFromPlan(row: PlanRow): PlanDraft {
  return {
    plan_key: row.plan_key,
    title: row.title,
    description: row.description ?? "",
    priceInr: String(row.price_inr_paise / 100),
    priceUsd: String(row.price_usd_cents / 100),
    billing_interval: intervalOf(row),
    features: parsePlanFeatures(row.features, DEFAULT_DRAFT_FEATURES),
    active: row.active,
  };
}

export default function AdminBillingPage() {
  return (
    <AdminChrome title="Billing">
      <BillingBody />
    </AdminChrome>
  );
}

function BillingBody() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [draft, setDraft] = useState<PlanDraft>(EMPTY_DRAFT);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [promoFormOpen, setPromoFormOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoName, setPromoName] = useState("");
  const [discountKind, setDiscountKind] = useState<DiscountKind>("percent");
  const [promoPercent, setPromoPercent] = useState("20");
  const [promoOffInr, setPromoOffInr] = useState("100");
  const [promoOffUsd, setPromoOffUsd] = useState("2");
  const [usageKind, setUsageKind] = useState<UsageKind>("once_per_user");
  const [validityKind, setValidityKind] = useState<ValidityKind>("none");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [validDays, setValidDays] = useState("7");
  const [grantEmail, setGrantEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function resetPromoForm() {
    setPromoCode("");
    setPromoName("");
    setDiscountKind("percent");
    setPromoPercent("20");
    setPromoOffInr("100");
    setPromoOffUsd("2");
    setUsageKind("once_per_user");
    setValidityKind("none");
    setValidFrom("");
    setValidUntil("");
    setValidDays("7");
  }

  function promoLabel(promo: PromoRow): string {
    return promo.name?.trim() || promo.notes?.trim() || "";
  }

  function promoSummary(promo: PromoRow): string {
    const bits: string[] = [];
    if (promo.percent_off != null) bits.push(`${promo.percent_off}% off`);
    if (promo.amount_off_inr_paise || promo.amount_off_usd_cents) {
      bits.push(
        `₹${((promo.amount_off_inr_paise ?? 0) / 100).toFixed(0)} / $${((promo.amount_off_usd_cents ?? 0) / 100).toFixed(2)} off`,
      );
    }
    bits.push(promo.max_redemptions === 1 ? "one-time total" : "once per user");
    if (promo.valid_from || promo.valid_until) {
      const from = promo.valid_from ? new Date(promo.valid_from).toLocaleDateString() : "…";
      const until = promo.valid_until ? new Date(promo.valid_until).toLocaleDateString() : "…";
      bits.push(`${from} → ${until}`);
    } else {
      bits.push("no date limit");
    }
    bits.push(`used ${promo.redemption_count}${promo.max_redemptions != null ? `/${promo.max_redemptions}` : ""}`);
    bits.push(promo.active ? "active" : "off");
    return bits.join(" · ");
  }

  async function reload() {
    const [plansRes, promosRes] = await Promise.all([
      fetch("/api/admin/billing/plans"),
      fetch("/api/admin/billing/promos"),
    ]);
    if (!plansRes.ok || !promosRes.ok) {
      setMessage("Failed to load billing data.");
      return;
    }
    const plansBody = (await plansRes.json()) as { plans?: PlanRow[] };
    const promosBody = (await promosRes.json()) as { promos?: PromoRow[] };
    setPlans(plansBody.plans ?? []);
    setPromos(promosBody.promos ?? []);
  }

  useEffect(() => {
    void reload();
  }, []);

  function closePlanModal() {
    setPlanModalOpen(false);
    setEditingKey(null);
    setDraft(EMPTY_DRAFT);
  }

  function startCreate() {
    setEditingKey(null);
    setDraft(EMPTY_DRAFT);
    setMessage(null);
    setPlanModalOpen(true);
  }

  function startEdit(row: PlanRow) {
    setEditingKey(row.plan_key);
    setDraft(draftFromPlan(row));
    setMessage(null);
    setPlanModalOpen(true);
  }

  async function savePlan(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (!draft.title.trim()) {
        setMessage("Plan name is required.");
        return;
      }
      const payload = {
        plan_key: editingKey ?? (draft.plan_key.trim() || undefined),
        title: draft.title.trim(),
        description: draft.description.trim(),
        price_inr_paise: Math.round(Number(draft.priceInr) * 100) || 0,
        price_usd_cents: Math.round(Number(draft.priceUsd) * 100) || 0,
        billing_interval: draft.billing_interval,
        features: {
          ...draft.features,
          billingInterval: draft.billing_interval,
        },
        active: draft.active,
      };
      const response = await fetch("/api/admin/billing/plans", {
        method: editingKey ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(editingKey ? { ...payload, plan_key: editingKey } : payload),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; warning?: string };
      if (!response.ok) {
        setMessage(body.error ?? `Could not save plan (${response.status}).`);
        return;
      }
      setMessage(
        body.warning
          ? `${editingKey ? "Plan updated" : "Plan created"}. ${body.warning}`
          : editingKey
            ? "Plan updated."
            : "Plan created.",
      );
      closePlanModal();
      await reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save plan.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePlan(planKey: string) {
    if (SYSTEM_KEYS.has(planKey)) {
      setMessage("Cannot delete free or pro.");
      return;
    }
    if (!window.confirm(`Delete plan “${planKey}”?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/billing/plans?plan_key=${encodeURIComponent(planKey)}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? "Could not delete plan.");
        return;
      }
      if (editingKey === planKey) closePlanModal();
      setMessage("Plan deleted.");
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
      if (!promoCode.trim()) {
        setMessage("Promo code is required.");
        return;
      }
      if (discountKind === "percent") {
        const pct = Number(promoPercent);
        if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
          setMessage("Percent off must be between 1 and 100.");
          return;
        }
      } else {
        const inr = Number(promoOffInr);
        const usd = Number(promoOffUsd);
        if ((!Number.isFinite(inr) || inr <= 0) && (!Number.isFinite(usd) || usd <= 0)) {
          setMessage("Enter a fixed INR and/or USD amount off.");
          return;
        }
      }

      let valid_from: string | null = null;
      let valid_until: string | null = null;
      if (validityKind === "date_range") {
        valid_from = validFrom ? new Date(`${validFrom}T00:00:00`).toISOString() : null;
        valid_until = validUntil ? new Date(`${validUntil}T23:59:59`).toISOString() : null;
        if (!valid_from && !valid_until) {
          setMessage("Pick a start and/or end date.");
          return;
        }
      } else if (validityKind === "days") {
        const days = Math.max(1, Math.round(Number(validDays) || 0));
        if (!days) {
          setMessage("Enter a valid number of days.");
          return;
        }
        const start = new Date();
        const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
        valid_from = start.toISOString();
        valid_until = end.toISOString();
      }

      const response = await fetch("/api/admin/billing/promos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: promoCode.trim().toUpperCase(),
          name: promoName.trim() || null,
          percent_off: discountKind === "percent" ? Number(promoPercent) : null,
          amount_off_inr_paise:
            discountKind === "fixed" && Number(promoOffInr) > 0 ? Math.round(Number(promoOffInr) * 100) : null,
          amount_off_usd_cents:
            discountKind === "fixed" && Number(promoOffUsd) > 0 ? Math.round(Number(promoOffUsd) * 100) : null,
          max_redemptions: usageKind === "once_global" ? 1 : null,
          valid_from,
          valid_until,
          regions: ["IN", "ROW"],
          active: true,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage(body.error ?? `Could not create promo (${response.status}).`);
        return;
      }
      resetPromoForm();
      setPromoFormOpen(false);
      setMessage("Promo created.");
      await reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create promo.");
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

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <h3 style={heading}>Plans</h3>
          <button type="button" style={primaryGhost} disabled={busy} onClick={startCreate}>
            New plan
          </button>
        </div>
        <p style={muted}>
          Built-in free/pro can be edited but not deleted. New custom plans work even before the DB migration (stored as
          extras until <code>20261210_plan_catalog_intervals.sql</code> is applied).
        </p>

        <div style={{ display: "grid", gap: 8 }}>
          {plans.map((plan) => (
            <div key={plan.plan_key} style={listRow}>
              <div style={{ minWidth: 0 }}>
                <strong>{plan.title}</strong>
                <div style={muted}>
                  {plan.plan_key} · {billingIntervalLabel(intervalOf(plan))} · ₹
                  {(plan.price_inr_paise / 100).toFixed(plan.price_inr_paise % 100 === 0 ? 0 : 2)} · $
                  {(plan.price_usd_cents / 100).toFixed(plan.price_usd_cents % 100 === 0 ? 0 : 2)}
                  {plan.active ? "" : " · inactive"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
                <button type="button" style={ghost} disabled={busy} onClick={() => startEdit(plan)}>
                  Edit
                </button>
                {!SYSTEM_KEYS.has(plan.plan_key) ? (
                  <button type="button" style={ghost} disabled={busy} onClick={() => void deletePlan(plan.plan_key)}>
                    Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {plans.length === 0 ? <p style={muted}>No plans yet.</p> : null}
        </div>
      </section>

      {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}

      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <h3 style={heading}>Promo codes</h3>
          <button
            type="button"
            style={primaryGhost}
            disabled={busy}
            onClick={() => {
              if (promoFormOpen) {
                setPromoFormOpen(false);
                resetPromoForm();
              } else {
                setPromoFormOpen(true);
              }
              setMessage(null);
            }}
          >
            {promoFormOpen ? "Cancel" : "Add promo code"}
          </button>
        </div>

        {promoFormOpen ? (
          <form onSubmit={createPromo} style={inlineForm}>
            <div style={fieldsRow}>
              <label style={label}>
                Code
                <input
                  style={input}
                  value={promoCode}
                  required
                  autoFocus
                  placeholder="FESTIVE20"
                  onChange={(event) => setPromoCode(event.target.value.toUpperCase())}
                />
              </label>
              <label style={label}>
                Name
                <input
                  style={input}
                  value={promoName}
                  placeholder="Festival offer"
                  onChange={(event) => setPromoName(event.target.value)}
                />
              </label>
            </div>

            <label style={label}>
              Discount type
              <select
                style={input}
                value={discountKind}
                onChange={(event) => setDiscountKind(event.target.value as DiscountKind)}
              >
                <option value="percent">Percent off</option>
                <option value="fixed">Fixed amount off</option>
              </select>
            </label>

            {discountKind === "percent" ? (
              <label style={label}>
                Percent off
                <input
                  style={input}
                  value={promoPercent}
                  inputMode="numeric"
                  required
                  onChange={(event) => setPromoPercent(event.target.value)}
                />
              </label>
            ) : (
              <div style={fieldsRow}>
                <label style={label}>
                  INR off
                  <input
                    style={input}
                    value={promoOffInr}
                    inputMode="decimal"
                    required
                    onChange={(event) => setPromoOffInr(event.target.value)}
                  />
                </label>
                <label style={label}>
                  USD off
                  <input
                    style={input}
                    value={promoOffUsd}
                    inputMode="decimal"
                    required
                    onChange={(event) => setPromoOffUsd(event.target.value)}
                  />
                </label>
              </div>
            )}

            <label style={label}>
              Usage
              <select style={input} value={usageKind} onChange={(event) => setUsageKind(event.target.value as UsageKind)}>
                <option value="once_per_user">Once per user (all users can redeem once)</option>
                <option value="once_global">One-time total (only one redemption ever)</option>
              </select>
            </label>

            <label style={label}>
              Validity
              <select
                style={input}
                value={validityKind}
                onChange={(event) => setValidityKind(event.target.value as ValidityKind)}
              >
                <option value="none">No date limit</option>
                <option value="date_range">Start / end dates</option>
                <option value="days">Valid for N days from now</option>
              </select>
            </label>

            {validityKind === "date_range" ? (
              <div style={fieldsRow}>
                <label style={label}>
                  Start date
                  <input style={input} type="date" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} />
                </label>
                <label style={label}>
                  End date
                  <input style={input} type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
                </label>
              </div>
            ) : null}

            {validityKind === "days" ? (
              <label style={label}>
                Days valid
                <input
                  style={input}
                  value={validDays}
                  inputMode="numeric"
                  required
                  onChange={(event) => setValidDays(event.target.value)}
                />
              </label>
            ) : null}

            <button style={button} disabled={busy || !promoCode.trim()} type="submit">
              Create promo
            </button>
            {message ? <p style={{ margin: 0, color: "#9fd9e8" }}>{message}</p> : null}
          </form>
        ) : null}

        <div style={{ display: "grid", gap: 8 }}>
          {promos.map((promo) => (
            <div key={promo.id} style={listRow}>
              <div style={{ minWidth: 0 }}>
                <strong>
                  {promo.code}
                  {promoLabel(promo) ? ` · ${promoLabel(promo)}` : ""}
                </strong>
                <div style={muted}>{promoSummary(promo)}</div>
              </div>
              <button style={ghost} type="button" disabled={busy} onClick={() => void togglePromo(promo.id, promo.active)}>
                {promo.active ? "Disable" : "Enable"}
              </button>
            </div>
          ))}
          {promos.length === 0 ? <p style={muted}>No promo codes yet.</p> : null}
        </div>
      </section>

      <form onSubmit={grantPro} style={card}>
        <h3 style={heading}>Manual Pro grant</h3>
        <label style={label}>
          User email
          <input style={input} value={grantEmail} onChange={(event) => setGrantEmail(event.target.value)} />
        </label>
        <button style={button} disabled={busy || !grantEmail.trim()} type="submit">
          Grant Pro
        </button>
      </form>

      {planModalOpen ? (
        <div
          style={modalBackdrop}
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closePlanModal();
          }}
        >
          <form onSubmit={savePlan} style={modalCard} role="dialog" aria-modal="true" aria-labelledby="plan-modal-title">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
              <h3 id="plan-modal-title" style={heading}>
                {editingKey ? `Edit plan · ${editingKey}` : "Add plan"}
              </h3>
              <button type="button" style={ghost} disabled={busy} onClick={closePlanModal} aria-label="Close">
                Close
              </button>
            </div>
            <label style={label}>
              Plan name
              <input
                style={input}
                value={draft.title}
                required
                autoFocus
                onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              />
            </label>
            {!editingKey ? (
              <label style={label}>
                Plan key (optional — auto from name)
                <input
                  style={input}
                  value={draft.plan_key}
                  placeholder="pro_yearly"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      plan_key: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                    }))
                  }
                />
              </label>
            ) : null}
            <div style={fieldsRow}>
              <label style={label}>
                INR price
                <input
                  style={input}
                  value={draft.priceInr}
                  inputMode="decimal"
                  required
                  onChange={(event) => setDraft((current) => ({ ...current, priceInr: event.target.value }))}
                />
              </label>
              <label style={label}>
                USD price
                <input
                  style={input}
                  value={draft.priceUsd}
                  inputMode="decimal"
                  required
                  onChange={(event) => setDraft((current) => ({ ...current, priceUsd: event.target.value }))}
                />
              </label>
              <label style={label}>
                Billing
                <select
                  style={input}
                  value={draft.billing_interval}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      billing_interval: event.target.value as BillingInterval,
                    }))
                  }
                >
                  <option value="one_time">One-time</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>
            </div>
            <label style={label}>
              Description
              <input
                style={input}
                value={draft.description}
                onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
              />
            </label>
            <fieldset style={featureFieldset}>
              <legend style={featureLegend}>Included features</legend>
              <div style={featureGrid}>
                {FEATURE_TOGGLES.map((item) => (
                  <label key={item.key} style={featureCheck}>
                    <input
                      type="checkbox"
                      checked={draft.features[item.key]}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          features: { ...current.features, [item.key]: event.target.checked },
                        }))
                      }
                      style={checkbox}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <label style={{ ...label, marginTop: 10 }}>
                Ads
                <select
                  style={input}
                  value={draft.features.adMode}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      features: { ...current.features, adMode: event.target.value as AdMode },
                    }))
                  }
                >
                  <option value="standard">Standard ads</option>
                  <option value="minimal">Minimal ads</option>
                  <option value="none">No ads</option>
                </select>
              </label>
            </fieldset>
            <label style={featureCheck}>
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => setDraft((current) => ({ ...current, active: event.target.checked }))}
                style={checkbox}
              />
              <span>Active</span>
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button style={button} disabled={busy || !draft.title.trim()} type="submit">
                {editingKey ? "Save changes" : "Create plan"}
              </button>
              <button type="button" style={ghost} disabled={busy} onClick={closePlanModal}>
                Cancel
              </button>
            </div>
            {message ? <p style={{ margin: 0, color: "#9fd9e8", fontSize: 13 }}>{message}</p> : null}
          </form>
        </div>
      ) : null}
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
const listRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  flexWrap: "wrap",
  alignItems: "center",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(0,0,0,0.18)",
};
const inlineForm: CSSProperties = {
  display: "grid",
  gap: 10,
  padding: 12,
  borderRadius: 10,
  border: "1px solid rgba(122,208,231,0.35)",
  background: "rgba(122,208,231,0.08)",
};
const modalBackdrop: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 80,
  display: "grid",
  placeItems: "center",
  padding: 16,
  background: "rgba(4, 8, 16, 0.72)",
};
const modalCard: CSSProperties = {
  ...card,
  width: "min(560px, 100%)",
  maxHeight: "90vh",
  overflow: "auto",
  background: "#121926",
  border: "1px solid rgba(232,238,248,0.18)",
  boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
};
const heading: CSSProperties = { margin: 0, fontSize: 18 };
const muted: CSSProperties = { margin: 0, opacity: 0.75, fontSize: 14 };
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 13, opacity: 0.9 };
const fieldsRow: CSSProperties = {
  display: "grid",
  gap: 10,
  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
};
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
  whiteSpace: "nowrap",
};
const primaryGhost: CSSProperties = {
  ...ghost,
  borderColor: "rgba(122,208,231,0.55)",
  color: "#9fd9e8",
};
const featureFieldset: CSSProperties = {
  margin: 0,
  padding: "12px 14px 14px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(0,0,0,0.16)",
};
const featureLegend: CSSProperties = {
  padding: "0 6px",
  fontSize: 13,
  opacity: 0.9,
};
const featureGrid: CSSProperties = {
  display: "grid",
  gap: "8px 14px",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
};
const featureCheck: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "16px minmax(0, 1fr)",
  columnGap: 10,
  alignItems: "center",
  fontSize: 13,
  opacity: 0.95,
  cursor: "pointer",
};
const checkbox: CSSProperties = {
  width: 16,
  minWidth: 16,
  maxWidth: 16,
  height: 16,
  minHeight: 16,
  margin: 0,
  padding: 0,
  border: 0,
  borderRadius: 4,
  background: "transparent",
  flexShrink: 0,
  accentColor: "#7ad0e7",
  cursor: "pointer",
};
