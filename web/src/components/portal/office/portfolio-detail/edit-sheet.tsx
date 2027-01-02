"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { officeCall, rows, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";
import { contactOptions } from "@/lib/manual-listing";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import { detailPin, editBody, editIssues, editValues, isRow, personName, str, yes, type EditField, type EditValues } from "@/lib/portfolio-detail";

import { DetailMap } from "./map";
import editPageStyles from "@/components/portal/office/portfolio-actions/actions.module.css";
import styles from "./portfolio-detail.module.css";
import { useRemote, type Remote } from "./shared";

const CURRENCIES = ["TRY", "USD", "EUR", "GBP"];

export function EditSheet({ id, portfolio, onClose, onSaved, page = false }: { id: string; portfolio: OfficeRecord; onClose: () => void; onSaved: () => void; page?: boolean }) {
  const { officeId, notice } = useOffice();
  const [before] = useState(() => editValues(portfolio));
  const [values, setValues] = useState(before);
  const [invalid, setInvalid] = useState<EditField[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const contact = isRow(portfolio.contact) ? portfolio.contact : null;
  const masked = contact !== null && yes(contact.is_masked);
  const contacts = useRemote(masked ? "" : "contacts?limit=100");
  const cities = useRemote("locations/cities");
  const districts = useRemote(values.cityId ? `locations/districts?city_id=${values.cityId}` : "");
  const neighborhoods = useRemote(values.districtId ? `locations/neighborhoods?district_id=${values.districtId}` : "");
  const complexes = useRemote(values.neighborhoodId ? `complexes?neighborhood_id=${values.neighborhoodId}` : "");
  const people = contactOptions(contacts.data).map((item) => ({ id: String(item.id), name: item.label }));
  const pin = detailPin({ latitude: values.latitude, longitude: values.longitude });
  const currencies = CURRENCIES.includes(before.currency) ? CURRENCIES : [before.currency, ...CURRENCIES];

  function patch(next: Partial<EditValues>) {
    setValues((current) => ({ ...current, ...next }));
    setInvalid((current) => current.filter((field) => !(field in next)));
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const issues = editIssues(values, before);
    if (issues.length > 0) {
      setInvalid(issues.map((item) => item.field));
      setError(missingFieldsMessage(issues.map((item) => item.label)));
      revealMissingFieldSoon(form.current, `[name="${issues[0].field}"]`);
      return;
    }
    const body = editBody(values, before);
    if (Object.keys(body).length === 0) {
      notice("Değişiklik yok.");
      onClose();
      return;
    }
    setPending(true);
    try {
      await officeCall(`portfolios/${id}`, officeId, { method: "PUT", body });
      notice("Portföy bilgileri kaydedildi.");
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Kaydedilemedi.");
      setPending(false);
    }
  }

  const bad = (field: EditField) => (invalid.includes(field) ? true : undefined);
  return (
    <EditFrame page={page} onClose={onClose}>
      <form ref={form} className={styles.editForm} noValidate onSubmit={(event) => { void save(event); }}>
        <Field label="Başlık *" wide><input name="title" maxLength={300} value={values.title} aria-invalid={bad("title")} onChange={(event) => patch({ title: event.target.value })} /></Field>
        <Field label="Fiyat *"><input name="price" inputMode="decimal" value={values.price} aria-invalid={bad("price")} onChange={(event) => patch({ price: event.target.value })} /></Field>
        <Field label="Para birimi">
          <select name="currency" value={values.currency} onChange={(event) => patch({ currency: event.target.value })}>
            {currencies.map((code) => <option key={code} value={code}>{code === "TRY" ? "TL" : code}</option>)}
          </select>
        </Field>
        <Field label="Açıklama" wide><textarea name="description" rows={6} value={values.description} onChange={(event) => patch({ description: event.target.value })} /></Field>
        {masked ? <p className={`glass-muted ${styles.wide}`}>Mülk sahibi bilgisi gizli olduğu için buradan değiştirilemez.</p> : (
          <Field label="Mülk sahibi" wide>
            <Pick name="contactId" value={values.contactId} currentLabel={personName(contact)} options={people} remote={contacts} invalid={bad("contactId")} onChange={(contactId) => patch({ contactId })} />
          </Field>
        )}
        <Field label="İl">
          <Pick name="cityId" value={values.cityId} currentLabel={str(portfolio.province)} options={named(cities.data)} remote={cities} invalid={bad("cityId")} onChange={(cityId) => patch({ cityId, districtId: "", neighborhoodId: "", complexId: "" })} />
        </Field>
        <Field label="İlçe">
          <Pick name="districtId" value={values.districtId} currentLabel={str(portfolio.district)} options={named(districts.data)} remote={districts} invalid={bad("districtId")} onChange={(districtId) => patch({ districtId, neighborhoodId: "", complexId: "" })} />
        </Field>
        <Field label="Mahalle">
          <Pick name="neighborhoodId" value={values.neighborhoodId} currentLabel={str(portfolio.neighborhood)} options={named(neighborhoods.data)} remote={neighborhoods} invalid={bad("neighborhoodId")} onChange={(neighborhoodId) => patch({ neighborhoodId, complexId: "" })} />
        </Field>
        <Field label="Site / plaza">
          <Pick name="complexId" value={values.complexId} currentLabel={str(portfolio.complex_name)} options={named(complexes.data)} remote={complexes} onChange={(complexId) => patch({ complexId })} />
        </Field>
        <Field label="Açık adres" wide><textarea name="address" rows={2} maxLength={500} value={values.address} onChange={(event) => patch({ address: event.target.value })} /></Field>
        <div className={styles.wide}>
          <p className="glass-muted">Haritaya dokunarak ilanın yerini işaretleyin. Pini sürükleyebilirsiniz.</p>
          <DetailMap pin={pin} onPick={(next) => patch({ latitude: String(next.latitude), longitude: String(next.longitude) })} />
          {pin ? <button className="glass-btn-lite" type="button" onClick={() => patch({ latitude: "", longitude: "" })}>Harita konumunu kaldır</button> : null}
        </div>
        <div className={styles.sheetActions}>
          {error ? <p className="glass-notice" data-tone="error" role="alert">{error}</p> : null}
          <button className="glass-btn-lite" type="button" disabled={pending} onClick={onClose}>Vazgeç</button>
          <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Kaydediliyor" : "Kaydet"}</button>
        </div>
      </form>
    </EditFrame>
  );
}

function EditFrame({ page, onClose, children }: { page: boolean; onClose: () => void; children: ReactNode }) {
  if (page) return <div className={editPageStyles.editPage}>{children}</div>;
  return <Sheet open title="Portföyü düzenle" onClose={onClose} className={styles.sheet}>{children}</Sheet>;
}

type Option = { id: string; name: string };

function named(payload: unknown): Option[] {
  return rows(payload).flatMap((row) => {
    const id = str(row.id);
    const name = str(row.name);
    return id && name ? [{ id, name }] : [];
  });
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={wide ? styles.wide : undefined}><span>{label}</span>{children}</label>;
}

/** Seçili kayıt listede yoksa (ör. ilk 100 kişinin dışındaysa) adıyla korunur. */
function Pick({ name, value, currentLabel, options, remote, invalid, onChange }: { name: string; value: string; currentLabel: string; options: Option[]; remote: Remote; invalid?: boolean; onChange: (value: string) => void }) {
  const listed = options.some((item) => item.id === value);
  return (
    <>
      <select name={name} value={value} aria-invalid={invalid} disabled={remote.loading && value === ""} onChange={(event) => onChange(event.target.value)}>
        <option value="">{remote.loading ? "Yükleniyor…" : "Seçin"}</option>
        {value && !listed ? <option value={value}>{currentLabel || "Seçili kayıt"}</option> : null}
        {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {remote.error ? <small role="alert">{remote.error}</small> : null}
    </>
  );
}
