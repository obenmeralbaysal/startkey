"use client";

import { useRef, useState, type FormEvent } from "react";

import { OfficeError, officeCall, one, rows, text } from "@/components/portal/office/api";
import { CustomFields, ImportantDates } from "@/components/portal/office/screens/customers/ContactExtras";
import { CustomerFormFields } from "@/components/portal/office/screens/customers/CustomerFields";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { CONTACT_TYPES, contactBody, MARITAL_STATUSES, missingContactFields } from "@/lib/customers";
import { FOREIGN_NATIONAL_HELP } from "@/lib/foreign-national";
import { contactOptions, recordId, type ContactOption } from "@/lib/manual-listing";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import type { PersonSeed } from "@/lib/voice-contact";

import styles from "./customers.module.css";

/** Every contact field Reonix keeps. Only the name and the phone are required. Saved when the user presses the button. */
export function ContactCreateForm({ seed, onSaved, onExisting, onCancel }: {
  seed?: PersonSeed;
  onSaved: (row: ContactOption) => void;
  /** Called with the saved contact that already has this phone. Without it a link is shown. */
  onExisting?: (row: ContactOption) => void;
  onCancel?: () => void;
}) {
  const { officeId, notice } = useOffice();
  const form = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [existingId, setExistingId] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const cities = useData("locations/cities");
  const districts = useData(city ? `locations/districts?city_id=${city}` : "");
  const neighborhoods = useData(district ? `locations/neighborhoods?district_id=${district}` : "");

  function fail(message: string, fields: string[]) {
    setError(message);
    setInvalid(fields);
    revealMissingFieldSoon(form.current, fields[0] ? `[name="${fields[0]}"]` : undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The sheet is a portal: without this the listing form underneath would see the event too.
    event.stopPropagation();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setExistingId("");
    const missing = missingContactFields(data);
    if (missing.length > 0) {
      const message = missingFieldsMessage(missing.map((field) => field.label));
      fail(message, missing.map((field) => field.name));
      notice(message);
      return;
    }
    fail("", []);
    if (!event.currentTarget.reportValidity()) return;
    setPending(true);
    const body = contactBody(data);
    const label = `${body.first_name} ${body.last_name} · ${body.phone}`;
    const digits = String(body.phone).replace(/\D/g, "");
    try {
      const id = recordId(await officeCall("contacts", officeId, { method: "POST", body }));
      notice("Kişi kaydedildi.");
      onSaved({ id, label, digits });
    } catch (cause) {
      const failure = cause instanceof OfficeError ? cause : null;
      const existing = failure?.status === 409 ? recordId({ id: failure.data?.contact_id }) : "";
      setExistingId(existing);
      const messages = Object.values(failure?.fields ?? {}).filter(Boolean);
      const message = messages.length > 0 ? messages.join(" ") : cause instanceof Error && cause.message ? cause.message : "Kişi kaydedilemedi.";
      fail(message, existing ? ["phone"] : Object.keys(failure?.fields ?? {}));
      notice(`Hata: ${message}`);
    } finally {
      setPending(false);
    }
  }

  async function pickExisting() {
    if (!onExisting) return;
    try {
      const [row] = contactOptions([one(await officeCall(`contacts/${existingId}`, officeId))]);
      if (row) onExisting(row);
    } catch (cause) {
      notice(`Hata: ${cause instanceof Error ? cause.message : "Kişi açılamadı."}`);
    }
  }

  const basic = (name: string, label: string, value = "", type = "text") => (
    <label className={styles.field}>
      <span>{label}{name === "email" ? "" : " *"}</span>
      <input name={name} type={type} defaultValue={value} autoComplete="off" aria-required={name !== "email"} aria-invalid={invalid.includes(name) || undefined} onChange={() => setInvalid((current) => current.filter((item) => item !== name))} />
    </label>
  );

  return (
    <form ref={form} className={styles.contactForm} data-screen="contact-create" noValidate onSubmit={(event) => { void submit(event); }}>
      {seed && (seed.firstName || seed.lastName || seed.phone) ? <p className="glass-muted">Ad ve telefon taslaktan dolduruldu. Kontrol edip «Kişiyi kaydet»e basın; siz basmadan kişi oluşturulmaz.</p> : null}
      <fieldset className={styles.section}>
        <legend>Temel bilgiler</legend>
        {basic("first_name", "Ad", seed?.firstName)}
        {basic("last_name", "Soyad", seed?.lastName)}
        {basic("phone", "Telefon", seed?.phone, "tel")}
        {basic("email", "E-posta", "", "email")}
        <div className={styles.wide} role="group" aria-label="Kişi tipi">
          <span>Kişi tipi</span>
          <div className={styles.chips}>
            {CONTACT_TYPES.map((item) => (
              <label key={item.value}><input type="checkbox" name="contact_types" value={item.value} />{item.label}</label>
            ))}
          </div>
        </div>
        <label className={styles.field}><span>Geliş tipi (kaynak)</span><input name="source_type" maxLength={64} placeholder="Örn. Tavsiye, web sitesi" /></label>
        <label className={`${styles.field} ${styles.wide}`}><span>Notlar</span><textarea name="notes" rows={3} /></label>
        <div className={styles.wide}>
          <label><input name="is_foreign_national" type="checkbox" value="1" />Yabancı uyruklu</label>
          <p className="glass-muted">{FOREIGN_NATIONAL_HELP}</p>
        </div>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Kişisel bilgiler</legend>
        <label className={styles.field}><span>Şirket</span><input name="company_name" maxLength={200} /></label>
        <label className={styles.field}><span>Doğum tarihi</span><input name="birth_date" type="date" /></label>
        <label className={styles.field}><span>Meslek</span><input name="profession" maxLength={120} /></label>
        <label className={styles.field}>
          <span>Medeni durum</span>
          <select name="marital_status" defaultValue="">
            <option value="">Seçilmedi</option>
            {MARITAL_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className={styles.field}><span>Çocuk sayısı</span><input name="children_count" type="number" min={0} max={30} step={1} /></label>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Konum ve ikamet</legend>
        <label className={styles.field}>
          <span>İl</span>
          <select name="city_id" value={city} onChange={(event) => { setCity(event.target.value); setDistrict(""); }}>
            <option value="">Seçilmedi</option>
            {rows(cities.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          <span>İlçe</span>
          <select name="district_id" value={district} disabled={!city} onChange={(event) => setDistrict(event.target.value)}>
            <option value="">Seçilmedi</option>
            {(city ? rows(districts.data) : []).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          <span>Mahalle</span>
          <select key={district} name="neighborhood_id" defaultValue="" disabled={!district}>
            <option value="">Seçilmedi</option>
            {(district ? rows(neighborhoods.data) : []).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
        </label>
        <label className={styles.field}><span>Site / Plaza adı</span><input name="site_name" maxLength={200} /></label>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Takip ve bütçe</legend>
        <CustomerFormFields />
      </fieldset>
      <ImportantDates />
      <CustomFields />
      <div className={styles.footer}>
        {error ? (
          <p className="glass-notice" data-tone="error" role="alert">
            {error}{" "}
            {existingId && onExisting ? <button className="glass-btn-lite" type="button" onClick={() => { void pickExisting(); }}>Mevcut kişiyi seç</button> : null}
            {existingId && !onExisting ? <a className="glass-link" href={`/portal/office/contacts/${existingId}`}>Mevcut kaydı aç</a> : null}
          </p>
        ) : null}
        <div className="glass-actions">
          {onCancel ? <button className="glass-btn-lite" type="button" onClick={onCancel}>Vazgeç</button> : null}
          <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Kaydediliyor" : "Kişiyi kaydet"}</button>
        </div>
      </div>
    </form>
  );
}
