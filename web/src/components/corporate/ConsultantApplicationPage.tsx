"use client";

import { useEffect, useRef, useState } from "react";

import { ApplicationConsent, consentRequiredMessage } from "@/components/corporate/ApplicationConsent";
import { ApplicationError, ApplicationReceived } from "@/components/corporate/ApplicationReceived";
import {
  type ConsultantField,
  applicationErrorMessage,
  clearConsultantError,
  consultantFieldErrors,
  consultantRequestBody,
  emptyConsultantValues,
  NATIONWIDE_OFFICE,
  patchConsultantValue,
} from "@/components/corporate/consultant-form";
import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import { CaptchaNotice } from "@/components/forms/CaptchaNotice";
import { bindIntlPhones, destroyIntlPhone, readPhoneNumber } from "@/components/forms/bindIntlPhones";
import { publicFormStatus } from "@/content/public-form-status";
import type { CorporatePayload } from "@/lib/corporate";
import { executeRecaptchaV3Action } from "@/lib/recaptcha-v3";
import { createSubmitLock } from "@/lib/application-phone";
import type { Locale } from "@/lib/locales";

type ConsultantData = Extract<CorporatePayload, { kind: "consultant-application" }>;

const chooseLabel: Record<Locale, string> = {
  tr: "Seçiniz",
  en: "Select",
  de: "Wählen",
};

export function ConsultantApplicationPage({ data, locale }: { data: ConsultantData; locale: Locale }) {
  useEffect(() => {
    const widgetItems = document.querySelectorAll(".row .widget-item");
    widgetItems.forEach((item, index) => {
      const itemIndex = index + 1;
      item.classList.remove("order-1", "order-2", "order-md-1", "order-md-2", "order-lg-1", "order-lg-2");
      if (itemIndex % 4 === 1) {
        item.classList.add("order-lg-2", "order-md-2", "order-1");
      } else if (itemIndex % 4 === 2) {
        item.classList.add("order-lg-1", "order-md-1", "order-2");
      } else if (itemIndex % 4 === 3) {
        item.classList.add("order-lg-1", "order-md-1", "order-1");
      } else if (itemIndex % 4 === 0) {
        item.classList.add("order-lg-2", "order-md-2", "order-2");
      }
    });

    const scrollToForm = () => {
      const form = document.getElementById("form");
      if (!form) return;
      window.scrollTo({ top: form.getBoundingClientRect().top + window.scrollY - 230, behavior: "smooth" });
    };
    const triggers = document.querySelectorAll<HTMLElement>("[data-scroll-to-form]");
    triggers.forEach((trigger) => trigger.addEventListener("click", scrollToForm));
    return () => triggers.forEach((trigger) => trigger.removeEventListener("click", scrollToForm));
  }, [data.bodyHtml]);

  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <div className="container">
        <div className="sk-apply-title relative [&_h2]:font-heading [&_h2]:text-[calc(40px*var(--sk-scale,1))] [&_h2]:font-bold [&_h2]:m-0 [&_p]:mt-[calc(12px*var(--sk-scale,1))] [&_span]:mb-[calc(10px*var(--sk-scale,1))] [&_span]:inline-block [&_span]:font-semibold [&_span]:text-brand [&_span]:tracking-[calc(8px*var(--sk-scale,1))] text-center [margin-bottom:calc(40px_*_var(--sk-scale,_1))] max-md:[margin-bottom:calc(25px_*_var(--sk-scale,_1))] [margin-top:calc(40px_*_var(--sk-scale,_1))]">
          <h2>{data.formHeading}</h2>
        </div>
        <div className="flex flex-wrap">
          <div className="w-full">
            <ConsultantForm data={data} locale={locale} />
          </div>
        </div>
      </div>
      {data.bodyHtml ? <div className="cms" dangerouslySetInnerHTML={{ __html: data.bodyHtml }} /> : null}
    </>
  );
}

function ConsultantForm({ data, locale }: { data: ConsultantData; locale: Locale }) {
  const messages = publicFormStatus[locale].consultant;
  const choose = chooseLabel[locale];
  const phoneRef = useRef<HTMLInputElement>(null);
  const [cities, setCities] = useState<{ id: string; text: string }[]>([]);
  const [counties, setCounties] = useState<{ id: string; text: string }[]>([]);
  const [offices, setOffices] = useState<{ id: number; name: string }[]>([]);
  const [values, setValues] = useState(emptyConsultantValues);
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [captchaError, setCaptchaError] = useState("");
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const lock = useRef(createSubmitLock());

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    fetch(`/api/v1/lookups/cities?locale=${locale}`)
      .then((response) => response.json())
      .then((body) => setCities(body.items ?? []))
      .catch(() => setCities([]));
    fetch("/api/v1/consultant-applications/offices")
      .then((response) => response.json())
      .then((body) => setOffices(body.data ?? []))
      .catch(() => setOffices([]));
  }, [locale]);

  useEffect(() => {
    if (!values.OfficeCityId) {
      setCounties([]);
      return;
    }
    fetch(`/api/v1/lookups/counties?locale=${locale}&cityId=${encodeURIComponent(values.OfficeCityId)}`)
      .then((response) => response.json())
      .then((body) => setCounties((body.items ?? []).filter((item: { id: string }) => item.id !== "")))
      .catch(() => setCounties([]));
  }, [values.OfficeCityId, locale]);

  function setField(field: ConsultantField, value: string) {
    setValues((current) => patchConsultantValue(current, field, value));
    setFieldErrors((current) => {
      const next = clearConsultantError(current, field);
      return field === "OfficeCityId" ? clearConsultantError(next, "OfficeCountyId") : next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lock.current.acquire()) return;
    const phone = readPhoneNumber(phoneRef.current) || values.Phone;
    const nextValues = { ...values, Phone: phone };
    const nextErrors = consultantFieldErrors(nextValues, data.required);
    if (!consent) {
      nextErrors.Consent = consentRequiredMessage(locale);
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setStatus(messages.invalid);
      lock.current.release();
      return;
    }
    let captchaToken: string | null = null;
    try {
      captchaToken = await executeRecaptchaV3Action("consultant");
    } catch {
      setCaptchaError(data.captchaError);
      lock.current.release();
      return;
    }
    setCaptchaError("");
    setSubmitting(true);
    setStatus(null);
    setFieldErrors({});
    try {
      const response = await fetch("/api/v1/consultant-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(consultantRequestBody(nextValues, locale, captchaToken)),
      });
      if (response.status === 201) {
        setAccepted(true);
        return;
      }
      const body = await response.json().catch(() => ({}));
      const error = applicationErrorMessage(response.status, body, messages);
      setStatus(error.message);
      setFieldErrors({
        ...(error.email ? { Email: error.email } : {}),
        ...(error.office ? { OfficeId: error.office } : {}),
      });
    } catch {
      setStatus(messages.failed);
    } finally {
      setSubmitting(false);
      lock.current.release();
    }
  }

  if (accepted) {
    return <ApplicationReceived message={messages.success} />;
  }

  return (
    <form className="block sk-filter-form" id="form" data-consultant-form="" noValidate aria-busy={submitting} onSubmit={handleSubmit}>
      {status ? <ApplicationError message={status} /> : null}
      <div className="flex flex-wrap mx-[calc(-12px*var(--sk-scale,1))] [&>div]:box-border [&>div]:px-[calc(12px*var(--sk-scale,1))]">
        <Field id="FirstName" name="FirstName" placeholder={data.placeholders.FirstName} error={fieldErrors.FirstName} required={data.required.FirstName} value={values.FirstName} onChange={(value) => setField("FirstName", value)} />
        <Field id="LastName" name="LastName" placeholder={data.placeholders.LastName} error={fieldErrors.LastName} required={data.required.LastName} value={values.LastName} onChange={(value) => setField("LastName", value)} />
        <Field id="Email" name="Email" type="email" placeholder={data.placeholders.Email} error={fieldErrors.Email} required={data.required.Email} value={values.Email} onChange={(value) => setField("Email", value)} />
        <PhoneField
          error={fieldErrors.Phone}
          inputRef={phoneRef}
          placeholder={data.placeholders.Phone}
        />
        <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
          <select id="OfficeCityId" name="OfficeCityId" className="sk-field" value={values.OfficeCityId} onChange={(event) => setField("OfficeCityId", event.target.value)}>
            <option value="">{choose}</option>
            {cities.filter((city) => city.id !== "").map((city) => (
              <option key={city.id} value={city.id}>{city.text}</option>
            ))}
          </select>
          <span className="text-brand">{fieldErrors.OfficeCityId}</span>
        </div>
        <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
          <select id="OfficeCountyId" name="OfficeCountyId" className="sk-field" value={values.OfficeCountyId} onChange={(event) => setField("OfficeCountyId", event.target.value)}>
            <option value="">{choose}</option>
            {counties.map((county) => (
              <option key={county.id} value={county.id}>{county.text}</option>
            ))}
          </select>
          <span className="text-brand">{fieldErrors.OfficeCountyId}</span>
        </div>
        <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
          <select id="OfficeId" name="OfficeId" className="sk-field" value={values.OfficeId} onChange={(event) => setField("OfficeId", event.target.value)}>
            <option value="">{data.officeOptional}</option>
            <option value={NATIONWIDE_OFFICE}>{data.nationwide}</option>
            {offices.map((office) => (
              <option key={office.id} value={office.id}>{office.name}</option>
            ))}
          </select>
          <span className="text-brand">{fieldErrors.OfficeId}</span>
        </div>
        <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
          <select id="AppealTypeId" name="AppealTypeId" className="sk-field" value={values.AppealTypeId} onChange={(event) => setField("AppealTypeId", event.target.value)}>
            <option value="">{choose}</option>
            {data.positions.map((position) => (
              <option key={position.value} value={position.value}>{position.label}</option>
            ))}
          </select>
          <span className="text-brand">{fieldErrors.AppealTypeId}</span>
        </div>
        <div className="mb-[calc(20px*var(--sk-scale,1))] w-full">
          <textarea id="Notes" name="Notes" rows={3} placeholder={data.placeholders.Notes} value={values.Notes} onChange={(event) => setField("Notes", event.target.value)} />
        </div>
      </div>
        <ApplicationConsent
        locale={locale}
        checked={consent}
        onChange={(value) => {
          setConsent(value);
          if (value) setFieldErrors((current) => { const next = { ...current }; delete next.Consent; return next; });
        }}
        error={fieldErrors.Consent}
      />
      {captchaError ? (
        <span id="captchaError" className="text text-brand">
          {captchaError}
        </span>
      ) : null}
      <CaptchaNotice locale={locale} />
      <button className="relative z-[1] inline-block overflow-hidden whitespace-nowrap border border-transparent bg-brand uppercase text-center text-white rounded-[calc(5px*var(--sk-scale,1))] px-[calc(35px*var(--sk-scale,1))] py-[calc(14px*var(--sk-scale,1))] leading-[calc(26px*var(--sk-scale,1))] font-normal transition-all duration-[700ms] before:absolute before:top-0 before:left-0 before:z-[-1] before:h-0 before:w-1/2 before:bg-navy before:invisible before:opacity-0 before:transition-all before:duration-[400ms] after:absolute after:right-0 after:bottom-0 after:z-[-1] after:h-0 after:w-1/2 after:bg-navy after:invisible after:opacity-0 after:transition-all after:duration-[400ms] hover:text-white hover:before:visible hover:before:h-full hover:before:w-full hover:before:opacity-100 hover:after:visible hover:after:h-full hover:after:w-full hover:after:opacity-100" type="submit" disabled={!ready || submitting} aria-busy={submitting}>{submitting ? "Gönderiliyor…" : data.submitLabel}</button>
    </form>
  );
}

function PhoneField({
  error,
  placeholder,
  inputRef,
}: {
  error?: string;
  placeholder?: string;
  inputRef: React.MutableRefObject<HTMLInputElement | null>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const input = document.createElement("input");
    input.type = "tel";
    input.id = "Phone";
    input.name = "Phone";
    input.placeholder = placeholder ?? "";
    input.dataset.skOwnedPhone = "1";
    host.appendChild(input);
    inputRef.current = input;
    bindIntlPhones(host);
    return () => {
      destroyIntlPhone(input);
      inputRef.current = null;
      host.replaceChildren();
    };
  }, [inputRef, placeholder]);

  return (
    <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
      <div ref={hostRef} />
      <span className="text-brand">{error}</span>
    </div>
  );
}

function Field({
  id,
  name,
  placeholder,
  error,
  required,
  value,
  onChange,
  type = "text",
}: {
  id: string;
  name: string;
  placeholder?: string;
  error?: string;
  required?: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="mb-[calc(20px*var(--sk-scale,1))] w-full md:w-1/3">
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        data-val-required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="text-brand">{error}</span>
    </div>
  );
}
