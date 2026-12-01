"use client";

import { useState } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { IMPORT_DRAFT_KEY, importAttributesFromPayload, withAttributes, type EntryDraft } from "@/lib/portfolio-entry";
import { classifySahibindenImportFailure, parseSahibindenListing, portfolioDraftFromImport, SAHIBINDEN_IMPORT_ERROR_TEXT, type SahibindenImportError } from "@/lib/sahibinden-listing";

export function SahibindenPanel({ onFilled }: { onFilled: (draft: EntryDraft) => void }) {
  const { officeId, notice } = useOffice();
  const [error, setError] = useState<SahibindenImportError | null>(null);
  const [pending, setPending] = useState(false);

  async function readListing(raw: string) {
    const parsed = parseSahibindenListing(raw);
    if (!parsed.ok) {
      setError("invalid");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const payload = await officeCall("portfolios/import/sahibinden", officeId, { method: "POST", body: { url: parsed.url } });
      const draft = withAttributes(portfolioDraftFromImport(payload), importAttributesFromPayload(payload));
      try {
        sessionStorage.setItem(IMPORT_DRAFT_KEY, JSON.stringify(draft));
      } catch {
        /* ignore */
      }
      notice("İlan okundu. Alanları kontrol edip kaydedin.");
      onFilled(draft);
    } catch (caught) {
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof Error ? caught.message : "";
      setError(classifySahibindenImportFailure(status, message));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass-card" data-screen="sahibinden-import" data-loading={pending ? "true" : "false"}>
      <h2>Sahibinden linkiyle</h2>
      <form className="glass-form" aria-busy={pending} onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        readListing(String(form.get("url") ?? "")).catch(() => setError("upstream"));
      }}>
        <input name="url" placeholder="sahibinden.com ilan adresi veya ilan numarası" required aria-invalid={error ? true : undefined} disabled={pending} />
        {error ? <p className="glass-notice" data-tone="error" role="alert" data-error={error}>{SAHIBINDEN_IMPORT_ERROR_TEXT[error]}</p> : null}
        <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Okunuyor" : "Formu doldur"}</button>
      </form>
    </section>
  );
}
