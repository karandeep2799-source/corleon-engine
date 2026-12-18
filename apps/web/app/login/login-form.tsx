"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginForm({ googleEnabled, emailEnabled }: { googleEnabled: boolean; emailEnabled: boolean }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailEnabled || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await signIn("nodemailer", { email: email.trim(), redirect: false, callbackUrl: "/" });
      if (result?.error) throw new Error("We could not send a sign-in link. Check the email address and try again.");
      setMessage("If that address is eligible, a secure sign-in link is on its way.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-actions">
      {googleEnabled && <button className="login-provider" onClick={() => void signIn("google", { callbackUrl: "/" })}>Continue with Google</button>}
      {emailEnabled && <form onSubmit={submitEmail} className="login-email-form">
        <label htmlFor="login-email">Email address</label>
        <input id="login-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <button className="login-provider primary" type="submit" disabled={busy || !email.trim()}>{busy ? "Sending link…" : "Continue with email"}</button>
      </form>}
      {!googleEnabled && !emailEnabled && <p className="login-unavailable">Sign-in providers are not configured yet. Ask the workspace administrator to configure Google OAuth or the verified email provider.</p>}
      {message && <p className="login-message" role="status">{message}</p>}
      <style>{`
        .login-actions{display:grid;gap:16px;margin-top:28px}.login-provider{width:100%;min-height:46px;border:1px solid rgba(163,177,211,.2);border-radius:11px;background:#171f33;color:#f4f6ff;font-weight:600;font-size:13px}
        .login-provider:hover{border-color:#9a7aff}.login-provider:disabled{opacity:.6;cursor:not-allowed}.login-provider.primary{background:linear-gradient(100deg,#7659df,#5c43d8);border:0}
        .login-email-form{display:grid;gap:9px}.login-email-form label{font-size:11px;color:#aab4ca}.login-email-form input{height:44px;border:1px solid rgba(163,177,211,.2);border-radius:10px;background:#0b1120;color:#f4f6ff;padding:0 12px}
        .login-unavailable,.login-message{font-size:12px;color:#aab4ca;line-height:1.6}
      `}</style>
    </div>
  );
}
