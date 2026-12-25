"use client";

import Link from "next/link";
import { useState } from "react";

import {
  PORTAL_EMAIL_PATTERN,
  PORTAL_LOGIN_COPY,
  type PortalLoginLang,
} from "@/content/portal-login";
import { PasswordInput } from "@/components/portal/office/ui";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export function PortalPassword({
  lang,
  mode,
  token = "",
  invite = false,
}: {
  lang: PortalLoginLang;
  mode: "forgot" | "reset";
  token?: string;
  invite?: boolean;
}) {
  const copy = PORTAL_LOGIN_COPY[lang];
  const heading = mode === "forgot" ? copy.forgotPassword : invite ? copy.inviteTitle : copy.resetTitle;
  const submitLabel = mode === "forgot" ? copy.forgotPassword : copy.resetSubmit;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (mode === "forgot" && !PORTAL_EMAIL_PATTERN.test(email)) {
      setError(copy.emailInvalid);
      return;
    }
    if (mode === "reset" && password.length < 8) {
      setError(copy.passwordRequired);
      return;
    }
    if (mode === "reset" && password !== confirmation) {
      setError(copy.passwordRequired);
      return;
    }
    setPending(true);
    const response = await fetch(mode === "forgot" ? "/api/v1/portal/password/forgot" : "/api/v1/portal/password/reset", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(mode === "forgot"
        ? { email }
        : { token, password, password_confirmation: confirmation }),
    });
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    setPending(false);
    if (!response.ok) {
      setError(body.message || copy.passwordRequired);
      return;
    }
    setMessage(body.message || "");
  }

  return (
    <main className="glass-login">
      <section className="glass-panel">
        <img className="glass-logo" alt="Logo" src={STARTKEY_LOGO_SRC} />
        <h1>{heading}</h1>
        <form noValidate onSubmit={onSubmit}>
          {mode === "forgot" ? (
            <label className="glass-field">
              <span>{copy.emailPlaceholder}</span>
              <input className="glass-input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={error ? true : undefined} value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
          ) : (
            <>
              <label className="glass-field">
                <span>{copy.passwordPlaceholder}</span>
                <PasswordInput className="glass-input" autoComplete="new-password" aria-invalid={error ? true : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required />
              </label>
              <label className="glass-field">
                <span>{copy.passwordConfirmPlaceholder}</span>
                <PasswordInput className="glass-input" autoComplete="new-password" aria-invalid={error ? true : undefined} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
              </label>
            </>
          )}
          {error ? <p className="glass-error" role="alert">{error}</p> : null}
          {message ? <p className="glass-notice" role="status">{message}</p> : null}
          <button className="glass-btn" type="submit" disabled={pending || (mode === "reset" && token === "")} aria-busy={pending}>
            {pending ? copy.submitProgress : submitLabel}
          </button>
        </form>
        <p className="glass-muted">
          <Link className="glass-link" href={`/portal?lang=${lang}`}>{copy.heading}</Link>
        </p>
      </section>
    </main>
  );
}
