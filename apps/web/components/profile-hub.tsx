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
import { formatPlanPrice } from "@dss/core";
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
  const { entitlement, catalog } = useEntitlement();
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
          <p>Extended catalogue and component objects are toggled in Tonight setup.</p>
        </header>
        <AdSlot slotKey="catalogue_footer_banner" />
      </div>
    );
  }

  if (section === "subscription") {
    const proPrice = formatPlanPrice(catalog.pro, "IN");
    const proPriceUsd = formatPlanPrice(catalog.pro, "ROW");
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Subscription</h1>
          <p>Plan and billing.</p>
        </header>
        <div className="hub-card" style={{ display: "grid", gap: 12 }}>
          <div>
            <strong>{entitlement.isPro ? "Pro" : entitlement.signedIn ? "Free" : "Guest"}</strong>
            <p className="note" style={{ margin: "6px 0 0" }}>
              {entitlement.isPro
                ? "Lifetime unlock active. Advanced planners and imaging plans are available."
                : entitlement.signedIn
                  ? "Tonight plus lists, equipment, and locations. Upgrade for all planner modules."
                  : "Tonight only until you sign in. Sign in for Free features, or unlock Pro."}
            </p>
          </div>
          {!entitlement.isPro ? (
            <p className="note" style={{ margin: 0 }}>
              Pro is a one-time purchase ({proPrice} India / {proPriceUsd} elsewhere).
            </p>
          ) : null}
          <a className="primary" href="/billing">
            {entitlement.isPro ? "Manage billing" : "Upgrade to Pro"}
          </a>
        </div>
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
        <HubNav
          title="Imaging plans"
          detail="Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions"
          onSelect={() => setSection("imaging-plans")}
        />
        <HubNav title="Equipment" detail="Scopes, cameras, filters" onSelect={() => setSection("equipment")} />
        <HubNav title="Locations" detail="Observing sites" onSelect={() => setSection("locations")} />
        <HubNav title="Catalogue" detail="Extended catalogue and components" onSelect={() => setSection("catalogue")} />
        <HubNav title="Subscription" detail="Plan and billing" onSelect={() => setSection("subscription")} />
      </ul>

      <AdSlot slotKey="profile_footer_banner" />
      {aboutBlock}
    </div>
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
