"use client";

import { useEffect, useMemo, useState } from "react";
import { AuthModal } from "./auth-modal";
import { useAuth } from "./auth-context";
import { EquipmentPanel } from "./equipment-panel";
import { ImagingPlansPanel } from "./imaging-plans-panel";
import { LegalPage, legalTitle, type LegalPageId } from "./legal-pages";
import { ListsPanel } from "./lists-panel";
import { LocationsPanel } from "./locations-panel";
import { usePlannerState } from "./planner-context";
import {
  APP_NAME,
  APP_TAGLINE,
  APP_VERSION,
  COMPANY_SHORT_NAME,
} from "@/lib/app-meta";
import { pullProfileFromCloud, pushProfileToCloud, syncAccountCloud } from "@/lib/cloud-sync";
import { EMPTY_PROFILE, loadProfile, saveProfile, type LocalProfile } from "@/lib/storage";
import {
  billingIntervalLabel,
  detectBillingRegion,
  formatPlanPrice,
  planFeatureLines,
  planUnlocksPro,
} from "@dss/core";
import { useEntitlement } from "@/lib/use-entitlement";
import { AdSlot } from "./ad-slot";
import { UpgradeGate } from "./upgrade-gate";

type ProfileSection =
  | "home"
  | "equipment"
  | "lists"
  | "imaging-plans"
  | "locations"
  | "catalogue"
  | "subscription"
  | LegalPageId;

export function ProfileHubPage() {
  const planner = usePlannerState();
  const auth = useAuth();
  const { entitlement, plans } = useEntitlement();
  const [section, setSection] = useState<ProfileSection>("home");
  const [profile, setProfile] = useState<LocalProfile>(EMPTY_PROFILE);
  const [message, setMessage] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [promoDraft, setPromoDraft] = useState("");
  const [invoices, setInvoices] = useState<
    {
      id: string;
      amount_cents: number;
      currency: string;
      status: string;
      plan_key: string;
      created_at: string;
      download_url: string;
    }[]
  >([]);
  const [invoicesLoading, setInvoicesLoading] = useState(false);

  useEffect(() => {
    const next = loadProfile();
    setProfile(next);
    setPhoneDraft(next.phone);
  }, []);

  useEffect(() => {
    const mail = auth.user?.email?.trim();
    const meta = auth.user?.user_metadata;
    const metaName =
      typeof meta?.display_name === "string"
        ? meta.display_name.trim()
        : typeof meta?.username === "string"
          ? meta.username.trim()
          : "";
    if (!mail && !metaName) return;
    setProfile((current) => {
      const next = {
        ...current,
        email: mail || current.email,
        username: current.username.trim() || metaName || current.username,
      };
      if (next.email === current.email && next.username === current.username) return current;
      saveProfile(next);
      return next;
    });
  }, [auth.user?.email, auth.user?.user_metadata]);

  useEffect(() => {
    setPhoneDraft(profile.phone);
  }, [profile.phone]);

  useEffect(() => {
    if (!auth.user && section !== "home" && section !== "about" && section !== "terms" && section !== "privacy" && section !== "acknowledgements") {
      setSection("home");
    }
  }, [auth.user, section]);

  function updateProfile(patch: Partial<LocalProfile>) {
    setProfile((current) => {
      const next = { ...current, ...patch };
      saveProfile(next);
      void pushProfileToCloud(next);
      return next;
    });
  }

  useEffect(() => {
    if (!auth.user) return;
    void syncAccountCloud().then(async () => {
      const remote = await pullProfileFromCloud();
      if (remote) setProfile(remote);
    });
  }, [auth.user?.id]);

  function savePhone() {
    setPhoneBusy(true);
    updateProfile({ phone: phoneDraft.trim() });
    setPhoneBusy(false);
    setMessage("Phone number updated.");
  }

  const accountEmail = auth.user?.email ?? profile.email;
  const accountUsername =
    profile.username.trim() || accountEmail.trim().split("@")[0] || "Account";
  const accountSummary = useMemo(() => {
    const mail = accountEmail.trim() || "No email";
    const phone = profile.phone.trim() || "No phone";
    return `${accountUsername} · ${mail} · ${phone}`;
  }, [accountUsername, accountEmail, profile.phone]);
  const phoneDirty = phoneDraft.trim() !== profile.phone.trim();

  async function submitPasswordChange() {
    if (!newPassword || !confirmPassword) {
      setMessage("Enter and confirm a new password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage("New password and confirmation do not match.");
      return;
    }
    setPasswordBusy(true);
    const result = await auth.updatePassword(newPassword);
    setPasswordBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    setMessage("Password updated.");
  }

  async function deleteAccount() {
    setDeleteBusy(true);
    const result = await auth.deleteAccount();
    setDeleteBusy(false);
    setDeleteConfirmOpen(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setProfile({ ...EMPTY_PROFILE });
    setMessage("Account deleted. Clear skies ahead — come back anytime.");
  }

  if (
    (section === "lists" || section === "equipment" || section === "locations" || section === "catalogue") &&
    !entitlement.signedIn
  ) {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <UpgradeGate
          title="Sign in required"
          detail="Target lists, equipment, locations, and catalogue preferences are available on the Free signed-in plan."
          needSignIn
        />
      </div>
    );
  }

  if (section === "imaging-plans" && !entitlement.features.imagingPlans) {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <UpgradeGate
          title="Imaging plans are Pro"
          detail="Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions unlock with Pro."
        />
      </div>
    );
  }

  if (section === "equipment") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Equipment</h1>
          <p>Scopes, cameras, filters, and named rigs for Tonight framing.</p>
        </header>
        <EquipmentPanel />
        <AdSlot slotKey="equipment_footer_banner" />
      </div>
    );
  }

  if (section === "lists") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Target Lists</h1>
          <p>Favorites and named observing lists.</p>
        </header>
        <ListsPanel />
        <AdSlot slotKey="lists_footer_banner" />
      </div>
    );
  }

  if (section === "imaging-plans") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Imaging plans</h1>
          <p>Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions.</p>
        </header>
        <ImagingPlansPanel />
      </div>
    );
  }

  if (section === "locations") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Locations</h1>
          <p>Saved observing sites.</p>
        </header>
        <LocationsPanel />
        <AdSlot slotKey="locations_footer_banner" />
      </div>
    );
  }

  if (section === "catalogue") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Catalogue</h1>
          <p>
            By default Tonight uses the popular core list (Messier, NGC, IC, Sharpless, …) and hides tiny components of
            larger objects.
          </p>
        </header>
        <div className="hub-card catalogue-prefs">
          <CataloguePref
            label="Include extended catalogue"
            detail="Adds ~19k fainter objects. Slower to score."
            value={planner.includeExtendedCatalogue}
            onChange={planner.setIncludeExtendedCatalogue}
          />
          <CataloguePref
            label="Include component objects"
            detail="Shows letter-suffix pieces such as NGC4676A."
            value={planner.includeComponentObjects}
            onChange={planner.setIncludeComponentObjects}
          />
        </div>
        <p className="note">
          Ranking prefers Messier, then NGC, IC, Sharpless when nights are otherwise similar. Catalogue size:{" "}
          {planner.catalogue ? planner.catalogue.length : "…"}
          {planner.includeExtendedCatalogue
            ? planner.extendedReady
              ? " including extended."
              : " (extended still loading)."
            : " · core only."}
        </p>
        <AdSlot slotKey="catalogue_footer_banner" />
      </div>
    );
  }

  if (section === "subscription") {
    const region = detectBillingRegion(planner.site.timezone);
    const paidPlans = plans.filter(
      (plan) =>
        plan.planKey !== "free" &&
        (plan.priceInrPaise > 0 || plan.priceUsdCents > 0 || planUnlocksPro(plan.features)),
    );
    const primaryPaid = paidPlans.find((plan) => plan.planKey === "pro") ?? paidPlans[0] ?? null;
    const billingHref = (() => {
      const params = new URLSearchParams();
      if (promoDraft.trim()) params.set("promo", promoDraft.trim());
      if (primaryPaid) params.set("plan", primaryPaid.planKey);
      const query = params.toString();
      return query ? `/billing?${query}` : "/billing";
    })();

    async function loadInvoices() {
      if (!auth.session?.access_token) return;
      setInvoicesLoading(true);
      try {
        const response = await fetch("/api/billing/invoices", {
          headers: { Authorization: `Bearer ${auth.session.access_token}` },
        });
        const body = (await response.json().catch(() => ({}))) as {
          invoices?: typeof invoices;
        };
        if (response.ok) setInvoices(body.invoices ?? []);
      } finally {
        setInvoicesLoading(false);
      }
    }

    async function downloadInvoice(invoiceId: string, url: string) {
      if (!auth.session?.access_token) return;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${auth.session.access_token}` },
      });
      if (!response.ok) {
        setMessage("Could not download invoice.");
        return;
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `invoice-${invoiceId.slice(0, 8)}.pdf`;
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    }

    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Subscription</h1>
          <p>
            {entitlement.signedIn
              ? `Current plan: ${entitlement.title}.`
              : "Guest tonight access until you sign in. Compare plans below."}
          </p>
        </header>
        <div className="plan-cards">
          {plans.map((plan) => {
            const isCurrent = entitlement.signedIn
              ? entitlement.planKey === plan.planKey
              : plan.planKey === "free" && entitlement.tier === "guest";
            const isPaid = plan.planKey !== "free" && (plan.priceInrPaise > 0 || plan.priceUsdCents > 0);
            const priceLabel =
              plan.planKey === "free" || (!isPaid && !planUnlocksPro(plan.features))
                ? "Free"
                : formatPlanPrice(plan, region);
            const lines = planFeatureLines(plan.planKey, plan.features, plan.billingInterval);
            const planBillingHref = (() => {
              const params = new URLSearchParams();
              if (promoDraft.trim()) params.set("promo", promoDraft.trim());
              params.set("plan", plan.planKey);
              return `/billing?${params.toString()}`;
            })();
            return (
              <article
                key={plan.planKey}
                className={`plan-card${planUnlocksPro(plan.features) || plan.planKey === "pro" ? " is-pro" : ""}${isCurrent ? " is-current" : ""}`}
              >
                <header className="plan-card-head">
                  <strong>{plan.title}</strong>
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
                {isCurrent ? <p className="plan-card-badge">Current plan</p> : null}
                {!entitlement.signedIn && plan.planKey === "free" ? (
                  <p className="plan-card-badge">Sign in to unlock Free</p>
                ) : null}
                {isPaid && !isCurrent ? (
                  <>
                    <label className="field plan-promo-field">
                      Discount / promo code
                      <div className="billing-promo-row">
                        <input
                          value={promoDraft}
                          autoCapitalize="characters"
                          placeholder="FESTIVE20"
                          onChange={(event) => setPromoDraft(event.target.value.toUpperCase())}
                        />
                      </div>
                    </label>
                    <a className="upgrade-cta" href={planBillingHref}>
                      Choose {plan.title}
                    </a>
                  </>
                ) : null}
                {isPaid && isCurrent ? (
                  <a className="upgrade-cta" href={billingHref}>
                    Manage billing
                  </a>
                ) : null}
              </article>
            );
          })}
        </div>

        {entitlement.signedIn ? (
          <section className="hub-card" style={{ marginTop: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Invoices</h2>
              <button type="button" className="ghost" disabled={invoicesLoading} onClick={() => void loadInvoices()}>
                {invoicesLoading ? "Loading…" : invoices.length ? "Refresh" : "Load invoices"}
              </button>
            </div>
            {invoices.length === 0 ? (
              <p className="note">{invoicesLoading ? "Loading…" : "No invoices loaded yet."}</p>
            ) : (
              <ul className="plan-feature-list">
                {invoices.map((invoice) => {
                  const amount = invoice.amount_cents / 100;
                  const label =
                    invoice.currency.toUpperCase() === "INR"
                      ? `₹${amount.toFixed(amount % 1 ? 2 : 0)}`
                      : `$${amount.toFixed(amount % 1 ? 2 : 0)}`;
                  return (
                    <li key={invoice.id}>
                      {label} · {invoice.plan_key} · {invoice.status} ·{" "}
                      {new Date(invoice.created_at).toLocaleDateString()}{" "}
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => void downloadInvoice(invoice.id, invoice.download_url)}
                      >
                        Download
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}
        <AdSlot slotKey="subscription_footer_banner" />
      </div>
    );
  }

  if (section === "about" || section === "terms" || section === "privacy" || section === "acknowledgements") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>{legalTitle(section)}</h1>
        </header>
        <LegalPage id={section} />
      </div>
    );
  }

  const aboutBlock = (
    <section className="about-section" aria-labelledby="about-heading">
      <header className="hub-intro">
        <h2 id="about-heading">About</h2>
        <p>
          {APP_NAME} · v{APP_VERSION}. {APP_TAGLINE}
        </p>
      </header>
      <div className="hub-card about-card">
        <p className="about-publisher">Published by {COMPANY_SHORT_NAME}</p>
        <ul className="hub-list about-links">
          <HubNav title="About DeepSkyMate" detail="Version and product details" onSelect={() => setSection("about")} />
          <HubNav title="Terms of use" detail="Acceptance, subscriptions, content, and liability" onSelect={() => setSection("terms")} />
          <HubNav title="Privacy" detail="How we collect, use, and protect your data" onSelect={() => setSection("privacy")} />
          <HubNav
            title="Acknowledgements"
            detail="Catalogue, sky, weather, and place data credits"
            onSelect={() => setSection("acknowledgements")}
          />
        </ul>
      </div>
    </section>
  );

  if (auth.loading) {
    return (
      <div className="hub-page">
        <header className="hub-intro">
          <h1>Profile</h1>
          <p className="note">Checking session…</p>
        </header>
        {aboutBlock}
      </div>
    );
  }

  if (!auth.user) {
    return (
      <div className="hub-page">
        <header className="hub-intro">
          <h1>Profile</h1>
          <p>Sign in to sync lists, gear, and subscription details across devices.</p>
        </header>
        <div className="hub-card profile-account" style={{ display: "grid", gap: 12, padding: 16 }}>
          <button type="button" className="primary" onClick={() => setAuthOpen(true)}>
            Sign in
          </button>
          <p className="note" style={{ margin: 0 }}>
            Existing accounts use email and password. New accounts activate with an email code.
          </p>
        </div>
        <AdSlot slotKey="profile_footer_banner" />
        {aboutBlock}
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  return (
    <div className="hub-page">
      <header className="hub-intro">
        <h1>Profile</h1>
      </header>

      <div className="hub-card profile-account">
        <div className="profile-account-head">
          <button
            type="button"
            className="module-gear-toggle profile-account-toggle"
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((value) => !value)}
          >
            <span>
              <strong>Account</strong>
              <span className="note" style={{ display: "block", margin: "2px 0 0" }}>
                {accountSummary}
              </span>
            </span>
          </button>
          <button type="button" className="ghost profile-account-signout" onClick={() => void auth.signOut()}>
            Sign out
          </button>
          <button
            type="button"
            className="profile-account-chevron"
            aria-label={accountOpen ? "Collapse account" : "Expand account"}
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((value) => !value)}
          >
            <span className="module-gear-chevron" aria-hidden="true">
              {accountOpen ? "▲" : "▼"}
            </span>
          </button>
        </div>

        {accountOpen ? (
          <div className="profile-account-body">
            <div className="profile-account-fields">
              <div className="profile-account-identity">
                <div className="profile-account-meta">
                  <span className="profile-account-meta-label">Username</span>
                  <span className="profile-account-meta-value">{accountUsername}</span>
                </div>
                <div className="profile-account-meta">
                  <span className="profile-account-meta-label">Email</span>
                  <span className="profile-account-meta-value">{accountEmail.trim() || "—"}</span>
                </div>
              </div>
              <label className="field">
                Phone (optional)
                <input
                  value={phoneDraft}
                  placeholder="+1 …"
                  type="tel"
                  autoComplete="tel"
                  onChange={(event) => setPhoneDraft(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="primary"
                disabled={phoneBusy || !phoneDirty}
                onClick={savePhone}
              >
                {phoneBusy ? "Updating…" : "Update phone"}
              </button>
            </div>

            <div className="profile-password">
              <strong>Change password</strong>
              <div className="profile-password-body">
                <label className="field">
                  New password
                  <input
                    type="password"
                    value={newPassword}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </label>
                <label className="field">
                  Confirm password
                  <input
                    type="password"
                    value={confirmPassword}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="primary"
                  disabled={passwordBusy || !newPassword || !confirmPassword}
                  onClick={() => void submitPasswordChange()}
                >
                  {passwordBusy ? "Updating…" : "Update password"}
                </button>
              </div>
            </div>

            <button
              type="button"
              className="ghost"
              disabled={deleteBusy}
              onClick={() => setDeleteConfirmOpen(true)}
            >
              {deleteBusy ? "Deleting…" : "Delete account"}
            </button>

            {message ? <p className="note">{message}</p> : null}
          </div>
        ) : null}
      </div>

      {deleteConfirmOpen ? (
        <div
          className="equipment-dialog-backdrop"
          role="presentation"
          onClick={() => {
            if (!deleteBusy) setDeleteConfirmOpen(false);
          }}
        >
          <div
            className="equipment-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="equipment-dialog-head">
              <h2 id="delete-account-title">Pack up the observatory?</h2>
              <button
                type="button"
                className="ghost"
                disabled={deleteBusy}
                onClick={() => setDeleteConfirmOpen(false)}
                aria-label="Close"
              >
                Close
              </button>
            </div>
            <div className="equipment-dialog-body">
              <p className="note" style={{ margin: 0 }}>
                This will erase your DeepSkyMate cloud account — synced lists, targets, and night plans fade like a
                satellite trail. Gear prefs saved in this browser stay put. This cannot be undone.
              </p>
            </div>
            <div className="equipment-dialog-foot" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <button
                type="button"
                className="ghost"
                disabled={deleteBusy}
                onClick={() => setDeleteConfirmOpen(false)}
              >
                Keep observing
              </button>
              <button
                type="button"
                className="primary"
                disabled={deleteBusy}
                onClick={() => void deleteAccount()}
              >
                {deleteBusy ? "Deleting…" : "Yes, delete forever"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ul className="hub-list">
        <HubNav title="Target Lists" detail="Favorites and named target lists" onSelect={() => setSection("lists")} />
        <HubNav title="Equipment" detail="Scopes, cameras, filters" onSelect={() => setSection("equipment")} />
        <HubNav title="Locations" detail="Observing sites" onSelect={() => setSection("locations")} />
        <HubNav title="Catalogue" detail="Extended catalogue and components" onSelect={() => setSection("catalogue")} />
        <HubNav
          title="Imaging plans"
          detail="Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions"
          onSelect={() => setSection("imaging-plans")}
        />
        <HubNav title="Subscription" detail="Plan and billing" onSelect={() => setSection("subscription")} />
      </ul>

      <AdSlot slotKey="profile_footer_banner" />
      {aboutBlock}
    </div>
  );
}

function CataloguePref({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="catalogue-pref">
      <span className="catalogue-pref-copy">
        <strong>{label}</strong>
        <span className="note">{detail}</span>
      </span>
      <button
        type="button"
        role="switch"
        className={`catalogue-switch${value ? " is-on" : ""}`}
        aria-checked={value}
        onClick={() => onChange(!value)}
      >
        <span className="catalogue-switch-thumb" aria-hidden />
      </button>
    </label>
  );
}

function HubNav({
  title,
  detail,
  badge,
  onSelect,
}: {
  title: string;
  detail: string;
  badge?: string;
  onSelect?: () => void;
}) {
  if (!onSelect) {
    return (
      <li className="hub-row">
        <div>
          <strong>{title}</strong>
          <p>{detail}</p>
        </div>
        {badge ? <span className="hub-badge">{badge}</span> : null}
      </li>
    );
  }

  return (
    <li>
      <button type="button" className="hub-row hub-row-btn" onClick={onSelect}>
        <div>
          <strong>{title}</strong>
          <p>{detail}</p>
        </div>
        <span className="hub-chevron" aria-hidden="true">
          →
        </span>
      </button>
    </li>
  );
}
