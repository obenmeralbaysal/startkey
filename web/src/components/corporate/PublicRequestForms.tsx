"use client";

import { useEffect, useRef, useState } from "react";

import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import { CaptchaNotice } from "@/components/forms/CaptchaNotice";
import type { CorporatePayload } from "@/lib/corporate";
import type { Locale } from "@/lib/locales";
import { executeRecaptchaV3Action } from "@/lib/recaptcha-v3";

import { cvTooLarge, publicRequestApiErrors, publicRequestCopy, type PublicRequestCopy } from "./public-request-copy";

type FormDataPayload = Extract<CorporatePayload, { kind: "career" | "appraisal" }>;

const FORM_STYLE = `
  .sk-p5-form { max-width: 100%; min-width: 0; }
  .sk-p5-form input, .sk-p5-form select, .sk-p5-form textarea, .sk-p5-form button { min-height: 44px; max-width: 100%; box-sizing: border-box; }
  .sk-p5-form .sk-p5-grid { display: flex; flex-wrap: wrap; gap: 12px; min-width: 0; }
  .sk-p5-form label { display: flex; flex-direction: column; gap: 4px; width: min(100%, 20rem); min-width: 0; overflow-wrap: anywhere; }
  .sk-p5-form input, .sk-p5-form select, .sk-p5-form textarea { width: 100%; min-width: 0; }
  .sk-p5-form .sk-p5-consent { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; width: 100%; min-width: 0; }
  .sk-p5-form .sk-p5-consent label { flex-direction: row; align-items: center; width: auto; }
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
  const copy = publicRequestCopy(locale);
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!status) return;
    statusRef.current?.scrollIntoView({ block: "center" });
  }, [status]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get("cv");
    const cv = file instanceof File ? file : null;
    const errors: Record<string, string> = {};
    if (!String(body.get("full_name") ?? "").trim()) errors.full_name = copy.fieldRequired;
    if (!String(body.get("email") ?? "").trim()) errors.email = copy.fieldRequired;
    if (!String(body.get("mobile") ?? "").trim()) errors.mobile = copy.fieldRequired;
    if (!cv || cv.size === 0) errors.cv = copy.fieldRequired;
    else if (cvTooLarge(cv.size)) errors.cv = copy.cvHint;
    if (!consent) errors.consent = copy.fieldRequired;
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStatus({ kind: "error", message: copy.invalid });
      return;
    }
    setFieldErrors({});
    let token: string | null = null;
    try {
      token = await executeRecaptchaV3Action("career");
    } catch {
      setStatus({ kind: "error", message: data.captchaError });
      return;
    }
    if (token) body.set("captcha_token", token);
    body.set("locale", locale);
    setSubmitting(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/career/applications", { method: "POST", body, headers: { Accept: "application/json" } });
      if (response.status === 201) {
        setStatus({ kind: "success", message: copy.success });
        form.reset();
        setConsent(false);
        setFieldErrors({});
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      setFieldErrors(publicRequestApiErrors(payload));
      setStatus({ kind: "error", message: response.status === 429 ? copy.throttled : payload.message || copy.failed });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="sk-p5-form" noValidate onSubmit={onSubmit}>
      <style>{FORM_STYLE}</style>
      <div className="sk-p5-grid">
        <Field label={copy.fullName} error={fieldErrors.full_name} required>
          <input name="full_name" required autoComplete="name" aria-invalid={Boolean(fieldErrors.full_name)} />
        </Field>
        <Field label={copy.email} error={fieldErrors.email} required>
          <input name="email" type="email" required autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} />
        </Field>
        <Field label={copy.mobile} error={fieldErrors.mobile} required>
          <input name="mobile" type="tel" required autoComplete="tel" aria-invalid={Boolean(fieldErrors.mobile)} />
        </Field>
        <Field label={copy.applicationType}>
          <select name="application_type" defaultValue="danisman">
            {(Object.entries(copy.roles) as [string, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label={copy.birthDate}>
          <input name="birth_date" type="date" />
        </Field>
        <Field label={copy.gender}>
          <select name="gender" defaultValue="">
            <option value="">{copy.select}</option>
            {(Object.entries(copy.genders) as [string, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label={copy.message}>
          <textarea name="message" />
        </Field>
        <Field label={copy.cv} error={fieldErrors.cv} required hint={copy.cvHint}>
          <input name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf" required aria-invalid={Boolean(fieldErrors.cv)} />
        </Field>
      </div>
      <Consent data={data} copy={copy} consent={consent} setConsent={setConsent} error={fieldErrors.consent} />
      <CaptchaNotice locale={locale} />
      {status ? (
        <p ref={statusRef} role={status.kind === "error" ? "alert" : "status"} className={status.kind === "success" ? "text-success" : "text-danger"}>
          {status.message}
        </p>
      ) : null}
      <button className="sk-btn sk-btn-brand" type="submit" disabled={submitting}>{copy.submit}</button>
    </form>
  );
}

function AppraisalForm({ data, locale }: { data: FormDataPayload; locale: Locale }) {
  const copy = publicRequestCopy(locale);
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!status) return;
    statusRef.current?.scrollIntoView({ block: "center" });
  }, [status]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = {
      full_name: String(fields.get("full_name") ?? "").trim(),
      phone: String(fields.get("phone") ?? "").trim(),
      email: String(fields.get("email") ?? "").trim() || null,
      ada: String(fields.get("ada") ?? "").trim(),
      pafta: String(fields.get("pafta") ?? "").trim(),
      parsel: String(fields.get("parsel") ?? "").trim(),
      address: String(fields.get("address") ?? "").trim(),
      locale,
      captcha_token: null as string | null,
    };
    const errors: Record<string, string> = {};
    if (!payload.full_name) errors.full_name = copy.fieldRequired;
    if (!payload.phone) errors.phone = copy.fieldRequired;
    if (!payload.ada) errors.ada = copy.fieldRequired;
    if (!payload.pafta) errors.pafta = copy.fieldRequired;
    if (!payload.parsel) errors.parsel = copy.fieldRequired;
    if (!payload.address) errors.address = copy.fieldRequired;
    if (!consent) errors.consent = copy.fieldRequired;
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStatus({ kind: "error", message: copy.invalid });
      return;
    }
    setFieldErrors({});
    try {
      payload.captcha_token = await executeRecaptchaV3Action("appraisal");
    } catch {
      setStatus({ kind: "error", message: data.captchaError });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const response = await fetch("/api/v1/appraisal-requests", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 201) {
        setStatus({ kind: "success", message: copy.success });
        form.reset();
        setConsent(false);
        setFieldErrors({});
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      setFieldErrors(publicRequestApiErrors(body));
      setStatus({ kind: "error", message: response.status === 429 ? copy.throttled : body.message || copy.failed });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="sk-p5-form" noValidate onSubmit={onSubmit}>
      <style>{FORM_STYLE}</style>
      <div className="sk-p5-grid">
        <Field label={copy.fullName} error={fieldErrors.full_name} required>
          <input name="full_name" required autoComplete="name" aria-invalid={Boolean(fieldErrors.full_name)} />
        </Field>
        <Field label={copy.phone} error={fieldErrors.phone} required>
          <input name="phone" type="tel" required autoComplete="tel" aria-invalid={Boolean(fieldErrors.phone)} />
        </Field>
        <Field label={copy.email} error={fieldErrors.email}>
          <input name="email" type="email" autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} />
        </Field>
        <Field label={copy.ada} error={fieldErrors.ada} required>
          <input name="ada" required aria-invalid={Boolean(fieldErrors.ada)} />
        </Field>
        <Field label={copy.pafta} error={fieldErrors.pafta} required>
          <input name="pafta" required aria-invalid={Boolean(fieldErrors.pafta)} />
        </Field>
        <Field label={copy.parsel} error={fieldErrors.parsel} required>
          <input name="parsel" required aria-invalid={Boolean(fieldErrors.parsel)} />
        </Field>
        <Field label={copy.address} error={fieldErrors.address} required>
          <textarea name="address" required aria-invalid={Boolean(fieldErrors.address)} />
        </Field>
      </div>
      <Consent data={data} copy={copy} consent={consent} setConsent={setConsent} error={fieldErrors.consent} />
      <CaptchaNotice locale={locale} />
      {status ? (
        <p ref={statusRef} role={status.kind === "error" ? "alert" : "status"} className={status.kind === "success" ? "text-success" : "text-danger"}>
          {status.message}
        </p>
      ) : null}
      <button className="sk-btn sk-btn-brand" type="submit" disabled={submitting}>{copy.submit}</button>
    </form>
  );
}

function Field({
  label,
  error,
  required,
  hint,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label>
      <span>{label}{required ? " *" : ""}</span>
      {children}
      {hint ? <span>{hint}</span> : null}
      {error ? <span role="alert">{error}</span> : null}
    </label>
  );
}

function Consent({
  data,
  copy,
  consent,
  setConsent,
  error,
}: {
  data: FormDataPayload;
  copy: PublicRequestCopy;
  consent: boolean;
  setConsent: (value: boolean) => void;
  error?: string;
}) {
  return (
    <div className="sk-p5-consent">
      <label>
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>{copy.consent} *</span>
      </label>
      <a href={data.kvkkHref} target="_blank" rel="noopener">{copy.kvkkLink}</a>
      {error ? <span role="alert">{error}</span> : null}
    </div>
  );
}
