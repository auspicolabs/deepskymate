"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { clearAccountLocalData } from "@/lib/storage";
import { getBrowserSupabase, isSupabaseBrowserConfigured } from "@/lib/supabase-browser";

type AuthResult = { error: string | null };

type SignUpFieldErrors = { email?: string; username?: string };

type SignUpResult = AuthResult & {
  needsOtp: boolean;
  fieldErrors?: SignUpFieldErrors;
};

type AuthContextValue = {
  configured: boolean;
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithPassword: (login: string, password: string) => Promise<AuthResult>;
  signUpWithPassword: (
    email: string,
    password: string,
    username: string,
  ) => Promise<SignUpResult>;
  verifySignupOtp: (email: string, token: string) => Promise<AuthResult>;
  resendSignupOtp: (email: string) => Promise<AuthResult>;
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
      signInWithPassword: async (login, password) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmed = login.trim();
        if (!trimmed) return { error: "Enter your email or username." };
        if (!password) return { error: "Enter your password." };

        let email = trimmed;
        if (!trimmed.includes("@")) {
          const { data: resolved, error: resolveError } = await supabase.rpc("resolve_login_email", {
            p_identifier: trimmed,
          });
          if (resolveError) {
            return { error: resolveError.message || "Could not look up that username." };
          }
          if (typeof resolved !== "string" || !resolved.includes("@")) {
            return { error: "No account found for that username." };
          }
          email = resolved;
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) return { error: error.message };
        if (data.session) setSession(data.session);
        return { error: null };
      },
      signUpWithPassword: async (email, password, username) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured.", needsOtp: false };
        const trimmed = email.trim();
        const name = username.trim().replace(/\s+/g, "");
        if (!trimmed.includes("@")) {
          return {
            error: "Enter a valid email address.",
            needsOtp: false,
            fieldErrors: { email: "Enter a valid email address." },
          };
        }
        if (name.length < 2) {
          return {
            error: "Choose a username (at least 2 characters).",
            needsOtp: false,
            fieldErrors: { username: "Choose a username (at least 2 characters)." },
          };
        }
        if (name.length > 32) {
          return {
            error: "Username must be 32 characters or fewer.",
            needsOtp: false,
            fieldErrors: { username: "Username must be 32 characters or fewer." },
          };
        }
        if (!/^[a-zA-Z0-9._-]+$/.test(name)) {
          return {
            error: "Username can use letters, numbers, dots, underscores, and hyphens.",
            needsOtp: false,
            fieldErrors: { username: "Username can use letters, numbers, dots, underscores, and hyphens." },
          };
        }
        if (password.trim().length < 8) return { error: "Use at least 8 characters.", needsOtp: false };

        const { data: availability, error: availabilityError } = await supabase.rpc(
          "check_signup_availability",
          { p_email: trimmed, p_username: name },
        );
        if (availabilityError) {
          return { error: availabilityError.message || "Could not verify email or username.", needsOtp: false };
        }
        const row = (Array.isArray(availability) ? availability[0] : availability) as
          | { email_taken?: boolean; username_taken?: boolean }
          | null
          | undefined;
        const fieldErrors: SignUpFieldErrors = {};
        if (row?.email_taken) {
          fieldErrors.email = "This email is already registered. Use a different email or sign in.";
        }
        if (row?.username_taken) {
          fieldErrors.username = "This username is already taken. Choose another.";
        }
        if (fieldErrors.email || fieldErrors.username) {
          const error =
            fieldErrors.email && fieldErrors.username
              ? "Email and username are already in use. Change them to continue."
              : (fieldErrors.email ?? fieldErrors.username ?? null);
          return { error, needsOtp: false, fieldErrors };
        }

        const { data, error } = await supabase.auth.signUp({
          email: trimmed,
          password,
          options: {
            emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
            data: { username: name, display_name: name },
          },
        });
        if (error) {
          const message = error.message;
          const lower = message.toLowerCase();
          if (lower.includes("already") || lower.includes("registered") || lower.includes("exists")) {
            return {
              error: "This email is already registered. Use a different email or sign in.",
              needsOtp: false,
              fieldErrors: { email: "This email is already registered. Use a different email or sign in." },
            };
          }
          return { error: message, needsOtp: false };
        }
        if (data.session) {
          setSession(data.session);
          if (data.user?.id) {
            await supabase.from("profiles").update({ display_name: name }).eq("id", data.user.id);
          }
          return { error: null, needsOtp: false };
        }
        // Existing confirmed accounts return a fake user with empty identities and no email.
        const identities = data.user?.identities;
        if (Array.isArray(identities) && identities.length === 0) {
          return {
            error: "This email is already registered. Use a different email or sign in.",
            needsOtp: false,
            fieldErrors: { email: "This email is already registered. Use a different email or sign in." },
          };
        }
        // Email confirmation / OTP required.
        return { error: null, needsOtp: true };
      },
      verifySignupOtp: async (email, token) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmedEmail = email.trim();
        // Supabase mailer OTP length is configurable (6–10); hosted default is often 8.
        const code = token.replace(/\D/g, "").slice(0, 10);
        if (code.length < 6 || code.length > 10) {
          return { error: "Enter the activation code from your email." };
        }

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
        const user = result.data.user ?? result.data.session?.user;
        const name =
          typeof user?.user_metadata?.display_name === "string"
            ? user.user_metadata.display_name.trim()
            : typeof user?.user_metadata?.username === "string"
              ? user.user_metadata.username.trim()
              : "";
        if (user?.id && name) {
          await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
        }
        return { error: null };
      },
      resendSignupOtp: async (email) => {
        const supabase = getBrowserSupabase();
        if (!supabase) return { error: "Supabase is not configured." };
        const trimmed = email.trim();
        if (!trimmed.includes("@")) return { error: "Enter a valid email address." };
        const { error } = await supabase.auth.resend({
          type: "signup",
          email: trimmed,
          options: {
            emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
          },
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
