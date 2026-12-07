"use client";

import { AdMobBanner } from "expo-ads-admob";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { useEntitlement } from "@/state/entitlement-context";
import { useAdPlacement } from "./use-ad-placement";

export function AdMobBannerSlot({
  slotKey,
  style,
  bannerSize = "smartBannerPortrait",
}: {
  slotKey: string;
  style?: StyleProp<ViewStyle>;
  bannerSize?: "banner" | "largeBanner" | "mediumRectangle" | "fullBanner" | "leaderboard" | "smartBannerPortrait" | "smartBannerLandscape";
}) {
  const { entitlement } = useEntitlement();

  // Pro tier (and any future adMode="none") should fully suppress ads.
  if (entitlement.features.adMode !== "standard") return null;

  const { unitId, loading } = useAdPlacement(slotKey);
  if (loading) return null;
  if (!unitId) return null;

  return (
    <View style={style}>
      <AdMobBanner adUnitID={unitId} bannerSize={bannerSize} />
    </View>
  );
}

