"use client";

import { useEffect, useState } from "react";
import { planShowsAds } from "@dss/core";
import { useEntitlement } from "@/lib/use-entitlement";
import { getBrowserSupabase } from "@/lib/supabase-browser";

/**
 * Temporary freemium ad chrome for web.
 * Visibility follows the active plan's `adMode` from the catalog:
 * - standard / minimal → show placeholders
 * - none → hidden
 */
export function AdSlot({ slotKey, className }: { slotKey: string; className?: string }) {
  const { entitlement } = useEntitlement();
  const adMode = entitlement.features.adMode;
  const showAds = planShowsAds(adMode);
  const [status, setStatus] = useState("Loading placement…");

  useEffect(() => {
    if (!showAds) return;
    let alive = true;
    void (async () => {
      const supabase = getBrowserSupabase();
      if (!supabase) {
        if (alive) setStatus("Placement not enabled yet");
        return;
      }
      try {
        const { data, error } = await supabase
          .from("ad_placements")
          .select("unit_id")
          .eq("slot_key", slotKey)
          .eq("enabled", true)
          .contains("platforms", ["web"])
          .maybeSingle();
        if (!alive) return;
        if (error || !data?.unit_id) setStatus("Placement not enabled yet");
        else setStatus("Placement configured");
      } catch {
        if (alive) setStatus("Placement not enabled yet");
      }
    })();
    return () => {
      alive = false;
    };
  }, [showAds, slotKey]);

  if (!showAds) return null;

  return (
    <aside
      className={["ad-slot", adMode === "minimal" ? "is-minimal" : "", className].filter(Boolean).join(" ")}
      aria-label={`Advertisement placeholder for ${slotKey}`}
    >
      <span className="ad-slot-kicker">Ad{adMode === "minimal" ? " · minimal" : ""}</span>
      <span className="ad-slot-title">Placeholder · AdMob coming later</span>
      <span className="ad-slot-status">{status}</span>
    </aside>
  );
}
