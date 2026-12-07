import type { StyleProp, ViewStyle } from "react-native";
import { Platform, Text, View } from "react-native";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";
import { colors } from "@/theme/tokens";
import { useAdPlacement } from "./use-ad-placement";

/**
 * Banner slot for freemium ads.
 *
 * `expo-ads-admob` is incompatible with Expo Go (native module missing → crash on import).
 * Until a custom/dev client ships real AdMob, free/guest users see a temporary placeholder
 * so layout can be verified. Pro (`adMode` minimal/none) stays hidden.
 */
export function AdMobBannerSlot({
  slotKey,
  style,
}: {
  slotKey: string;
  style?: StyleProp<ViewStyle>;
  bannerSize?:
    | "banner"
    | "largeBanner"
    | "mediumRectangle"
    | "fullBanner"
    | "leaderboard"
    | "smartBannerPortrait"
    | "smartBannerLandscape";
}) {
  const { entitlement } = useEntitlement();
  const { theme } = usePlannerState();
  const c = colors(theme);
  const showAds = entitlement.features.adMode === "standard";
  const { unitId, loading } = useAdPlacement(slotKey);

  if (!showAds || Platform.OS === "web") return null;

  const status = loading ? "Loading placement…" : unitId ? "Placement configured" : "Placement not enabled yet";

  return (
    <View
      style={[
        {
          width: "100%",
          maxWidth: 360,
          minHeight: 50,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: c.line,
          borderStyle: "dashed",
          backgroundColor: c.bgSunken,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 12,
          paddingVertical: 10,
          gap: 2,
        },
        style,
      ]}
      accessibilityLabel={`Advertisement placeholder for ${slotKey}`}
    >
      <Text style={{ color: c.faint, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" }}>Ad</Text>
      <Text style={{ color: c.muted, fontSize: 13, textAlign: "center" }}>Placeholder · AdMob coming later</Text>
      <Text style={{ color: c.faint, fontSize: 11, textAlign: "center" }}>{status}</Text>
    </View>
  );
}
