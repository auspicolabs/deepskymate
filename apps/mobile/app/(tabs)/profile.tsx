import { useEffect, useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { HubRow } from "@/components/hub-row";
import { Field, GhostButton, OfflineBanner, PrimaryButton, useThemeStyles } from "@/components/ui";
import { useNetworkOnline } from "@/hooks/use-network";
import { APP_NAME, APP_TAGLINE, APP_VERSION, COMPANY_SHORT_NAME } from "@/lib/app-meta";
import { getApiBase } from "@/lib/api";
import { pullProfileFromCloud, pushProfileToCloud, syncAccountCloud } from "@/lib/cloud-sync";
import { EMPTY_PROFILE, loadProfile, saveProfile, type LocalProfile } from "@/lib/storage";
import { useAuth } from "@/state/auth-context";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";
import { colors } from "@/theme/tokens";
import { AdMobBannerSlot } from "@/components/ads/admob-banner-slot";

type AuthMode = "signin" | "signup" | "otp";
type AuthFieldErrors = { email?: string; username?: string };

export default function ProfileScreen() {
  const planner = usePlannerState();
  const auth = useAuth();
  const { entitlement } = useEntitlement();
  const online = useNetworkOnline();
  const styles = useThemeStyles(planner.theme);
  const c = colors(planner.theme);
  const billingUrl = `${getApiBase().replace(/\/$/, "")}/billing`;

  function requireSignIn(title: string) {
    Alert.alert(title, "Sign in to use Free account features like lists, equipment, and locations.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign in", onPress: openAuth },
    ]);
  }

  function requirePro(title: string) {
    Alert.alert(title, "This feature unlocks with a one-time Pro purchase on the web.", [
      { text: "Cancel", style: "cancel" },
      { text: "Upgrade", onPress: () => void Linking.openURL(billingUrl) },
    ]);
  }
  const [profile, setProfile] = useState<LocalProfile>(EMPTY_PROFILE);
  const [message, setMessage] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirm, setAuthConfirm] = useState("");
  const [authOtp, setAuthOtp] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authFieldErrors, setAuthFieldErrors] = useState<AuthFieldErrors>({});

  useEffect(() => {
    void loadProfile().then((next) => {
      setProfile(next);
      setPhoneDraft(next.phone);
    });
  }, []);

  useEffect(() => {
    setPhoneDraft(profile.phone);
  }, [profile.phone]);

  useEffect(() => {
    const meta = auth.user?.user_metadata;
    const metaName =
      typeof meta?.display_name === "string"
        ? meta.display_name.trim()
        : typeof meta?.username === "string"
          ? meta.username.trim()
          : "";
    if (!metaName) return;
    setProfile((current) => {
      if (current.username.trim()) return current;
      const next = { ...current, username: metaName };
      void saveProfile(next);
      return next;
    });
  }, [auth.user?.user_metadata]);

  function updateProfile(patch: Partial<LocalProfile>) {
    setProfile((current) => {
      const next = { ...current, ...patch };
      void saveProfile(next).then(() => pushProfileToCloud(next));
      return next;
    });
  }

  useEffect(() => {
    if (!auth.user) return;
    void syncAccountCloud().then(async () => {
      const remote = await pullProfileFromCloud();
      if (remote) setProfile(remote);
    });
  }, [auth.user?.id]);

  function savePhone() {
    setPhoneBusy(true);
    updateProfile({ phone: phoneDraft.trim() });
    setPhoneBusy(false);
    setMessage("Phone number updated.");
  }

  const accountEmail = auth.user?.email ?? "";
  const accountUsername =
    profile.username.trim() || accountEmail.trim().split("@")[0] || "Account";
  const accountEmailLine = accountEmail.trim() || "No email";
  const accountPhoneLine = profile.phone.trim() || "No phone";
  const phoneDirty = phoneDraft.trim() !== profile.phone.trim();

  function persistUsername(username: string) {
    const name = username.trim().replace(/\s+/g, "");
    if (!name) return;
    updateProfile({ username: name });
  }

  function openAuth() {
    setAuthMode("signin");
    setAuthUsername("");
    setAuthPassword("");
    setAuthConfirm("");
    setAuthOtp("");
    setAuthMessage(null);
    setAuthFieldErrors({});
    setAuthOpen(true);
  }

  async function submitSignIn() {
    setAuthBusy(true);
    setAuthFieldErrors({});
    const result = await auth.signInWithPassword(authEmail, authPassword);
    setAuthBusy(false);
    if (result.error) {
      setAuthMessage(result.error);
      return;
    }
    setAuthOpen(false);
  }

  async function submitSignUp() {
    if (authPassword !== authConfirm) {
      setAuthFieldErrors({});
      setAuthMessage("Password and confirmation do not match.");
      return;
    }
    setAuthBusy(true);
    setAuthMessage(null);
    setAuthFieldErrors({});
    const result = await auth.signUpWithPassword(authEmail, authPassword, authUsername);
    setAuthBusy(false);
    if (result.error) {
      setAuthFieldErrors(result.fieldErrors ?? {});
      setAuthMessage(result.fieldErrors?.email || result.fieldErrors?.username ? null : result.error);
      return;
    }
    persistUsername(authUsername);
    if (result.needsOtp) {
      setAuthMode("otp");
      setAuthOtp("");
      setAuthMessage("Check your email for the activation code.");
      return;
    }
    setAuthOpen(false);
  }

  async function submitOtp() {
    setAuthBusy(true);
    const result = await auth.verifySignupOtp(authEmail, authOtp);
    setAuthBusy(false);
    if (result.error) {
      setAuthMessage(result.error);
      return;
    }
    persistUsername(authUsername);
    setAuthOpen(false);
  }

  async function resendOtp() {
    setAuthBusy(true);
    const result = await auth.resendSignupOtp(authEmail);
    setAuthBusy(false);
    setAuthMessage(result.error ?? "A new code was sent. Check inbox and spam.");
  }

  async function changePassword() {
    if (newPassword !== confirmPassword) {
      setMessage("New password and confirmation do not match.");
      return;
    }
    setPasswordBusy(true);
    const result = await auth.updatePassword(newPassword);
    setPasswordBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    setMessage("Password updated.");
  }

  function confirmDeleteAccount() {
    Alert.alert(
      "Pack up the observatory?",
      "This erases your DeepSkyMate cloud account — synced lists, targets, and night plans fade like a satellite trail. Gear prefs on this device stay put. This cannot be undone.",
      [
        { text: "Keep observing", style: "cancel" },
        {
          text: "Delete forever",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setDeleteBusy(true);
              const result = await auth.deleteAccount();
              setDeleteBusy(false);
              if (result.error) {
                setMessage(result.error);
                return;
              }
              setProfile({ ...EMPTY_PROFILE });
              setMessage("Account deleted. Clear skies ahead — come back anytime.");
            })();
          },
        },
      ],
    );
  }

  const aboutBlock = (
    <View style={{ gap: 10 }}>
      <Text style={[styles.body, { fontWeight: "600", fontSize: 18 }]}>About</Text>
      <Text style={styles.muted}>
        {APP_NAME} · v{APP_VERSION}. {APP_TAGLINE}
      </Text>
      <View style={[styles.card, { paddingVertical: 4, paddingHorizontal: 12 }]}>
        <Text style={[styles.muted, { paddingVertical: 10, paddingHorizontal: 4 }]}>
          Published by {COMPANY_SHORT_NAME}
        </Text>
        <HubRow
          theme={planner.theme}
          title="About DeepSkyMate"
          detail="Version and product details"
          onPress={() => router.push({ pathname: "/profile/about", params: { page: "about" } })}
        />
        <HubRow
          theme={planner.theme}
          title="Terms of use"
          detail="Acceptance, subscriptions, content, and liability"
          onPress={() => router.push({ pathname: "/profile/about", params: { page: "terms" } })}
        />
        <HubRow
          theme={planner.theme}
          title="Privacy"
          detail="How we collect, use, and protect your data"
          onPress={() => router.push({ pathname: "/profile/about", params: { page: "privacy" } })}
        />
        <HubRow
          theme={planner.theme}
          title="Acknowledgements"
          detail="Catalogue, sky, weather, and place data credits"
          onPress={() => router.push({ pathname: "/profile/about", params: { page: "acknowledgements" } })}
        />
      </View>
    </View>
  );

  const authModal = (
    <Modal visible={authOpen} animationType="slide" transparent onRequestClose={() => setAuthOpen(false)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }}>
        <View
          style={{
            backgroundColor: c.bgRaised,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            padding: 16,
            gap: 12,
            maxHeight: "88%",
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={[styles.body, { fontWeight: "700", fontSize: 18 }]}>
              {authMode === "signin" ? "Sign in" : authMode === "signup" ? "Create account" : "Activate account"}
            </Text>
            <GhostButton theme={planner.theme} title="Close" onPress={() => setAuthOpen(false)} />
          </View>

          <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
            {!auth.configured ? (
              <Text style={styles.muted}>
                Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.
              </Text>
            ) : authMode === "otp" ? (
              <>
                <Text style={styles.muted}>
                  We sent a code to {authEmail}. Enter it below (check spam if needed).
                </Text>
                <Field
                  theme={planner.theme}
                  label="Activation code"
                  value={authOtp}
                  onChangeText={(value) => setAuthOtp(value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="12345678"
                  keyboardType="numeric"
                  autoFocus
                />
                <PrimaryButton
                  theme={planner.theme}
                  title={authBusy ? "Verifying…" : "Activate"}
                  disabled={authBusy || authOtp.replace(/\D/g, "").length < 6}
                  onPress={() => void submitOtp()}
                />
                <GhostButton
                  theme={planner.theme}
                  title={authBusy ? "Sending…" : "Resend code"}
                  onPress={() => {
                    if (!authBusy) void resendOtp();
                  }}
                />
                <GhostButton
                  theme={planner.theme}
                  title="Back"
                  onPress={() => {
                    setAuthMode("signup");
                    setAuthMessage(null);
                  }}
                />
              </>
            ) : (
              <>
                <Field
                  theme={planner.theme}
                  label={authMode === "signup" ? "Email" : "Email or username"}
                  value={authEmail}
                  onChangeText={(value) => {
                    setAuthEmail(value);
                    if (authFieldErrors.email) setAuthFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder={
                    authMode === "signup" ? "you@example.com" : "you@example.com or username"
                  }
                  keyboardType={authMode === "signup" ? "email-address" : "default"}
                  textContentType={authMode === "signup" ? "emailAddress" : "username"}
                  autoFocus
                  error={authMode === "signup" ? authFieldErrors.email : null}
                />
                {authMode === "signup" ? (
                  <Field
                    theme={planner.theme}
                    label="Username"
                    value={authUsername}
                    onChangeText={(value) => {
                      setAuthUsername(value.replace(/\s+/g, ""));
                      if (authFieldErrors.username) {
                        setAuthFieldErrors((prev) => ({ ...prev, username: undefined }));
                      }
                    }}
                    placeholder="deepskyimager"
                    autoCapitalize="none"
                    textContentType="username"
                    error={authFieldErrors.username}
                  />
                ) : null}
                <Field
                  theme={planner.theme}
                  label="Password"
                  value={authPassword}
                  onChangeText={setAuthPassword}
                  placeholder={authMode === "signup" ? "At least 8 characters" : "Your password"}
                  secureTextEntry
                  textContentType={authMode === "signup" ? "newPassword" : "password"}
                />
                {authMode === "signup" ? (
                  <Field
                    theme={planner.theme}
                    label="Confirm password"
                    value={authConfirm}
                    onChangeText={setAuthConfirm}
                    placeholder="Repeat password"
                    secureTextEntry
                    textContentType="newPassword"
                  />
                ) : null}
                <PrimaryButton
                  theme={planner.theme}
                  title={
                    authBusy
                      ? authMode === "signin"
                        ? "Signing in…"
                        : "Creating…"
                      : authMode === "signin"
                        ? "Sign in"
                        : "Sign up"
                  }
                  disabled={
                    authBusy ||
                    !authEmail.trim() ||
                    !authPassword ||
                    (authMode === "signup" && (authUsername.trim().length < 2 || !authConfirm))
                  }
                  onPress={() => void (authMode === "signin" ? submitSignIn() : submitSignUp())}
                />
                <GhostButton
                  theme={planner.theme}
                  title={authMode === "signin" ? "Create account" : "Have an account? Sign in"}
                  onPress={() => {
                    setAuthMode(authMode === "signin" ? "signup" : "signin");
                    setAuthMessage(null);
                    setAuthFieldErrors({});
                  }}
                />
              </>
            )}
            {authMessage ? <Text style={styles.muted}>{authMessage}</Text> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 96 }}>
        <Text style={styles.title}>Profile</Text>
        <OfflineBanner theme={planner.theme} online={online} />

        {auth.loading ? (
          <Text style={styles.muted}>Checking session…</Text>
        ) : !auth.user ? (
          <View style={[styles.card, { gap: 12 }]}>
            <Text style={styles.muted}>Sign in to sync lists, gear, and subscription details across devices.</Text>
            <PrimaryButton theme={planner.theme} title="Sign in" onPress={openAuth} />
            <Text style={styles.muted}>Existing accounts use email and password. New accounts activate with an email code.</Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, { gap: 12 }]}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <Pressable
                  onPress={() => setAccountOpen((value) => !value)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: accountOpen }}
                  style={{ flex: 1, gap: 2 }}
                >
                  <Text style={styles.label}>Account</Text>
                  <Text style={[styles.body, { fontWeight: "600" }]} numberOfLines={1}>
                    {accountUsername}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {accountEmailLine}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {accountPhoneLine}
                  </Text>
                </Pressable>
                <GhostButton theme={planner.theme} title="Sign out" onPress={() => void auth.signOut()} />
                <Pressable
                  onPress={() => setAccountOpen((value) => !value)}
                  accessibilityRole="button"
                  accessibilityLabel={accountOpen ? "Collapse account" : "Expand account"}
                  accessibilityState={{ expanded: accountOpen }}
                  hitSlop={8}
                  style={{ paddingTop: 4, paddingHorizontal: 4 }}
                >
                  <Text style={{ color: c.accent, fontSize: 12 }}>{accountOpen ? "▲" : "▼"}</Text>
                </Pressable>
              </View>

              {accountOpen ? (
                <View style={{ gap: 14 }}>
                  <View style={{ gap: 10 }}>
                    <View style={{ gap: 10 }}>
                      <View style={{ gap: 4 }}>
                        <Text style={styles.label}>Username</Text>
                        <Text style={[styles.body, { fontWeight: "600" }]} selectable={false}>
                          {accountUsername}
                        </Text>
                      </View>
                      <View style={{ gap: 4 }}>
                        <Text style={styles.label}>Email</Text>
                        <Text style={[styles.body, { fontWeight: "600" }]} selectable={false}>
                          {accountEmail.trim() || "—"}
                        </Text>
                      </View>
                    </View>
                    <Field
                      theme={planner.theme}
                      label="Phone (optional)"
                      value={phoneDraft}
                      onChangeText={setPhoneDraft}
                      placeholder="+1 …"
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                    />
                    <PrimaryButton
                      theme={planner.theme}
                      title={phoneBusy ? "Updating…" : "Update phone"}
                      disabled={phoneBusy || !phoneDirty}
                      onPress={savePhone}
                    />
                  </View>

                  <View style={{ gap: 10, paddingTop: 4, borderTopWidth: 1, borderTopColor: c.line }}>
                    <Text style={[styles.body, { fontWeight: "600" }]}>Change password</Text>
                    <Field
                      theme={planner.theme}
                      label="New password"
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="At least 8 characters"
                      secureTextEntry
                      textContentType="newPassword"
                    />
                    <Field
                      theme={planner.theme}
                      label="Confirm password"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Repeat new password"
                      secureTextEntry
                      textContentType="newPassword"
                    />
                    <PrimaryButton
                      theme={planner.theme}
                      title={passwordBusy ? "Updating…" : "Update password"}
                      disabled={passwordBusy || !newPassword || !confirmPassword}
                      onPress={() => void changePassword()}
                    />
                  </View>

                  <GhostButton
                    theme={planner.theme}
                    title={deleteBusy ? "Deleting…" : "Delete account"}
                    onPress={confirmDeleteAccount}
                  />

                  {message ? <Text style={styles.muted}>{message}</Text> : null}
                </View>
              ) : null}
            </View>

            <View style={[styles.card, { paddingVertical: 4, paddingHorizontal: 12 }]}>
              <HubRow
                theme={planner.theme}
                title="Target Lists"
                detail="Favorites and named target lists"
                onPress={() => {
                  if (!entitlement.signedIn) return requireSignIn("Target Lists");
                  router.push("/profile/lists");
                }}
              />
              <HubRow
                theme={planner.theme}
                title="Equipment"
                detail="Scopes, cameras, filters"
                onPress={() => {
                  if (!entitlement.signedIn) return requireSignIn("Equipment");
                  router.push("/profile/equipment");
                }}
              />
              <HubRow
                theme={planner.theme}
                title="Locations"
                detail="Observing sites"
                onPress={() => {
                  if (!entitlement.signedIn) return requireSignIn("Locations");
                  router.push("/profile/locations");
                }}
              />
              <HubRow
                theme={planner.theme}
                title="Catalogue"
                detail="Extended catalogue and components"
                onPress={() => {
                  if (!entitlement.signedIn) return requireSignIn("Catalogue");
                  router.push("/profile/catalogue");
                }}
              />
              <HubRow
                theme={planner.theme}
                title="Imaging plans"
                detail="Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions"
                onPress={() => {
                  if (!entitlement.features.imagingPlans) return requirePro("Imaging plans");
                  router.push("/profile/imaging-plans");
                }}
              />
              <HubRow theme={planner.theme} title="Subscription" detail="Plan and billing" onPress={() => router.push("/profile/subscription")} />
            </View>
          </>
        )}

        <View style={{ paddingHorizontal: 16, marginTop: 12, alignItems: "center" }}>
          <AdMobBannerSlot slotKey="profile_footer_banner" />
        </View>

        {aboutBlock}
      </ScrollView>
      {authModal}
    </SafeAreaView>
  );
}
