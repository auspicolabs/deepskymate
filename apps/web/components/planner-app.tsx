"use client";

import { useEffect, useState } from "react";
import { AuthProvider } from "./auth-context";
import { ThemeToggle, TonightPage } from "./minimal-layouts";
import { PlannerHubPage } from "./planner-hub";
import { ProfileHubPage } from "./profile-hub";
import { PlannerProvider } from "./planner-context";
import { COPYRIGHT_LINE } from "@/lib/app-meta";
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
                <div className="brand">
                  <button
                    type="button"
                    className="brand-home"
                    aria-label="DeepSkyMate — go to Tonight"
                    onClick={() => setTab("tonight")}
                  >
                    <img
                      className="brand-lockup brand-lockup-dark"
                      src="/deepskymate-logo-dark.svg"
                      alt=""
                      width={300}
                      height={71}
                    />
                  </button>
                </div>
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
              <p className="app-footer-links">
                <a href="/privacy">Privacy</a>
                <span aria-hidden>·</span>
                <a href="/terms">Terms</a>
              </p>
              <p>{COPYRIGHT_LINE}</p>
            </footer>
          </div>
        </div>
      </PlannerProvider>
    </AuthProvider>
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
