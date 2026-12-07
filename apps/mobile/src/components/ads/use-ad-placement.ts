import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

export type AdPlacement = {
  slot_key: string;
  unit_id: string | null;
};

export function useAdPlacement(slotKey: string) {
  const [unitId, setUnitId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void (async () => {
      if (!supabase) {
        if (!alive) return;
        setUnitId(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const platform = Platform.OS === "ios" ? "ios" : "android";
        const { data, error } = await supabase
          .from("ad_placements")
          .select("slot_key, unit_id")
          .eq("slot_key", slotKey)
          .eq("enabled", true)
          .eq("network", "admob")
          .contains("platforms", [platform])
          .maybeSingle();

        if (!alive) return;
        if (error) {
          setUnitId(null);
          setLoading(false);
          return;
        }

        const next = (data as AdPlacement | null) ?? null;
        setUnitId(next?.unit_id ?? null);
        setLoading(false);
      } catch {
        if (!alive) return;
        setUnitId(null);
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [slotKey]);

  return { unitId, loading };
}

