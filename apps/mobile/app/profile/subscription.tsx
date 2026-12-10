import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  billingIntervalLabel,
  detectBillingRegion,
  formatPlanPrice,
  planFeatureLines,
  planUnlocksPro,
} from "@dss/core";
import { AdMobBannerSlot } from "@/components/ads/admob-banner-slot";
import { PrimaryButton, useThemeStyles } from "@/components/ui";
import { getApiBase } from "@/lib/api";
import { useAuth } from "@/state/auth-context";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";
import { colors } from "@/theme/tokens";

type InvoiceRow = {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  plan_key: string;
  created_at: string;
  download_url: string;
};

export default function SubscriptionScreen() {
  const planner = usePlannerState();
  const auth = useAuth();
  const { theme } = planner;
  const styles = useThemeStyles(theme);
  const c = colors(theme);
  const { entitlement, plans, loading } = useEntitlement();
  const [promoCode, setPromoCode] = useState("");
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [invoicesBusy, setInvoicesBusy] = useState(false);
  const [invoiceMessage, setInvoiceMessage] = useState<string | null>(null);
  const region = useMemo(
    () => detectBillingRegion(planner.site.timezone),
    [planner.site.timezone],
  );

  function billingUrlFor(planKey: string): string {
    const base = `${getApiBase().replace(/\/$/, "")}/billing`;
    const params = new URLSearchParams();
    params.set("plan", planKey);
    const code = promoCode.trim();
    if (code) params.set("promo", code);
    return `${base}?${params.toString()}`;
  }

  async function loadInvoices() {
    if (!auth.session?.access_token) {
      setInvoiceMessage("Sign in to view invoices.");
      return;
    }
    setInvoicesBusy(true);
    setInvoiceMessage(null);
    try {
      const response = await fetch(`${getApiBase()}/api/billing/invoices`, {
        headers: { Authorization: `Bearer ${auth.session.access_token}` },
      });
      const body = (await response.json().catch(() => ({}))) as {
        invoices?: InvoiceRow[];
        error?: string;
      };
      if (!response.ok) {
        setInvoiceMessage(body.error ?? "Could not load invoices.");
        return;
      }
      setInvoices(body.invoices ?? []);
      if (!(body.invoices ?? []).length) setInvoiceMessage("No invoices yet.");
    } finally {
      setInvoicesBusy(false);
    }
  }

  async function shareInvoice(invoice: InvoiceRow) {
    if (!auth.session?.access_token) return;
    setInvoicesBusy(true);
    try {
      const response = await fetch(`${getApiBase()}${invoice.download_url}`, {
        headers: { Authorization: `Bearer ${auth.session.access_token}` },
      });
      if (!response.ok) {
        setInvoiceMessage("Could not download invoice.");
        return;
      }
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
      const base64 = typeof globalThis.btoa === "function" ? globalThis.btoa(binary) : "";
      const dataUrl = `data:application/pdf;base64,${base64}`;
      await Share.share({
        url: dataUrl,
        message: `DeepSkyMate invoice ${invoice.id.slice(0, 8)}.pdf`,
        title: `Invoice ${invoice.id.slice(0, 8)}.pdf`,
      });
    } finally {
      setInvoicesBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}>
        <Text style={styles.title}>Subscription</Text>
        <Text style={styles.muted}>
          {loading
            ? "Loading plans…"
            : entitlement.signedIn
              ? `Current plan: ${entitlement.title}.`
              : "Guest tonight access until you sign in. Compare plans below."}
        </Text>

        {plans.map((plan) => {
          const isCurrent = entitlement.signedIn
            ? entitlement.planKey === plan.planKey
            : plan.planKey === "free" && entitlement.tier === "guest";
          const isPaid = plan.planKey !== "free" && (plan.priceInrPaise > 0 || plan.priceUsdCents > 0);
          const priceLabel =
            plan.planKey === "free" || (!isPaid && !planUnlocksPro(plan.features))
              ? "Free"
              : formatPlanPrice(plan, region);
          const lines = planFeatureLines(plan.planKey, plan.features, plan.billingInterval);
          const highlight = isCurrent || planUnlocksPro(plan.features) || plan.planKey === "pro";

          return (
            <View
              key={plan.planKey}
              style={[
                styles.card,
                {
                  gap: 10,
                  borderColor: highlight ? c.accent : c.line,
                },
              ]}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                <Text style={[styles.body, { fontWeight: "700" }]}>{plan.title}</Text>
                <Text style={[styles.body, { fontWeight: "700" }]}>
                  {priceLabel}
                  {isPaid ? (
                    <Text style={styles.muted}> {billingIntervalLabel(plan.billingInterval).toLowerCase()}</Text>
                  ) : null}
                </Text>
              </View>
              <Text style={styles.muted}>{plan.description}</Text>
              {lines.map((line) => (
                <Text key={line} style={styles.muted}>
                  • {line}
                </Text>
              ))}
              {isCurrent ? <Text style={styles.accent}>Current plan</Text> : null}
              {!entitlement.signedIn && plan.planKey === "free" ? (
                <Text style={styles.accent}>Sign in to unlock Free</Text>
              ) : null}
              {isPaid && !isCurrent ? (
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
                  <PrimaryButton
                    theme={theme}
                    title={`Choose ${plan.title} · ${priceLabel}`}
                    onPress={() => void Linking.openURL(billingUrlFor(plan.planKey))}
                  />
                </View>
              ) : null}
              {isPaid && isCurrent ? (
                <PrimaryButton
                  theme={theme}
                  title="Open billing"
                  onPress={() => void Linking.openURL(billingUrlFor(plan.planKey))}
                />
              ) : null}
            </View>
          );
        })}

        {entitlement.signedIn ? (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={[styles.body, { fontWeight: "700" }]}>Invoices</Text>
            <PrimaryButton
              theme={theme}
              title={invoicesBusy ? "Working…" : invoices.length ? "Refresh invoices" : "Load invoices"}
              onPress={() => void loadInvoices()}
            />
            {invoiceMessage ? <Text style={styles.muted}>{invoiceMessage}</Text> : null}
            {invoices.map((invoice) => {
              const amount = invoice.amount_cents / 100;
              const label =
                invoice.currency.toUpperCase() === "INR"
                  ? `₹${amount.toFixed(amount % 1 ? 2 : 0)}`
                  : `$${amount.toFixed(amount % 1 ? 2 : 0)}`;
              return (
                <View
                  key={invoice.id}
                  style={{
                    gap: 6,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: c.line,
                  }}
                >
                  <Text style={styles.body}>
                    {label} · {invoice.plan_key} · {invoice.status}
                  </Text>
                  <Text style={styles.muted}>{new Date(invoice.created_at).toLocaleString()}</Text>
                  <Pressable onPress={() => void shareInvoice(invoice)}>
                    <Text style={styles.accent}>Download / share</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={{ alignItems: "center" }}>
          <AdMobBannerSlot slotKey="subscription_footer_banner" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
