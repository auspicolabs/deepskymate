/**
 * Expo root: auth/entitlement/planner/lists providers + stack for tabs, planner, profile, target.
 */
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { initMobileSentry } from "@/lib/sentry";
import { AuthProvider } from "@/state/auth-context";
import { EntitlementProvider } from "@/state/entitlement-context";
import { ImagingPlansProvider } from "@/state/imaging-plans-context";
import { ListsProvider } from "@/state/lists-context";
import { PlannerProvider, usePlannerState } from "@/state/planner-context";

function RootNav() {
  const { theme } = usePlannerState();
  return (
    <>
      <StatusBar style={theme === "night" ? "light" : "light"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme === "night" ? "#120707" : "#141616" } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="planner" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="target/[id]" options={{ presentation: "card", headerShown: true, title: "Target" }} />
        <Stack.Screen name="setup/[panel]" options={{ presentation: "modal", headerShown: true, title: "Setup" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    initMobileSentry();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <EntitlementProvider>
          <PlannerProvider>
            <ListsProvider>
              <ImagingPlansProvider>
                <RootNav />
              </ImagingPlansProvider>
            </ListsProvider>
          </PlannerProvider>
        </EntitlementProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
