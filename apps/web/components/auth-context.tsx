"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { clearAccountLocalData } from "@/lib/storage";
import { getBrowserSupabase, isSupabaseBrowserConfigured } from "@/lib/supabase-browser";

type AuthResult = { error: string | null };

type AuthContextValue = {
  configured: boolean;
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  signUpWithPassword: (email: string, password: string) => Promise<AuthResult & { needsOtp: boolean }>;
  verifySignupOtp: (email: string, token: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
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
      signInWithPassword: async (email, password) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmed = email.trim();
        if (!trimmed.includes("@")) return { error: "Enter a valid email address." };
        if (!password) return { error: "Enter your password." };
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (error) return { error: error.message };
        if (data.session) setSession(data.session);
        return { error: null };
      },
      signUpWithPassword: async (email, password) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured.", needsOtp: false };
        const trimmed = email.trim();
        if (!trimmed.includes("@")) return { error: "Enter a valid email address.", needsOtp: false };
        if (password.trim().length < 8) return { error: "Use at least 8 characters.", needsOtp: false };
        const { data, error } = await supabase.auth.signUp({
          email: trimmed,
          password,
          options: {
            emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
          },
        });
        if (error) return { error: error.message, needsOtp: false };
        if (data.session) {
          setSession(data.session);
          return { error: null, needsOtp: false };
        }
        // Email confirmation / OTP required.
        return { error: null, needsOtp: true };
      },
      verifySignupOtp: async (email, token) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmedEmail = email.trim();
        const code = token.replace(/\D/g, "").slice(0, 6);
        if (code.length !== 6) return { error: "Enter the 6-digit code from your email." };

        // Confirm-signup mails use type "signup"; some projects send "email".
        let result = await supabase.auth.verifyOtp({
          email: trimmedEmail,
          token: code,
          type: "signup",
        });
        if (result.error) {
          result = await supabase.auth.verifyOtp({
            email: trimmedEmail,
            token: code,
            type: "email",
          });
        }
        if (result.error) return { error: result.error.message };
        if (result.data.session) setSession(result.data.session);
        else {
          const { data } = await supabase.auth.getSession();
          setSession(data.session);
        }
        return { error: null };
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
        setSession(null);
        return { error: null };
      },
      signOut: async () => {
        const supabase = getBrowserSupabase();
        if (!supabase) return;
        await supabase.auth.signOut();
        setSession(null);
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
