"use client";

import { useId, useState } from "react";

import { isRecord, officeCall, one, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { CUSTOM_FIELD_TYPES, customField, type CustomField, type ImportantDate } from "@/lib/customers";

import styles from "./customers.module.css";

/** Birthday, title deed day and the like. Sent with the form as one JSON field. */
export function ImportantDates() {
  const listId = useId();
  const labels = useData("contacts/date-labels");
  const known = isRecord(labels.data) && Array.isArray(labels.data.data) ? labels.data.data.filter((item): item is string => typeof item === "string") : [];
  const [dates, setDates] = useState<ImportantDate[]>([]);
  const change = (index: number, patch: Partial<ImportantDate>) => setDates((current) => current.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  return (
    <fieldset className={styles.section}>
      <legend>Önemli tarihler</legend>
      <input type="hidden" name="important_dates" value={JSON.stringify(dates)} />
      <datalist id={listId}>{known.map((label) => <option key={label} value={label} />)}</datalist>
      {dates.map((row, index) => (
        <div key={index} className={styles.extraRow}>
          <input aria-label="Tarih adı" placeholder="Örn. Doğum Günü" list={listId} maxLength={128} required={row.date !== ""} value={row.label} onChange={(event) => change(index, { label: event.target.value })} />
          <input aria-label="Tarih" type="date" required={row.label.trim() !== ""} value={row.date} onChange={(event) => change(index, { date: event.target.value })} />
          <label><input type="checkbox" checked={row.repeat} onChange={(event) => change(index, { repeat: event.target.checked })} />Her yıl</label>
          <button className="glass-btn-lite" type="button" onClick={() => setDates((current) => current.filter((_, at) => at !== index))}>Sil</button>
        </div>
      ))}
      <button className="glass-btn-lite" type="button" onClick={() => setDates((current) => [...current, { label: "", date: "", repeat: true }])}>+ Tarih ekle</button>
    </fieldset>
  );
}

/** The office's own contact fields. A new one is defined in Reonix, the value is only sent with the contact. */
export function CustomFields() {
  const { officeId, notice } = useOffice();
  const known = useData("contacts/attributes");
  const [fields, setFields] = useState<CustomField[]>([]);
  const [label, setLabel] = useState("");
  const [type, setType] = useState("text");
  const [pending, setPending] = useState(false);
  const available = rows(known.data).flatMap((row) => customField(row) ?? []).filter((item) => !fields.some((field) => field.key === item.key));
  const add = (field: CustomField) => setFields((current) => (current.some((item) => item.key === field.key) ? current : [...current, field]));
  const change = (key: string, value: string) => setFields((current) => current.map((item) => (item.key === key ? { ...item, value } : item)));

  async function create() {
    const name = label.trim();
    if (pending) return;
    if (!name) {
      notice("Eksik alanlar: Yeni alan adı.");
      return;
    }
    setPending(true);
    try {
      const field = customField(one(await officeCall("contacts/attributes", officeId, { method: "POST", body: { field_label: name, field_type: type } })));
      if (!field) throw new Error("Alan eklenemedi.");
      add(field);
      setLabel("");
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Alan eklenemedi."}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <fieldset className={styles.section}>
      <legend>Özel alanlar</legend>
      <input type="hidden" name="custom_fields" value={JSON.stringify(fields)} />
      {fields.map((field) => (
        <div key={field.key} className={styles.extraRow}>
          <label className={styles.field}>
            <span>{field.label}</span>
            {field.type === "boolean" || field.options.length > 0 ? (
              <select value={field.value} onChange={(event) => change(field.key, event.target.value)}>
                <option value="">Seçilmedi</option>
                {field.type === "boolean"
                  ? <><option value="true">Evet</option><option value="false">Hayır</option></>
                  : field.options.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            ) : <input type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"} step={field.type === "number" ? "any" : undefined} value={field.value} onChange={(event) => change(field.key, event.target.value)} />}
          </label>
          <button className="glass-btn-lite" type="button" onClick={() => setFields((current) => current.filter((item) => item.key !== field.key))}>Sil</button>
        </div>
      ))}
      {available.length > 0 ? (
        <label className={`${styles.field} ${styles.wide}`}>
          <span>Ofisin alanlarından ekle</span>
          <select value="" onChange={(event) => { const found = available.find((item) => item.key === event.target.value); if (found) add(found); }}>
            <option value="">Seçin</option>
            {available.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
      ) : null}
      <div className={styles.extraRow}>
        <input aria-label="Yeni alan adı" placeholder="Yeni alan adı" maxLength={128} value={label} onChange={(event) => setLabel(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void create(); } }} />
        <select aria-label="Yeni alan türü" value={type} onChange={(event) => setType(event.target.value)}>
          {CUSTOM_FIELD_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => { void create(); }}>+ Alan ekle</button>
      </div>
    </fieldset>
  );
}
