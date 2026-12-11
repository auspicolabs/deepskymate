"use client";

/**
 * Web app shell: Tonight / Planner / Profile tabs, auth + planner providers, Sentry init.
 * Tab bodies: minimal-layouts (Tonight), planner-hub, profile-hub.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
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
                <div className="app-footer-brand-block">
                  <Link className="app-footer-brand" href="/" aria-label="DeepSkyMate home">
                    <img
                      className="brand-lockup brand-lockup-dark"
                      src="/deepskymate-logo-dark.svg"
                      alt=""
                      width={120}
                      height={29}
                    />
                  </Link>
                  <div className="app-footer-stores" aria-label="Mobile apps coming soon">
                    <span className="app-footer-store-badge" title="App Store — coming soon" aria-label="App Store, coming soon">
                      <AppStoreBadge />
                    </span>
                    <span className="app-footer-store-badge" title="Google Play — coming soon" aria-label="Google Play, coming soon">
                      <GooglePlayBadge />
                    </span>
                  </div>
                </div>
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

function AppStoreBadge() {
  return (
    <svg className="app-footer-store-svg" viewBox="0 0 120 40" role="img" aria-hidden="true">
      <rect width="120" height="40" rx="6" fill="#0b0b0b" stroke="rgba(255,255,255,0.18)" />
      <path
        fill="#fff"
        d="M24.8 20.2c0-2 1.6-3.1 1.7-3.2-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.3 1 8.3.7 1 1.5 2.1 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.6.7 2.8.7c1.2 0 1.9-1 2.6-2 .8-1.2 1.2-2.3 1.2-2.4 0 0-2.2-.8-2.2-3.3zm-2-5.9c.6-.7 1-1.8.9-2.8-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.7.9.1 1.9-.5 2.6-1.3z"
      />
      <text x="37" y="16.5" fill="#fff" fontFamily="system-ui, Segoe UI, sans-serif" fontSize="7">
        Download on the
      </text>
      <text x="37" y="28.5" fill="#fff" fontFamily="system-ui, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700">
        App Store
      </text>
    </svg>
  );
}

function GooglePlayBadge() {
  return (
    <svg className="app-footer-store-svg" viewBox="0 0 135 40" role="img" aria-hidden="true">
      <rect width="135" height="40" rx="6" fill="#0b0b0b" stroke="rgba(255,255,255,0.18)" />
      <path fill="#34A853" d="M13 9.2 26.5 20 13 30.8V9.2z" />
      <path fill="#FBBC04" d="M13 30.8 20 26.6 26.5 20z" />
      <path fill="#EA4335" d="M26.5 20 20 13.4 13 9.2z" />
      <path fill="#4285F4" d="m13 9.2 13.5 10.8h7.2L17.4 7.8c-.7-.5-1.7-.4-2.3.3L13 9.2z" />
      <path fill="#4285F4" d="M13 30.8c.3.5.9.8 1.5.8.3 0 .7-.1 1-.3L33.7 20h-7.2L13 30.8z" />
      <text x="41" y="16.5" fill="#fff" fontFamily="system-ui, Segoe UI, sans-serif" fontSize="7">
        GET IT ON
      </text>
      <text x="41" y="28.5" fill="#fff" fontFamily="system-ui, Segoe UI, sans-serif" fontSize="11.5" fontWeight="700">
        Google Play
      </text>
    </svg>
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
