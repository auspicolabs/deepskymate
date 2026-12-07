import { Linking, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatPlanPrice } from "@dss/core";
import { AdMobBannerSlot } from "@/components/ads/admob-banner-slot";
import { PrimaryButton, useThemeStyles } from "@/components/ui";
import { getApiBase } from "@/lib/api";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";

export default function SubscriptionScreen() {
  const { theme } = usePlannerState();
  const styles = useThemeStyles(theme);
  const { entitlement, catalog, loading } = useEntitlement();
  const billingUrl = `${getApiBase().replace(/\/$/, "")}/billing`;

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <View style={{ padding: 16, gap: 14 }}>
        <Text style={styles.title}>Subscription</Text>
        <View style={[styles.card, { gap: 8 }]}>
          <Text style={[styles.body, { fontWeight: "600" }]}>
            {loading ? "…" : entitlement.isPro ? "Pro" : entitlement.signedIn ? "Free" : "Guest"}
          </Text>
          <Text style={styles.muted}>
            {entitlement.isPro
              ? "Lifetime unlock active. All planner modules and imaging plans are available."
              : entitlement.signedIn
                ? "Tonight plus lists, equipment, and locations. Upgrade for Multi-target, Mosaic, Multi-rigs, and more."
                : "Tonight only until you sign in. Sign in for Free features, or unlock Pro on the web."}
          </Text>
          {!entitlement.isPro ? (
            <Text style={styles.muted}>
              Pro is a one-time purchase ({formatPlanPrice(catalog.pro, "IN")} India /{" "}
              {formatPlanPrice(catalog.pro, "ROW")} elsewhere). Promo codes are entered on the web billing page.
            </Text>
          ) : null}
          <PrimaryButton
            theme={theme}
            title={entitlement.isPro ? "Open billing" : "Upgrade on web"}
            onPress={() => void Linking.openURL(billingUrl)}
          />
          <Text style={[styles.muted, { fontSize: 12 }]}>{billingUrl}</Text>
        </View>
        <View style={{ alignItems: "center" }}>
          <AdMobBannerSlot slotKey="subscription_footer_banner" />
        </View>
      </View>
    </SafeAreaView>
  );
}
