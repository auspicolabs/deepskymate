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
import { EMPTY_PROFILE, loadProfile, saveProfile, type LocalProfile } from "@/lib/storage";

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
  const [section, setSection] = useState<ProfileSection>("home");
  const [profile, setProfile] = useState<LocalProfile>(EMPTY_PROFILE);
  const [message, setMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [accountOpen, setAccountOpen] = useState(true);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const next = loadProfile();
    setProfile(next);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const mail = auth.user?.email?.trim();
    if (!mail) return;
    setProfile((current) => {
      if (current.email === mail) return current;
      const next = { ...current, email: mail };
      saveProfile(next);
      return next;
    });
  }, [auth.user?.email]);

  useEffect(() => {
    if (!auth.user && section !== "home" && section !== "about" && section !== "terms" && section !== "privacy" && section !== "acknowledgements") {
      setSection("home");
    }
  }, [auth.user, section]);

  function updateProfile(patch: Partial<LocalProfile>) {
    setProfile((current) => {
      const next = { ...current, ...patch };
      saveProfile(next);
      return next;
    });
  }

  const accountEmail = auth.user?.email ?? profile.email;
  const accountSummary = useMemo(() => {
    const name = profile.username.trim() || "Account";
    const mail = accountEmail.trim() || "No email";
    const phone = profile.phone.trim() || "No phone";
    return `${name} · ${mail} · ${phone}`;
  }, [profile.username, accountEmail, profile.phone]);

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
    if (
      !window.confirm(
        "Delete your account permanently? Cloud lists and synced data are removed. Local gear preferences stay in this browser.",
      )
    ) {
      return;
    }
    setDeleteBusy(true);
    const result = await auth.deleteAccount();
    setDeleteBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setProfile({ ...EMPTY_PROFILE });
    setMessage("Account deleted.");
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
      </div>
    );
  }

  if (section === "subscription") {
    return (
      <div className="hub-page">
        <button type="button" className="ghost hub-back" onClick={() => setSection("home")}>
          ← Profile
        </button>
        <header className="hub-intro">
          <h1>Subscription</h1>
          <p>Plan and billing.</p>
        </header>
        <div className="hub-card">
          <p className="note">
            Tonight planning, framing, and local target lists are available now. Paid plans for cloud sync limits, multi-rig,
            and mosaic exports will land here.
          </p>
        </div>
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
            Existing accounts use email and password. New accounts activate with a 6-digit email code.
          </p>
        </div>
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
          <span className="module-gear-chevron" aria-hidden="true">
            {accountOpen ? "▲" : "▼"}
          </span>
        </button>

        {accountOpen ? (
          <div className="profile-account-body">
            <div className="profile-account-row">
              <div className="profile-account-photo">
                <button
                  type="button"
                  className="profile-photo"
                  aria-label="Profile photo"
                  onClick={() => setMessage("Photo picker lands with the next Profile pass.")}
                >
                  {profile.photoUri ? <img src={profile.photoUri} alt="" /> : <span aria-hidden="true">◌</span>}
                </button>
                <p className="note" style={{ margin: 0 }}>
                  {loaded ? "Click photo to change" : "Loading…"}
                </p>
              </div>
              <div className="profile-account-fields">
                <label className="field">
                  Username
                  <input
                    value={profile.username}
                    placeholder="deepskyimager"
                    autoCapitalize="none"
                    autoComplete="username"
                    onChange={(event) => updateProfile({ username: event.target.value })}
                  />
                </label>
                <label className="field">
                  Email
                  <input value={accountEmail} type="email" readOnly />
                </label>
                <label className="field">
                  Phone (optional)
                  <input
                    value={profile.phone}
                    placeholder="+1 …"
                    type="tel"
                    autoComplete="tel"
                    onChange={(event) => updateProfile({ phone: event.target.value })}
                  />
                </label>
              </div>
            </div>

            <div className="profile-auth-actions" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="ghost" onClick={() => void auth.signOut()}>
                Sign out
              </button>
              <button type="button" className="ghost" disabled={deleteBusy} onClick={() => void deleteAccount()}>
                {deleteBusy ? "Deleting…" : "Delete account"}
              </button>
            </div>

            <div className="profile-password">
              <button
                type="button"
                className="module-gear-toggle profile-password-toggle"
                aria-expanded={passwordOpen}
                onClick={() => setPasswordOpen((value) => !value)}
              >
                <span>
                  <strong>Change password</strong>
                </span>
                <span className="module-gear-chevron" aria-hidden="true">
                  {passwordOpen ? "▲" : "▼"}
                </span>
              </button>
              {passwordOpen ? (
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
              ) : null}
            </div>

            {message ? <p className="note">{message}</p> : null}
          </div>
        ) : null}
      </div>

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
