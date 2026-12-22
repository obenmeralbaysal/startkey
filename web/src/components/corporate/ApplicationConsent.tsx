"use client";

import type { Locale } from "@/lib/locales";

const COPY: Record<Locale, { consent: string; link: string; required: string }> = {
  tr: { consent: "KVKK aydınlatma metnini okudum ve kabul ediyorum.", link: "KVKK", required: "Devam etmek için KVKK aydınlatma metnini onaylayın." },
  en: { consent: "I have read and accept the KVKK privacy notice.", link: "KVKK", required: "Please accept the KVKK privacy notice to continue." },
  de: { consent: "Ich habe den KVKK-Datenschutzhinweis gelesen und akzeptiere ihn.", link: "KVKK", required: "Bitte akzeptieren Sie den KVKK-Datenschutzhinweis, um fortzufahren." },
};

export function consentRequiredMessage(locale: Locale): string {
  return COPY[locale].required;
}

export function ApplicationConsent({
  locale,
  checked,
  onChange,
  error,
}: {
  locale: Locale;
  checked: boolean;
  onChange: (value: boolean) => void;
  error?: string;
}) {
  const copy = COPY[locale];
  return (
    <div className="sk-p5-consent mb-[calc(15px*var(--sk-scale,1))] flex w-full flex-wrap items-center gap-2" data-application-consent="">
      <label className="flex flex-row items-center gap-2">
        <input
          type="checkbox"
          name="KvkkConsent"
          checked={checked}
          aria-invalid={error ? true : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{copy.consent} *</span>
      </label>
      <a href={"/" + locale + "/sayfa/kvkk"} target="_blank" rel="noopener">{copy.link}</a>
      {error ? <span className="text-brand" role="alert">{error}</span> : null}
    </div>
  );
}
