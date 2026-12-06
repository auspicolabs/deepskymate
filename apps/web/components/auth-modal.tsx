"use client";

import { useEffect, useState } from "react";
import { loadProfile, saveProfile } from "@/lib/storage";
import { useAuth } from "./auth-context";

type Mode = "signin" | "signup" | "otp";
type FieldErrors = { email?: string; username?: string };

function persistUsername(username: string) {
  const name = username.trim().replace(/\s+/g, "");
  if (!name) return;
  const current = loadProfile();
  saveProfile({ ...current, username: name });
}

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!open) return;
    setMode("signin");
    setUsername("");
    setPassword("");
    setConfirm("");
    setOtp("");
    setMessage(null);
    setFieldErrors({});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function submitSignIn() {
    setBusy(true);
    setFieldErrors({});
    const result = await auth.signInWithPassword(email, password);
    setBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    onClose();
  }

  async function submitSignUp() {
    if (password !== confirm) {
      setFieldErrors({});
      setMessage("Password and confirmation do not match.");
      return;
    }
    setBusy(true);
    setMessage(null);
    setFieldErrors({});
    const result = await auth.signUpWithPassword(email, password, username);
    setBusy(false);
    if (result.error) {
      setFieldErrors(result.fieldErrors ?? {});
      setMessage(result.fieldErrors?.email || result.fieldErrors?.username ? null : result.error);
      return;
    }
    persistUsername(username);
    if (result.needsOtp) {
      setMode("otp");
      setOtp("");
      setMessage("Check your email for the activation code.");
      return;
    }
    onClose();
  }

  async function submitOtp() {
    setBusy(true);
    const result = await auth.verifySignupOtp(email, otp);
    setBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    persistUsername(username);
    onClose();
  }

  async function resendOtp() {
    setBusy(true);
    const result = await auth.resendSignupOtp(email);
    setBusy(false);
    setMessage(result.error ?? "A new code was sent. Check your inbox and spam folder.");
  }

  return (
    <div className="equipment-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="equipment-dialog auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="equipment-dialog-head">
          <h2 id="auth-dialog-title">
            {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Activate account"}
          </h2>
          <button type="button" className="ghost" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>
        <div className="equipment-dialog-body">
          {!auth.configured ? (
            <p className="note">
              Supabase is not configured in this environment. For local use, set NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/web/.env.local. For the live site, add the same keys in Vercel and
              redeploy.
            </p>
          ) : mode === "otp" ? (
            <>
              <p className="note" style={{ margin: 0 }}>
                We sent a code to <strong>{email}</strong>. Enter it below (check spam if needed).
              </p>
              <label className="field">
                Activation code
                <input
                  value={otp}
                  placeholder="12345678"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </label>
            </>
          ) : (
            <>
              <label className={`field${mode === "signup" && fieldErrors.email ? " has-error" : ""}`}>
                {mode === "signup" ? "Email" : "Email or username"}
                <input
                  type={mode === "signup" ? "email" : "text"}
                  value={email}
                  placeholder={mode === "signup" ? "you@example.com" : "you@example.com or username"}
                  autoCapitalize="none"
                  autoComplete={mode === "signup" ? "email" : "username"}
                  autoFocus
                  aria-invalid={Boolean(mode === "signup" && fieldErrors.email)}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                />
                {mode === "signup" && fieldErrors.email ? (
                  <p className="field-error">{fieldErrors.email}</p>
                ) : null}
              </label>
              {mode === "signup" ? (
                <label className={`field${fieldErrors.username ? " has-error" : ""}`}>
                  Username
                  <input
                    value={username}
                    placeholder="deepskyimager"
                    autoCapitalize="none"
                    autoComplete="username"
                    aria-invalid={Boolean(fieldErrors.username)}
                    onChange={(event) => {
                      setUsername(event.target.value.replace(/\s+/g, ""));
                      if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }}
                  />
                  {fieldErrors.username ? <p className="field-error">{fieldErrors.username}</p> : null}
                </label>
              ) : null}
              <label className="field">
                Password
                <input
                  type="password"
                  value={password}
                  placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {mode === "signup" ? (
                <label className="field">
                  Confirm password
                  <input
                    type="password"
                    value={confirm}
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    onChange={(event) => setConfirm(event.target.value)}
                  />
                </label>
              ) : null}
            </>
          )}
          {message ? <p className="note">{message}</p> : null}
        </div>
        <div className="equipment-dialog-foot" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          {mode === "signin" ? (
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setMode("signup");
                setMessage(null);
                setFieldErrors({});
              }}
            >
              Create account
            </button>
          ) : mode === "signup" ? (
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setMode("signin");
                setMessage(null);
                setFieldErrors({});
              }}
            >
              Have an account? Sign in
            </button>
          ) : (
            <button
              type="button"
              className="ghost"
              disabled={busy}
              onClick={() => void resendOtp()}
            >
              Resend code
            </button>
          )}
          {mode === "signin" ? (
            <button
              type="button"
              className="primary"
              disabled={busy || !email.trim() || !password}
              onClick={() => void submitSignIn()}
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          ) : mode === "signup" ? (
            <button
              type="button"
              className="primary"
              disabled={busy || !email.trim() || username.trim().length < 2 || !password || !confirm}
              onClick={() => void submitSignUp()}
            >
              {busy ? "Creating…" : "Sign up"}
            </button>
          ) : (
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setMode("signup");
                  setMessage(null);
                  setFieldErrors({});
                }}
              >
                Back
              </button>
              <button
                type="button"
                className="primary"
                disabled={busy || otp.replace(/\D/g, "").length < 6}
                onClick={() => void submitOtp()}
              >
                {busy ? "Verifying…" : "Activate"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
