import { useEffect, useMemo, useState } from "react";
import { Alert, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { HubRow } from "@/components/hub-row";
import { Field, GhostButton, OfflineBanner, PrimaryButton, useThemeStyles } from "@/components/ui";
import { useNetworkOnline } from "@/hooks/use-network";
import { APP_NAME, APP_TAGLINE, APP_VERSION, COMPANY_SHORT_NAME } from "@/lib/app-meta";
import { EMPTY_PROFILE, loadProfile, saveProfile, type LocalProfile } from "@/lib/storage";
import { useAuth } from "@/state/auth-context";
import { usePlannerState } from "@/state/planner-context";
import { colors } from "@/theme/tokens";

type AuthMode = "signin" | "signup" | "otp";

export default function ProfileScreen() {
  const planner = usePlannerState();
  const auth = useAuth();
  const online = useNetworkOnline();
  const styles = useThemeStyles(planner.theme);
  const c = colors(planner.theme);
  const [profile, setProfile] = useState<LocalProfile>(EMPTY_PROFILE);
  const [message, setMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [accountOpen, setAccountOpen] = useState(true);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirm, setAuthConfirm] = useState("");
  const [authOtp, setAuthOtp] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  useEffect(() => {
    void loadProfile().then((next) => {
      setProfile(next);
      setLoaded(true);
    });
  }, []);

  function updateProfile(patch: Partial<LocalProfile>) {
    setProfile((current) => {
      const next = { ...current, ...patch };
      void saveProfile(next);
      return next;
    });
  }

  const accountEmail = auth.user?.email ?? "";
  const accountSummary = useMemo(() => {
    const name = profile.username.trim() || "Account";
    const mail = accountEmail.trim() || "No email";
    const phone = profile.phone.trim() || "No phone";
    return `${name} · ${mail} · ${phone}`;
  }, [profile.username, profile.phone, accountEmail]);

  function openAuth() {
    setAuthMode("signin");
    setAuthPassword("");
    setAuthConfirm("");
    setAuthOtp("");
    setAuthMessage(null);
    setAuthOpen(true);
  }

  async function submitSignIn() {
    setAuthBusy(true);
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
      setAuthMessage("Password and confirmation do not match.");
      return;
    }
    setAuthBusy(true);
    const result = await auth.signUpWithPassword(authEmail, authPassword);
    setAuthBusy(false);
    if (result.error) {
      setAuthMessage(result.error);
      return;
    }
    if (result.needsOtp) {
      setAuthMode("otp");
      setAuthOtp("");
      setAuthMessage("Check your email for a 6-digit activation code.");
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
    setAuthOpen(false);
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
      "Delete account?",
      "This permanently removes your cloud account, lists, and synced data. Local gear preferences stay on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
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
              setMessage("Account deleted.");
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
                  Enter the 6-digit code emailed to {authEmail}. Confirm signup template must include {"{{ .Token }}"}.
                </Text>
                <Field
                  theme={planner.theme}
                  label="6-digit code"
                  value={authOtp}
                  onChangeText={(value) => setAuthOtp(value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  keyboardType="numeric"
                  autoFocus
                />
                <PrimaryButton
                  theme={planner.theme}
                  title={authBusy ? "Verifying…" : "Activate"}
                  disabled={authBusy || authOtp.replace(/\D/g, "").length !== 6}
                  onPress={() => void submitOtp()}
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
                  label="Email"
                  value={authEmail}
                  onChangeText={setAuthEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  autoFocus
                />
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
                    (authMode === "signup" && !authConfirm)
                  }
                  onPress={() => void (authMode === "signin" ? submitSignIn() : submitSignUp())}
                />
                <GhostButton
                  theme={planner.theme}
                  title={authMode === "signin" ? "Create account" : "Have an account? Sign in"}
                  onPress={() => {
                    setAuthMode(authMode === "signin" ? "signup" : "signin");
                    setAuthMessage(null);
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
            <Text style={styles.muted}>Existing accounts use email and password. New accounts activate with a 6-digit email code.</Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, { gap: 12 }]}>
              <Pressable
                onPress={() => setAccountOpen((value) => !value)}
                accessibilityRole="button"
                accessibilityState={{ expanded: accountOpen }}
                style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.label}>Account</Text>
                  <Text style={[styles.body, { fontWeight: "600" }]} numberOfLines={2}>
                    {accountSummary}
                  </Text>
                </View>
                <Text style={{ color: c.accent, fontSize: 12, marginTop: 4 }}>{accountOpen ? "▲" : "▼"}</Text>
              </Pressable>

              {accountOpen ? (
                <View style={{ gap: 14 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
                    <Pressable
                      onPress={() => setMessage("Photo picker lands with the next Profile pass.")}
                      accessibilityRole="button"
                      accessibilityLabel="Profile photo"
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: 44,
                        borderWidth: 1,
                        borderColor: c.lineStrong,
                        backgroundColor: c.bgSunken,
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      {profile.photoUri ? (
                        <Image source={{ uri: profile.photoUri }} style={{ width: 88, height: 88 }} />
                      ) : (
                        <Text style={{ color: c.faint, fontSize: 28 }}>◌</Text>
                      )}
                    </Pressable>

                    <View style={{ flex: 1, gap: 10 }}>
                      <Text style={styles.muted}>{loaded ? "Tap photo to change" : "Loading…"}</Text>
                      <Field
                        theme={planner.theme}
                        label="Username"
                        value={profile.username}
                        onChangeText={(username) => updateProfile({ username })}
                        placeholder="deepskyimager"
                        autoCapitalize="none"
                        textContentType="username"
                      />
                      <Field
                        theme={planner.theme}
                        label="Email"
                        value={accountEmail}
                        onChangeText={() => undefined}
                        placeholder="you@example.com"
                        keyboardType="email-address"
                        editable={false}
                        textContentType="emailAddress"
                      />
                      <Field
                        theme={planner.theme}
                        label="Phone (optional)"
                        value={profile.phone}
                        onChangeText={(phone) => updateProfile({ phone })}
                        placeholder="+1 …"
                        keyboardType="phone-pad"
                        textContentType="telephoneNumber"
                      />
                    </View>
                  </View>

                  <GhostButton theme={planner.theme} title="Sign out" onPress={() => void auth.signOut()} />
                  <GhostButton
                    theme={planner.theme}
                    title={deleteBusy ? "Deleting…" : "Delete account"}
                    onPress={confirmDeleteAccount}
                  />

                  <View style={{ gap: 10, paddingTop: 4, borderTopWidth: 1, borderTopColor: c.line }}>
                    <Pressable
                      onPress={() => setPasswordOpen((value) => !value)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: passwordOpen }}
                      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}
                    >
                      <Text style={[styles.body, { fontWeight: "600" }]}>Change password</Text>
                      <Text style={{ color: c.accent, fontSize: 12 }}>{passwordOpen ? "▲" : "▼"}</Text>
                    </Pressable>
                    {passwordOpen ? (
                      <View style={{ gap: 10 }}>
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
                    ) : null}
                  </View>

                  {message ? <Text style={styles.muted}>{message}</Text> : null}
                </View>
              ) : null}
            </View>

            <View style={[styles.card, { paddingVertical: 4, paddingHorizontal: 12 }]}>
              <HubRow theme={planner.theme} title="Target Lists" detail="Favorites and named target lists" onPress={() => router.push("/profile/lists")} />
              <HubRow
                theme={planner.theme}
                title="Imaging plans"
                detail="Saved Multi-target, Single-target, Mosaic, Multi-rigs, and Collage sessions"
                onPress={() => router.push("/profile/imaging-plans")}
              />
              <HubRow theme={planner.theme} title="Equipment" detail="Scopes, cameras, filters" onPress={() => router.push("/profile/equipment")} />
              <HubRow theme={planner.theme} title="Locations" detail="Observing sites" onPress={() => router.push("/profile/locations")} />
              <HubRow theme={planner.theme} title="Catalogue" detail="Extended catalogue and components" onPress={() => router.push("/profile/catalogue")} />
              <HubRow theme={planner.theme} title="Subscription" detail="Plan and billing" onPress={() => router.push("/profile/subscription")} />
            </View>
          </>
        )}

        {aboutBlock}
      </ScrollView>
      {authModal}
    </SafeAreaView>
  );
}
