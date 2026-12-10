"use client";

import { useEffect, useState } from "react";
import { AuthProvider } from "./auth-context";
import { ThemeToggle, TonightPage } from "./minimal-layouts";
import { PlannerHubPage } from "./planner-hub";
import { ProfileHubPage } from "./profile-hub";
import { PlannerProvider } from "./planner-context";
import { COPYRIGHT_LINE, FOOTER_NAV_LINKS, FOOTER_SOCIAL_LINKS } from "@/lib/app-meta";
import { useEntitlement } from "@/lib/use-entitlement";
import { initWebSentry } from "@/lib/sentry";
import { usePlanner } from "@/lib/use-planner";

export type AppTab = "tonight" | "planner" | "profile";

export function PlannerApp() {
  const planner = usePlanner();
  const [tab, setTab] = useState<AppTab>("tonight");

  useEffect(() => {
    initWebSentry();
  }, []);

  useEffect(() => {
    function onOpenPlan() {
      setTab("planner");
    }
    window.addEventListener("dss-open-imaging-plan", onOpenPlan);
    return () => window.removeEventListener("dss-open-imaging-plan", onOpenPlan);
  }, []);

  return (
    <AuthProvider>
      <PlannerProvider value={planner}>
        <div className="minimal app-shell">
          <a className="skip" href="#main">
            Skip to content
          </a>
          <div className="shell-inner">
            <header className="app-head">
              <div className="min-bar">
                <AppBrand onGoTonight={() => setTab("tonight")} />
                <div className="main-tabs-row">
                  <nav className="main-tabs" aria-label="Main">
                    <TabButton id="tonight" label="Tonight" active={tab === "tonight"} onSelect={setTab} />
                    <TabButton id="planner" label="Planner" active={tab === "planner"} onSelect={setTab} />
                    <TabButton id="profile" label="Profile" active={tab === "profile"} onSelect={setTab} />
                  </nav>
                  <ThemeToggle />
                </div>
              </div>
            </header>
            <main id="main">
              {tab === "tonight" ? <TonightPage /> : null}
              {tab === "planner" ? <PlannerHubPage /> : null}
              {tab === "profile" ? <ProfileHubPage /> : null}
            </main>
            <footer className="app-footer">
              <div className="app-footer-main">
                <a className="app-footer-brand" href="/" aria-label="DeepSkyMate home">
                  <img
                    className="brand-lockup brand-lockup-dark"
                    src="/deepskymate-logo-dark.svg"
                    alt=""
                    width={180}
                    height={43}
                  />
                </a>
                <nav className="app-footer-nav" aria-label="Footer">
                  {FOOTER_NAV_LINKS.map((link) => (
                    <a key={link.href} href={link.href}>
                      {link.label}
                    </a>
                  ))}
                </nav>
                <nav className="app-footer-social" aria-label="Social">
                  {FOOTER_SOCIAL_LINKS.map((link) => (
                    <a
                      key={link.id}
                      className="app-footer-social-link"
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={link.label}
                      title={link.label}
                    >
                      <SocialIcon id={link.id} />
                    </a>
                  ))}
                </nav>
              </div>
              <p className="app-footer-copy">{COPYRIGHT_LINE}</p>
            </footer>
          </div>
        </div>
      </PlannerProvider>
    </AuthProvider>
  );
}

function SocialIcon({ id }: { id: (typeof FOOTER_SOCIAL_LINKS)[number]["id"] }) {
  if (id === "instagram") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
      </svg>
    );
  }
  if (id === "facebook") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M14.5 8.5V6.8c0-.7.5-1.1 1.2-1.1H17V3h-2.4C11.9 3 10.5 4.6 10.5 7.1v1.4H8.5V11h2v10h3.5V11h2.4l.5-2.5h-2.9z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.7 3H20.5l-6.3 7.2L21.5 21h-5.6l-4.4-5.7L6.3 21H3.5l6.8-7.7L2.7 3h5.7l4 5.2L17.7 3zm-1 16.2h1.6L7.5 4.7H5.8l10.9 14.5z"
      />
    </svg>
  );
}

function AppBrand({ onGoTonight }: { onGoTonight: () => void }) {
  const { entitlement } = useEntitlement();
  return (
    <div className="brand">
      <div className="brand-row">
        <button
          type="button"
          className="brand-home"
          aria-label="DeepSkyMate — go to Tonight"
          onClick={onGoTonight}
        >
          <img
            className="brand-lockup brand-lockup-dark"
            src="/deepskymate-logo-dark.svg"
            alt=""
            width={300}
            height={71}
          />
        </button>
        {entitlement.isPro ? (
          <span className="pro-mark" title="Pro lifetime unlock">
            Pro
          </span>
        ) : null}
      </div>
    </div>
  );
}

function TabButton({
  id,
  label,
  active,
  onSelect,
}: {
  id: AppTab;
  label: string;
  active: boolean;
  onSelect: (tab: AppTab) => void;
}) {
  return (
    <button
      type="button"
      className={`main-tab${active ? " is-active" : ""}`}
      aria-pressed={active}
      onClick={() => onSelect(id)}
    >
      {label}
    </button>
  );
}
