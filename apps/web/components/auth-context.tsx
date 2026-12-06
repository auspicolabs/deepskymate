"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { clearAccountLocalData } from "@/lib/storage";
import { getBrowserSupabase, isSupabaseBrowserConfigured } from "@/lib/supabase-browser";

type AuthContextValue = {
  configured: boolean;
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithEmail: (email: string) => Promise<{ error: string | null }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  deleteAccount: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseBrowserConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(configured);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured,
      session,
      user: session?.user ?? null,
      loading,
      signInWithEmail: async (email) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmed = email.trim();
        if (!trimmed.includes("@")) return { error: "Enter a valid email address." };
        const { error } = await supabase.auth.signInWithOtp({
          email: trimmed,
          options: { shouldCreateUser: true },
        });
        return { error: error?.message ?? null };
      },
      verifyEmailOtp: async (email, token) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmedEmail = email.trim();
        const code = token.replace(/\D/g, "").slice(0, 6);
        if (code.length !== 6) return { error: "Enter the 6-digit code from your email." };
        const { error } = await supabase.auth.verifyOtp({
          email: trimmedEmail,
          token: code,
          type: "email",
        });
        return { error: error?.message ?? null };
      },
      updatePassword: async (password) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        if (!session) return { error: "Sign in before changing your password." };
        const trimmed = password.trim();
        if (trimmed.length < 8) return { error: "Use at least 8 characters." };
        const { error } = await supabase.auth.updateUser({ password: trimmed });
        return { error: error?.message ?? null };
      },
      deleteAccount: async () => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        if (!session?.access_token) return { error: "Sign in before deleting your account." };
        try {
          const response = await fetch("/api/account/delete", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session.access_token}`,
              "Content-Type": "application/json",
            },
          });
          if (!response.ok) {
            const body = (await response.json().catch(() => null)) as { error?: string } | null;
            return { error: body?.error ?? `Delete failed (${response.status}).` };
          }
        } catch {
          return { error: "Could not reach the server to delete your account." };
        }
        clearAccountLocalData();
        await supabase.auth.signOut();
        return { error: null };
      },
      signOut: async () => {
        const supabase = getBrowserSupabase();
        if (!supabase) return;
        await supabase.auth.signOut();
      },
    }),
    [configured, session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
