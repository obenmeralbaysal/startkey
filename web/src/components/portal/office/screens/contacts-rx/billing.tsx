"use client";

import { Pencil, Plus, Receipt, Star, StarOff, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { officeCall, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Button, Modal } from "@/components/portal/ui";
import { BILLING_TYPES, E_INVOICE_TYPES, billingMissing, billingName, str, type BillingType, type Row } from "@/lib/contacts-screen";
import { missingFieldsMessage } from "@/lib/missing-fields";

import styles from "./contacts.module.css";

const typeLabel = (t: unknown) => BILLING_TYPES.find((x) => x.value === t)?.label ?? str(t);
const invoiceLabel = (t: unknown) => E_INVOICE_TYPES.find((x) => x.value === t)?.label ?? str(t);

export function BillingProfilesPanel({ contactId }: { contactId: number }) {
  const { officeId, notice } = useOffice();
  const [profiles, setProfiles] = useState<Row[] | null>(null);
  const [form, setForm] = useState<{ profile?: Row } | null>(null);
  const load = useCallback(async () => {
    try {
      setProfiles(rows(await officeCall("contacts/" + contactId + "/billing-profiles", officeId)));
    } catch (e) {
      setProfiles([]);
      notice("Hata: " + (e instanceof Error ? e.message : "Fatura profilleri yüklenemedi"));
    }
  }, [contactId, officeId, notice]);
  useEffect(() => { void load(); }, [load]);

  async function setDefault(p: Row) {
    try {
      await officeCall("billing-profiles/" + String(p.id) + "/default", officeId, { method: "PATCH", body: {} });
      notice("Varsayılan güncellendi");
      await load();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Güncellenemedi"));
    }
  }
  async function remove(p: Row) {
    if (!window.confirm("Bu fatura profilini silmek istediğinize emin misiniz?")) return;
    try {
      await officeCall("billing-profiles/" + String(p.id), officeId, { method: "DELETE" });
      notice("Silindi");
      await load();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Silinemedi"));
    }
  }
  const list = profiles ?? [];
  return (
    <div className={styles.formGrid}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Receipt size={18} aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: 14 }}>Fatura Profilleri</h3>
          <span className={styles.badge} data-type="other">{list.length}</span>
        </div>
        <button type="button" className={styles.secondary} onClick={() => setForm({})}>
          <Plus size={14} strokeWidth={3} aria-hidden="true" />
          Yeni Profil
        </button>
      </div>
      {profiles === null ? <p className={styles.muted}>Yükleniyor...</p> : list.length === 0 ? (
        <p className={styles.muted}>Danışan için henüz fatura profili eklenmemiş.</p>
      ) : list.map((p) => (
        <div key={String(p.id)} className={styles.billingItem} data-default={p.is_default === true || p.is_default === 1 ? "true" : "false"}>
          <div style={{ minWidth: 0, display: "grid", gap: 4 }}>
            <div className={styles.billingHead}>
              <strong>{billingName(p)}</strong>
              <span className={styles.badge} data-type="other">{typeLabel(p.profile_type)}</span>
              {p.is_default === true || p.is_default === 1 ? <span className={styles.badge} data-type="seller"><Star size={10} fill="currentColor" aria-hidden="true" /> Varsayılan</span> : null}
              {p.e_invoice_type && p.e_invoice_type !== "none" ? <span className={styles.badge} data-type="tenant">{invoiceLabel(p.e_invoice_type)}</span> : null}
            </div>
            <div className={styles.muted} style={{ display: "grid", gap: 2 }}>
              {str(p.tckn) ? <div>TCKN: {str(p.tckn)}</div> : null}
              {str(p.tax_number) ? <div>VKN: {str(p.tax_number)}{str(p.tax_office) ? " • " + str(p.tax_office) : ""}</div> : null}
              {str(p.address) || str(p.province) || str(p.district) ? <div>{[str(p.address), str(p.district), str(p.province)].filter(Boolean).join(", ")}</div> : null}
            </div>
          </div>
          <div className={styles.billingActions}>
            {!(p.is_default === true || p.is_default === 1) ? (
              <button type="button" className={styles.smallBtn} title="Varsayılan yap" aria-label="Varsayılan yap" onClick={() => { void setDefault(p); }}><StarOff size={14} aria-hidden="true" /></button>
            ) : null}
            <button type="button" className={styles.smallBtn} title="Düzenle" aria-label="Düzenle" onClick={() => setForm({ profile: p })}><Pencil size={14} aria-hidden="true" /></button>
            <button type="button" className={styles.smallBtn} title="Sil" aria-label="Sil" onClick={() => { void remove(p); }}><Trash2 size={14} aria-hidden="true" /></button>
          </div>
        </div>
      ))}
      {form ? <BillingForm contactId={contactId} profile={form.profile} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load(); }} /> : null}
    </div>
  );
}

const FIELDS = ["profile_type", "first_name", "last_name", "title", "tckn", "tax_number", "tax_office", "email", "phone", "address", "province", "district", "e_invoice_type", "notes"] as const;

function BillingForm({ contactId, profile, onClose, onSaved }: { contactId: number; profile?: Row; onClose: () => void; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const [form, setForm] = useState<Row>(() => {
    const base: Row = { profile_type: "individual", e_invoice_type: "none", is_default: false };
    if (profile) for (const key of FIELDS) base[key] = profile[key] ?? base[key] ?? "";
    base.is_default = profile ? profile.is_default === true || profile.is_default === 1 : false;
    return base;
  });
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const type = (str(form.profile_type) || "individual") as BillingType;
  const individual = type === "individual";
  const company = type === "company";
  const selfEmployed = type === "self_employed";
  const missing = billingMissing(form);
  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));
  const bad = (label: string) => (asked && missing.includes(label) ? true : undefined);
  const text = (key: string) => str(form[key]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setAsked(true);
    if (missing.length || busy) return;
    setBusy(true);
    const body: Row = { is_default: form.is_default === true };
    for (const key of FIELDS) body[key] = typeof form[key] === "string" ? (form[key] as string).trim() || null : form[key] ?? null;
    body.profile_type = type;
    body.e_invoice_type = str(form.e_invoice_type) || "none";
    try {
      if (profile) await officeCall("billing-profiles/" + String(profile.id), officeId, { method: "PUT", body });
      else await officeCall("contacts/" + contactId + "/billing-profiles", officeId, { method: "POST", body });
      notice(profile ? "Fatura profili güncellendi" : "Fatura profili eklendi");
      onSaved();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Kaydedilemedi"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} dismissible={!busy} title={profile ? "Fatura Profilini Düzenle" : "Yeni Fatura Profili"}>
      <form onSubmit={(e) => { void submit(e); }} className={styles.formGrid} noValidate>
        <div className={styles.field}>
          <span>Profil Tipi</span>
          <div className={styles.chips}>
            {BILLING_TYPES.map((t) => <button key={t.value} type="button" className={styles.chip} aria-pressed={type === t.value} onClick={() => set("profile_type", t.value)}>{t.label}</button>)}
          </div>
        </div>
        {individual || selfEmployed ? (
          <div className={styles.pair}>
            <label className={styles.field}><span>Ad{individual ? <span className={styles.req}>*</span> : null}</span><input data-ui="" value={text("first_name")} aria-invalid={bad("Ad")} onChange={(e) => set("first_name", e.target.value)} /></label>
            <label className={styles.field}><span>Soyad{individual ? <span className={styles.req}>*</span> : null}</span><input data-ui="" value={text("last_name")} aria-invalid={bad("Soyad")} onChange={(e) => set("last_name", e.target.value)} /></label>
          </div>
        ) : null}
        {company || selfEmployed ? (
          <label className={styles.field}><span>Unvan<span className={styles.req}>*</span></span><input data-ui="" value={text("title")} placeholder={company ? "Şirket ünvanı" : "Serbest meslek ünvanı"} aria-invalid={bad("Unvan")} onChange={(e) => set("title", e.target.value)} /></label>
        ) : null}
        <div className={styles.pair}>
          {individual || selfEmployed ? (
            <label className={styles.field}><span>TCKN{individual ? <span className={styles.req}>*</span> : null}</span><input data-ui="" inputMode="numeric" maxLength={11} placeholder="11 haneli" value={text("tckn")} aria-invalid={bad("TCKN (11 haneli)")} onChange={(e) => set("tckn", e.target.value.replace(/\D/g, ""))} /></label>
          ) : null}
          {company || selfEmployed ? (
            <>
              <label className={styles.field}><span>Vergi No (VKN){company ? <span className={styles.req}>*</span> : null}</span><input data-ui="" inputMode="numeric" maxLength={20} value={text("tax_number")} aria-invalid={bad("VKN")} onChange={(e) => set("tax_number", e.target.value)} /></label>
              <label className={styles.field}><span>Vergi Dairesi{company ? <span className={styles.req}>*</span> : null}</span><input data-ui="" value={text("tax_office")} aria-invalid={bad("Vergi dairesi")} onChange={(e) => set("tax_office", e.target.value)} /></label>
            </>
          ) : null}
        </div>
        <div className={styles.pair}>
          <label className={styles.field}>E-posta<input data-ui="" type="email" value={text("email")} onChange={(e) => set("email", e.target.value)} /></label>
          <label className={styles.field}>Telefon<input data-ui="" type="tel" value={text("phone")} onChange={(e) => set("phone", e.target.value)} /></label>
        </div>
        <label className={styles.field}>Fatura Adresi<textarea data-ui="" rows={2} value={text("address")} onChange={(e) => set("address", e.target.value)} /></label>
        <div className={styles.pair}>
          <label className={styles.field}>İl<input data-ui="" value={text("province")} onChange={(e) => set("province", e.target.value)} /></label>
          <label className={styles.field}>İlçe<input data-ui="" value={text("district")} onChange={(e) => set("district", e.target.value)} /></label>
        </div>
        <div className={styles.field}>
          <span>E-Fatura / E-Arşiv</span>
          <div className={styles.chips}>
            {E_INVOICE_TYPES.map((t) => <button key={t.value} type="button" className={styles.chip} aria-pressed={(str(form.e_invoice_type) || "none") === t.value} onClick={() => set("e_invoice_type", t.value)}>{t.label}</button>)}
          </div>
        </div>
        <label className={styles.field}>Notlar<textarea data-ui="" rows={2} value={text("notes")} onChange={(e) => set("notes", e.target.value)} /></label>
        <label className={styles.check}>
          <input data-ui="" type="checkbox" checked={form.is_default === true} onChange={(e) => set("is_default", e.target.checked)} />
          Varsayılan fatura profili olarak ayarla
        </label>
        {asked && missing.length ? <p className={styles.error} role="alert">{missingFieldsMessage(missing)}</p> : null}
        <div className={styles.dialogActions}>
          <Button type="submit" loading={busy}>{busy ? "Kaydediliyor..." : "Kaydet"}</Button>
          <Button variant="secondary" disabled={busy} onClick={onClose}>Vazgeç</Button>
        </div>
      </form>
    </Modal>
  );
}
