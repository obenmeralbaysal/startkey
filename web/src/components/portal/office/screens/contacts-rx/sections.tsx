"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

import { officeCall, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { FOREIGN_NATIONAL_HELP } from "@/lib/foreign-national";
import { maskTurkishDate } from "@/lib/portfolio-actions";
import {
  CONTACT_TYPE_CHOICES,
  isoToTurkishDate,
  str,
  turkishDateToIso,
  type ContactFormValues,
  type CustomDraft,
  type ImportantDate,
  type Row,
} from "@/lib/contacts-screen";
import { withLang } from "@/lib/portal-ux";

import styles from "./contacts.module.css";

export const DATE_PILL_ICONS: Record<string, string> = {
  "Doğum Günü": "🎂",
  "Tanışma Günü": "🤝",
  "Evlilik Yıldönümü": "💍",
  "Tapu Devir Günü": "📜",
};

export type PhoneConflict = { id: number; message: string };

export type FormApi = {
  values: ContactFormValues;
  patch: (next: Partial<ContactFormValues>) => void;
  dates: ImportantDate[];
  setDates: Dispatch<SetStateAction<ImportantDate[]>>;
  custom: CustomDraft[];
  setCustom: Dispatch<SetStateAction<CustomDraft[]>>;
  phoneConflict: PhoneConflict | null;
  invalid: string[];
};

export function DateText({ value, onChange, label, invalid, id }: { value: string; onChange: (iso: string, text: string) => void; label: string; invalid?: boolean; id?: string }) {
  const [text, setText] = useState(isoToTurkishDate(value));
  useEffect(() => { setText(isoToTurkishDate(value)); }, [value]);
  return (
    <input data-ui=""
      id={id}
      className={styles.input}
      inputMode="numeric"
      placeholder="GG.AA.YYYY"
      aria-label={label}
      aria-invalid={invalid || (text !== "" && !turkishDateToIso(text)) ? true : undefined}
      value={text}
      onChange={(e) => {
        const next = maskTurkishDate(e.target.value);
        setText(next);
        onChange(next === "" ? "" : turkishDateToIso(next), next);
      }}
    />
  );
}

function usePlaces(path: string) {
  const { officeId } = useOffice();
  const [list, setList] = useState<Row[]>([]);
  useEffect(() => {
    if (!path) { setList([]); return; }
    let cancelled = false;
    officeCall(path, officeId).then((p) => { if (!cancelled) setList(rows(p)); }).catch(() => { if (!cancelled) setList([]); });
    return () => { cancelled = true; };
  }, [path, officeId]);
  return list;
}

export function BasicsSection({ api, locale }: { api: FormApi; locale: string }) {
  const { values: v, patch, invalid } = api;
  return (
    <section className={styles.panel}>
      <h2>Temel Bilgiler</h2>
      <div className={styles.pair}>
        <label className={styles.field} htmlFor="contact-first-name">
          <span>Ad <span className={styles.req}>*</span></span>
          <input data-ui="" id="contact-first-name" data-missing="Ad" value={v.first_name} aria-invalid={invalid.includes("Ad") || undefined} onChange={(e) => patch({ first_name: e.target.value })} />
        </label>
        <label className={styles.field} htmlFor="contact-last-name">
          <span>Soyad <span className={styles.req}>*</span></span>
          <input data-ui="" id="contact-last-name" data-missing="Soyad" value={v.last_name} aria-invalid={invalid.includes("Soyad") || undefined} onChange={(e) => patch({ last_name: e.target.value })} />
        </label>
      </div>
      <div className={styles.pair}>
        <div className={styles.field}>
          <label htmlFor="contact-phone">Telefon <span className={styles.req}>*</span></label>
          <input data-ui="" id="contact-phone" data-missing="Telefon" type="tel" value={v.phone} aria-invalid={invalid.includes("Telefon") || undefined} onChange={(e) => patch({ phone: e.target.value })} />
          {api.phoneConflict ? (
            <p className={styles.error} role="alert">
              {api.phoneConflict.message}{" "}
              <a href={withLang("/portal/office/contacts/" + api.phoneConflict.id, locale)} style={{ textDecoration: "underline", fontWeight: 600 }}>Mevcut kaydı aç</a>
            </p>
          ) : null}
        </div>
        <label className={styles.field} htmlFor="contact-email">
          <span>E-posta (Opsiyonel)</span>
          <input data-ui="" id="contact-email" type="email" value={v.email} onChange={(e) => patch({ email: e.target.value })} />
        </label>
      </div>
      <div className={styles.field}>
        <span>Kişi Tipi</span>
        <div className={styles.chips}>
          {CONTACT_TYPE_CHOICES.map((t) => {
            const active = v.contact_types.includes(t.id);
            return (
              <button key={t.id} type="button" className={styles.chip} aria-pressed={active} onClick={() => patch({ contact_types: active ? v.contact_types.filter((x) => x !== t.id) : [...v.contact_types, t.id] })}>
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
      <label className={styles.field}>Notlar<textarea data-ui="" value={v.notes} onChange={(e) => patch({ notes: e.target.value })} /></label>
      <div>
        <label className={styles.check}>
          <input data-ui="" type="checkbox" checked={v.is_foreign_national} onChange={(e) => patch({ is_foreign_national: e.target.checked })} />
          <span>Yabancı uyruklu</span>
        </label>
        <p className={styles.hint}>{FOREIGN_NATIONAL_HELP}</p>
      </div>
    </section>
  );
}

export function DemographicsSection({ api }: { api: FormApi }) {
  const { values: v, patch } = api;
  return (
    <section className={styles.panel}>
      <h2>Demografi</h2>
      <div className={styles.pair}>
        <label className={styles.field}>Şirket<input data-ui="" value={v.company_name} onChange={(e) => patch({ company_name: e.target.value })} /></label>
        <div className={styles.field}><span>Doğum Tarihi</span><DateText label="Doğum Tarihi" value={v.birth_date} onChange={(iso) => patch({ birth_date: iso })} /></div>
        <label className={styles.field}>Meslek<input data-ui="" value={v.profession} onChange={(e) => patch({ profession: e.target.value })} /></label>
        <label className={styles.field}>Medeni Durum
          <select data-ui="" value={v.marital_status} onChange={(e) => patch({ marital_status: e.target.value })}>
            <option value="">—</option>
            <option value="single">Bekar</option>
            <option value="married">Evli</option>
            <option value="other">Diğer</option>
          </select>
        </label>
        <label className={styles.field}>Çocuk Sayısı<input data-ui="" type="number" min={0} max={30} value={v.children_count} onChange={(e) => patch({ children_count: e.target.value })} /></label>
      </div>
    </section>
  );
}

export function LocationSection({ api }: { api: FormApi }) {
  const { values: v, patch } = api;
  const cities = usePlaces("locations/cities");
  const districts = usePlaces(v.city_id ? "locations/districts?city_id=" + v.city_id : "");
  const neighborhoods = usePlaces(v.district_id ? "locations/neighborhoods?district_id=" + v.district_id : "");
  const options = (list: Row[]) => list.map((row) => <option key={String(row.id)} value={String(row.id)}>{str(row.name) || String(row.id)}</option>);
  return (
    <section className={styles.panel}>
      <h2>Konum & İkamet</h2>
      <div className={styles.pair}>
        <label className={styles.field}>İl
          <select data-ui="" value={v.city_id} onChange={(e) => patch({ city_id: e.target.value, district_id: "", neighborhood_id: "" })}>
            <option value="">Seçin</option>{options(cities)}
          </select>
        </label>
        <label className={styles.field}>İlçe
          <select data-ui="" value={v.district_id} disabled={!v.city_id} onChange={(e) => patch({ district_id: e.target.value, neighborhood_id: "" })}>
            <option value="">Seçin</option>{options(districts)}
          </select>
        </label>
        <label className={styles.field}>Mahalle
          <select data-ui="" value={v.neighborhood_id} disabled={!v.district_id} onChange={(e) => patch({ neighborhood_id: e.target.value })}>
            <option value="">Seçin</option>{options(neighborhoods)}
          </select>
        </label>
      </div>
      <label className={styles.field}>Site / Plaza Adı<input data-ui="" value={v.site_name} onChange={(e) => patch({ site_name: e.target.value })} /></label>
    </section>
  );
}

export function DatesCustomSection({ api }: { api: FormApi }) {
  const { officeId, notice } = useOffice();
  const [labels, setLabels] = useState<string[]>(["Doğum Günü", "Tanışma Günü", "Evlilik Yıldönümü"]);
  const [draft, setDraft] = useState({ label: "", iso: "", text: "", repeat: true });
  const [draftKey, setDraftKey] = useState(0);
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState("text");
  const [suggestions, setSuggestions] = useState<Row[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    officeCall("contacts/date-labels", officeId).then((p) => {
      const data = (p as Row).data;
      const list = Array.isArray(data) ? data.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
      if (list.length) setLabels(list);
    }).catch(() => {});
  }, [officeId]);

  useEffect(() => {
    if (newLabel.trim().length < 2) { setSuggestions([]); return; }
    const timer = window.setTimeout(() => {
      setSuggestLoading(true);
      officeCall("contacts/attributes/suggestions?q=" + encodeURIComponent(newLabel.trim()), officeId)
        .then((p) => setSuggestions(rows(p)))
        .catch(() => setSuggestions([]))
        .finally(() => setSuggestLoading(false));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [newLabel, officeId]);

  function addDate() {
    const label = draft.label.trim();
    const missing = [label ? "" : "Tarih etiketi", draft.iso ? "" : "Tarih"].filter(Boolean);
    if (missing.length) { notice("Eksik alanlar: " + missing.join(", ") + "."); return; }
    api.setDates((current) => [...current, { label, date: draft.iso, repeat: draft.repeat }]);
    setDraft((d) => ({ ...d, label: "", iso: "", text: "" }));
    setDraftKey((k) => k + 1);
  }

  function attach(row: Row) {
    const key = str(row.field_key);
    if (api.custom.some((d) => d.key === key)) { notice("Bu alan zaten eklendi."); return; }
    api.setCustom((current) => [...current, { key, label: str(row.field_label) || key, field_type: str(row.field_type) || "text", value: "", definition_id: Number(row.id) || undefined }]);
    setNewLabel("");
    setSuggestions([]);
  }

  async function acceptSuggestion(s: Row) {
    try {
      const p = await officeCall("contacts/attributes", officeId, { method: "POST", body: { definition_id: s.id, attach_existing: true, field_key: s.field_key, field_label: s.field_label, field_type: s.field_type } });
      const data = (p as Row).data;
      attach(data && typeof data === "object" && !Array.isArray(data) ? data as Row : s);
      notice("Ortak alan seçildi");
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Alan seçilemedi"));
    }
  }

  async function createField() {
    const label = newLabel.trim();
    if (!label) { notice("Eksik alanlar: Alan adı."); return; }
    setBusy(true);
    try {
      const p = await officeCall("contacts/attributes", officeId, { method: "POST", body: { field_label: label, field_type: newType } });
      const data = (p as Row).data;
      attach(data && typeof data === "object" && !Array.isArray(data) ? data as Row : { field_key: label, field_label: label, field_type: newType });
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Alan oluşturulamadı"));
    } finally {
      setBusy(false);
    }
  }

  const updateCustom = (idx: number, value: string) => api.setCustom((current) => current.map((d, i) => (i === idx ? { ...d, value } : d)));

  return (
    <section className={styles.panel}>
      <h2>Özel Tarihler & Dinamik Alanlar</h2>
      <div className={styles.formGrid}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>Önemli Tarihler</span>
        <div className={styles.chips}>
          {labels.map((label) => (
            <button key={label} type="button" className={styles.chip} aria-pressed={draft.label === label} onClick={() => setDraft((d) => ({ ...d, label }))}>
              {DATE_PILL_ICONS[label] ? DATE_PILL_ICONS[label] + " " : ""}{label}
            </button>
          ))}
        </div>
        <div className={styles.dateRow}>
          <input data-ui="" className={styles.input} type="text" placeholder="Etiket" aria-label="Etiket" value={draft.label} onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))} />
          <DateText key={draftKey} label="Tarih" value={draft.iso} onChange={(iso, text) => setDraft((d) => ({ ...d, iso, text }))} />
          <button type="button" className={styles.secondary} onClick={addDate}>Ekle</button>
        </div>
        <label className={styles.check}>
          <input data-ui="" type="checkbox" checked={draft.repeat} onChange={(e) => setDraft((d) => ({ ...d, repeat: e.target.checked }))} />
          ✓ Her yıl tekrarla
        </label>
        {api.dates.map((d, idx) => (
          <div key={d.label + "-" + idx} className={styles.listRow}>
            <span><strong>{d.label}</strong> — {isoToTurkishDate(d.date)}{d.repeat ? " · yıllık" : ""}</span>
            <button type="button" className={styles.dangerLink} onClick={() => api.setDates((current) => current.filter((_, i) => i !== idx))}>Sil</button>
          </div>
        ))}
      </div>

      <div className={styles.formGrid} style={{ borderTop: "1px solid #e3e6ec", paddingTop: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>Özel Alanlar</span>
        {api.custom.map((d, idx) => (
          <div key={d.key} className={styles.customRow}>
            <span className={styles.customLabel}>{d.label}</span>
            {d.field_type === "boolean" ? (
              <select data-ui="" className={styles.input} aria-label={d.label} value={d.value} onChange={(e) => updateCustom(idx, e.target.value)}>
                <option value="">—</option>
                <option value="true">Evet</option>
                <option value="false">Hayır</option>
              </select>
            ) : d.field_type === "date" ? (
              <DateText label={d.label} value={d.value} onChange={(iso) => updateCustom(idx, iso)} />
            ) : (
              <input data-ui="" className={styles.input} aria-label={d.label} type={d.field_type === "number" ? "number" : "text"} value={d.value} onChange={(e) => updateCustom(idx, e.target.value)} />
            )}
            <button type="button" className={styles.dangerLink} onClick={() => api.setCustom((current) => current.filter((_, i) => i !== idx))}>Sil</button>
          </div>
        ))}
        <div className={styles.newField}>
          <input data-ui="" className={styles.input} type="text" placeholder="Yeni alan adı" aria-label="Yeni alan adı" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
          <select data-ui="" className={styles.input} aria-label="Alan türü" value={newType} onChange={(e) => setNewType(e.target.value)}>
            <option value="text">Metin</option>
            <option value="number">Sayılı</option>
            <option value="boolean">Evet/Hayır</option>
            <option value="date">Tarih</option>
          </select>
          <button type="button" className={styles.secondary} disabled={busy} onClick={() => { void createField(); }}>Ekle</button>
        </div>
        {suggestLoading ? <p className={styles.muted}>Benzer alanlar aranıyor…</p> : null}
        {suggestions.length > 0 ? (
          <div className={styles.suggest}>
            <p>💡 Bunu mu demek istediniz?</p>
            {suggestions.map((s) => (
              <button key={String(s.id)} type="button" onClick={() => { void acceptSuggestion(s); }}>{str(s.anonymous_banner) || str(s.field_label)}</button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
