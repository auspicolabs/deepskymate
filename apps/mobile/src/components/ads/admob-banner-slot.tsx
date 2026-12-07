import type { StyleProp, ViewStyle } from "react-native";
import { Platform, View } from "react-native";
import { useEntitlement } from "@/state/entitlement-context";
import { useAdPlacement } from "./use-ad-placement";

/**
 * Banner slot for freemium ads.
 *
 * `expo-ads-admob` is incompatible with Expo Go (native module missing → crash on import).
 * Until we ship a custom/dev client with AdMob, this component:
 * - respects entitlement.adMode
 * - fetches remote `ad_placements` config
 * - renders nothing (safe no-op)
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
  const showAds = entitlement.features.adMode === "standard";
  const { unitId, loading } = useAdPlacement(slotKey);

  // Keep hooks above; only decide render after.
  if (!showAds || loading || !unitId || Platform.OS === "web") return null;

  // Native AdMob banner requires a custom build. Do not import expo-ads-admob here.
  return <View style={[{ height: 0, overflow: "hidden" }, style]} accessibilityElementsHidden />;
}
