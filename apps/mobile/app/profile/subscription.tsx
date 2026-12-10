import { useMemo, useState } from "react";
import { Linking, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { detectBillingRegion, formatPlanPrice, planFeatureLines } from "@dss/core";
import { AdMobBannerSlot } from "@/components/ads/admob-banner-slot";
import { PrimaryButton, useThemeStyles } from "@/components/ui";
import { getApiBase } from "@/lib/api";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";
import { colors } from "@/theme/tokens";

export default function SubscriptionScreen() {
  const planner = usePlannerState();
  const { theme } = planner;
  const styles = useThemeStyles(theme);
  const c = colors(theme);
  const { entitlement, catalog, loading } = useEntitlement();
  const [promoCode, setPromoCode] = useState("");
  const region = useMemo(
    () => detectBillingRegion(planner.site.timezone),
    [planner.site.timezone],
  );
  const proPrice = formatPlanPrice(catalog.pro, region);
  const freeLines = planFeatureLines("free", catalog.free.features);
  const proLines = planFeatureLines("pro", catalog.pro.features);
  const billingUrl = useMemo(() => {
    const base = `${getApiBase().replace(/\/$/, "")}/billing`;
    const code = promoCode.trim();
    return code ? `${base}?promo=${encodeURIComponent(code)}` : base;
  }, [promoCode]);

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}>
        <Text style={styles.title}>Subscription</Text>
        <Text style={styles.muted}>
          {loading
            ? "Loading plan…"
            : entitlement.isPro
              ? "Lifetime Pro unlock is active."
              : entitlement.signedIn
                ? "You are on Free. Compare plans below."
                : "Guest tonight access until you sign in. Compare Free and Pro below."}
        </Text>

        <View
          style={[
            styles.card,
            {
              gap: 10,
              borderColor:
                entitlement.tier === "free" || entitlement.tier === "guest" ? c.accent : c.line,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
            <Text style={[styles.body, { fontWeight: "700" }]}>{catalog.free.title}</Text>
            <Text style={[styles.body, { fontWeight: "700" }]}>Free</Text>
          </View>
          <Text style={styles.muted}>{catalog.free.description}</Text>
          {freeLines.map((line) => (
            <Text key={line} style={styles.muted}>
              • {line}
            </Text>
          ))}
          {entitlement.tier === "free" ? <Text style={styles.accent}>Current plan</Text> : null}
          {entitlement.tier === "guest" ? <Text style={styles.accent}>Sign in to unlock Free</Text> : null}
        </View>

        <View
          style={[
            styles.card,
            {
              gap: 10,
              borderColor: c.accent,
            },
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
            <Text style={[styles.body, { fontWeight: "700" }]}>{catalog.pro.title}</Text>
            <Text style={[styles.body, { fontWeight: "700" }]}>
              {proPrice} <Text style={styles.muted}>one-time</Text>
            </Text>
          </View>
          <Text style={styles.muted}>{catalog.pro.description}</Text>
          {proLines.map((line) => (
            <Text key={line} style={styles.muted}>
              • {line}
            </Text>
          ))}
          {entitlement.isPro ? (
            <Text style={styles.accent}>Current plan</Text>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Discount / promo code</Text>
              <TextInput
                style={styles.input}
                value={promoCode}
                onChangeText={(value) => setPromoCode(value.toUpperCase())}
                placeholder="FESTIVE20"
                placeholderTextColor={c.faint}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>
          )}
          <PrimaryButton
            theme={theme}
            title={entitlement.isPro ? "Open billing" : `Upgrade to Pro · ${proPrice}`}
            onPress={() => void Linking.openURL(billingUrl)}
          />
        </View>

        <View style={{ alignItems: "center" }}>
          <AdMobBannerSlot slotKey="subscription_footer_banner" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
