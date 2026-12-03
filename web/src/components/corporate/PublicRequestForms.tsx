"use client";

import { useState } from "react";

import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import { CaptchaNotice } from "@/components/forms/CaptchaNotice";
import { publicFormStatus } from "@/content/public-form-status";
import type { CorporatePayload } from "@/lib/corporate";
import type { Locale } from "@/lib/locales";
import { executeRecaptchaV3Action } from "@/lib/recaptcha-v3";

type FormDataPayload = Extract<CorporatePayload, { kind: "career" | "appraisal" }>;

const ROLES = [
  ["danisman", "Danışman"],
  ["ofis_personeli", "Ofis Personeli"],
  ["yonetici", "Yönetici"],
  ["stajyer", "Stajyer"],
  ["diger", "Diğer"],
] as const;

const GENDERS = [
  ["", ""],
  ["kadin", "Kadın"],
  ["erkek", "Erkek"],
  ["belirtmek_istemiyorum", "Belirtmek istemiyorum"],
] as const;

const FORM_STYLE = `
  .sk-p5-form { max-width: 100%; overflow-x: hidden; }
  .sk-p5-form input, .sk-p5-form select, .sk-p5-form textarea, .sk-p5-form button { min-height: 44px; max-width: 100%; box-sizing: border-box; }
  .sk-p5-form .sk-p5-grid { display: flex; flex-wrap: wrap; gap: 12px; }
  .sk-p5-form label { display: flex; flex-direction: column; gap: 4px; width: min(100%, 20rem); }
  .sk-p5-form input, .sk-p5-form select, .sk-p5-form textarea { width: 100%; }
`;

export function CareerPage({ data, locale }: { data: FormDataPayload; locale: Locale }) {
  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <div className="container ptb-100">
        <h1>{data.heading}</h1>
        <CareerForm data={data} locale={locale} />
      </div>
    </>
  );
}

export function AppraisalPage({ data, locale }: { data: FormDataPayload; locale: Locale }) {
  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <div className="container ptb-100">
        <h1>{data.heading}</h1>
        <AppraisalForm data={data} locale={locale} />
      </div>
    </>
  );
}

function CareerForm({ data, locale }: { data: FormDataPayload; locale: Locale }) {
  const messages = publicFormStatus[locale].franchise;
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captchaError, setCaptchaError] = useState("");
  const [consent, setConsent] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    if (!consent || !String(body.get("full_name") ?? "").trim() || !String(body.get("email") ?? "").trim() || !String(body.get("mobile") ?? "").trim() || !body.get("cv")) {
      setStatus({ kind: "error", message: messages.invalid });
      return;
    }
    let token: string | null = null;
    try {
      token = await executeRecaptchaV3Action("career");
    } catch {
      setCaptchaError(data.captchaError);
      return;
    }
    setCaptchaError("");
    if (token) body.set("captcha_token", token);
    body.set("locale", locale);
    setSubmitting(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/career/applications", { method: "POST", body, headers: { Accept: "application/json" } });
      if (response.status === 201) {
        setStatus({ kind: "success", message: messages.success });
        form.reset();
        setConsent(false);
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      setStatus({ kind: "error", message: response.status === 429 ? messages.throttled : payload.message || messages.failed });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="sk-p5-form" noValidate onSubmit={onSubmit}>
      <style>{FORM_STYLE}</style>
      {status ? <p className={status.kind === "success" ? "text-success" : "text-danger"}>{status.message}</p> : null}
      <div className="sk-p5-grid">
        <label>Ad soyad<input name="full_name" required autoComplete="name" /></label>
        <label>E-posta<input name="email" type="email" required autoComplete="email" /></label>
        <label>Telefon<input name="mobile" type="tel" required autoComplete="tel" /></label>
        <label>
          Başvuru türü
          <select name="application_type" defaultValue="danisman">
            {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Doğum tarihi<input name="birth_date" type="date" /></label>
        <label>
          Cinsiyet
          <select name="gender" defaultValue="">
            {GENDERS.map(([value, label]) => <option key={value || "empty"} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Mesaj<textarea name="message" /></label>
        <label>CV<input name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf" required /></label>
      </div>
      <Consent data={data} consent={consent} setConsent={setConsent} />
      {captchaError ? <p className="text-danger">{captchaError}</p> : null}
      <CaptchaNotice locale={locale} />
      <button className="sk-btn sk-btn-brand" type="submit" disabled={submitting}>{data.submitLabel}</button>
    </form>
  );
}

function AppraisalForm({ data, locale }: { data: FormDataPayload; locale: Locale }) {
  const messages = publicFormStatus[locale].franchise;
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captchaError, setCaptchaError] = useState("");
  const [consent, setConsent] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = {
      full_name: String(fields.get("full_name") ?? "").trim(),
      phone: String(fields.get("phone") ?? "").trim(),
      email: String(fields.get("email") ?? "").trim(),
      ada: String(fields.get("ada") ?? "").trim(),
      pafta: String(fields.get("pafta") ?? "").trim(),
      parsel: String(fields.get("parsel") ?? "").trim(),
      address: String(fields.get("address") ?? "").trim(),
      requested_at: String(fields.get("requested_at") ?? "").trim(),
      locale,
      captcha_token: null as string | null,
    };
    if (!consent || !payload.full_name || !payload.phone || !payload.ada || !payload.pafta || !payload.parsel || !payload.address) {
      setStatus({ kind: "error", message: messages.invalid });
      return;
    }
    try {
      payload.captcha_token = await executeRecaptchaV3Action("appraisal");
    } catch {
      setCaptchaError(data.captchaError);
      return;
    }
    setCaptchaError("");
    setSubmitting(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/appraisal-requests", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 201) {
        setStatus({ kind: "success", message: messages.success });
        form.reset();
        setConsent(false);
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      setStatus({ kind: "error", message: response.status === 429 ? messages.throttled : body.message || messages.failed });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="sk-p5-form" noValidate onSubmit={onSubmit}>
      <style>{FORM_STYLE}</style>
      {status ? <p className={status.kind === "success" ? "text-success" : "text-danger"}>{status.message}</p> : null}
      <div className="sk-p5-grid">
        <label>Ad soyad<input name="full_name" required autoComplete="name" /></label>
        <label>Telefon<input name="phone" type="tel" required autoComplete="tel" /></label>
        <label>E-posta<input name="email" type="email" autoComplete="email" /></label>
        <label>Ada<input name="ada" required /></label>
        <label>Pafta<input name="pafta" required /></label>
        <label>Parsel<input name="parsel" required /></label>
        <label>Adres<textarea name="address" required /></label>
        <label>Talep tarihi<input name="requested_at" type="datetime-local" /></label>
      </div>
      <Consent data={data} consent={consent} setConsent={setConsent} />
      {captchaError ? <p className="text-danger">{captchaError}</p> : null}
      <CaptchaNotice locale={locale} />
      <button className="sk-btn sk-btn-brand" type="submit" disabled={submitting}>{data.submitLabel}</button>
    </form>
  );
}

function Consent({
  data,
  consent,
  setConsent,
}: {
  data: FormDataPayload;
  consent: boolean;
  setConsent: (value: boolean) => void;
}) {
  return (
    <label className="sk-p5-consent">
      <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
      <span>
        <a href={data.kvkkHref}>{data.kvkkLabel}</a>
      </span>
    </label>
  );
}
