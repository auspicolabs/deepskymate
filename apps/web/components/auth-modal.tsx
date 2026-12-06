"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./auth-context";

type Mode = "signin" | "signup" | "otp";

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("signin");
    setPassword("");
    setConfirm("");
    setOtp("");
    setMessage(null);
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
      setMessage("Password and confirmation do not match.");
      return;
    }
    setBusy(true);
    const result = await auth.signUpWithPassword(email, password);
    setBusy(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    if (result.needsOtp) {
      setMode("otp");
      setOtp("");
      setMessage("Check your email for a 6-digit activation code.");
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
    onClose();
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
                We sent a code to <strong>{email}</strong>. Enter it below. Your Confirm signup email template must
                include <code>{"{{ .Token }}"}</code>.
              </p>
              <label className="field">
                6-digit code
                <input
                  value={otp}
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                Email
                <input
                  type="email"
                  value={email}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoFocus
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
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
            <button type="button" className="ghost" onClick={() => { setMode("signup"); setMessage(null); }}>
              Create account
            </button>
          ) : mode === "signup" ? (
            <button type="button" className="ghost" onClick={() => { setMode("signin"); setMessage(null); }}>
              Have an account? Sign in
            </button>
          ) : (
            <button type="button" className="ghost" onClick={() => { setMode("signup"); setMessage(null); }}>
              Back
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
              disabled={busy || !email.trim() || !password || !confirm}
              onClick={() => void submitSignUp()}
            >
              {busy ? "Creating…" : "Sign up"}
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={busy || otp.replace(/\D/g, "").length !== 6}
              onClick={() => void submitOtp()}
            >
              {busy ? "Verifying…" : "Activate"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
