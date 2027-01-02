"use client";

import { ArrowRightLeft, Check, Copy, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { officeCall, one, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Button, Drawer, Modal } from "@/components/portal/ui";
import { intakeMessage, isoToTurkishDate, str, turkishDateTime, turkishDateToIso, whatsappShareUrl, type Row } from "@/lib/contacts-screen";
import { missingFieldsMessage } from "@/lib/missing-fields";

import { APPOINTMENT_TYPE_LABELS } from "./appointments";
import styles from "./contacts.module.css";

export function IntakeLinkDialog({ contact, onClose }: { contact: Row; onClose: () => void }) {
  const { officeId, notice } = useOffice();
  const [url, setUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const contactId = Number(contact.id);
  const firstName = str(contact.first_name);
  const phone = str(contact.phone);
  const name = (firstName + " " + str(contact.last_name)).trim();
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    officeCall("contacts/" + contactId + "/generate-intake-link", officeId, { method: "POST", body: {} })
      .then((payload) => {
        if (cancelled) return;
        const data = one(payload);
        setUrl(str(data?.url) || null);
        setExpiresAt(str(data?.expires_at));
      })
      .catch((e: Error) => { if (!cancelled) setError(e.message || "Link üretilemedi"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [contactId, officeId]);
  const message = url ? intakeMessage(firstName, url) : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      notice("Mesaj kopyalandı");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notice("Kopyalanamadı");
    }
  }
  return (
    <Drawer open onClose={onClose} title="Mülk Sahibi İlan Giriş Linki">
      <div className={styles.formGrid}>
        <p className={styles.hint} style={{ fontSize: 14 }}>
          <strong>{name}</strong> için 48 saat geçerli güvenli bir ilan giriş linki oluşturun ve WhatsApp ile gönderin.
        </p>
        {loading ? <p className={styles.muted}>Link hazırlanıyor…</p> : null}
        {!loading && url ? (
          <>
            <div className={styles.panel}>
              <p className={styles.apptsTitle}>WhatsApp mesajı</p>
              <p style={{ margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{message}</p>
              {expiresAt ? <p className={styles.muted}>Geçerlilik: {turkishDateTime(expiresAt)}</p> : null}
            </div>
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => { void copy(); }}>
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Mesajı Kopyala"}
              </button>
              {phone ? (
                <a className={styles.primary} style={{ background: "#25D366" }} href={whatsappShareUrl(phone, message)} target="_blank" rel="noreferrer">
                  <MessageCircle size={16} aria-hidden="true" />
                  WhatsApp ile Gönder
                </a>
              ) : (
                <button type="button" className={styles.primary} style={{ background: "#25D366" }} disabled>WhatsApp ile Gönder</button>
              )}
            </div>
          </>
        ) : null}
        {!loading && !url ? <p className={styles.error} role="alert">{error || "Link oluşturulamadı. Tekrar deneyin."}</p> : null}
      </div>
    </Drawer>
  );
}

export function ReassignDialog({ contactId, currentOwnerId, onClose, onDone }: { contactId: number; currentOwnerId?: number; onClose: () => void; onDone: () => void }) {
  const { officeId, notice } = useOffice();
  const [team, setTeam] = useState<Row[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    officeCall("team", officeId).then((payload) => setTeam(rows(payload))).catch(() => setTeam([]));
  }, [officeId]);
  const eligible = (team ?? []).filter((m) => Number(m.id ?? m.user_id) !== currentOwnerId && Number(m.id ?? m.user_id) > 0);
  async function confirm() {
    if (!selected) return;
    setBusy(true);
    try {
      await officeCall("contacts/" + contactId + "/reassign", officeId, { method: "PUT", body: { user_id: selected } });
      notice("Kontak başarıyla devredildi");
      onDone();
      onClose();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Devredilemedi"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} dismissible={!busy} title="Kişiyi Devret" footer={<Button disabled={!selected} loading={busy} leftIcon={<ArrowRightLeft size={16} aria-hidden="true" />} onClick={() => { void confirm(); }}>{busy ? "Devrediliyor..." : "Devret"}</Button>}>
      <div className={styles.formGrid}>
        <p className={styles.hint}>Bu kaydı devretmek istediğiniz ekip üyesini seçin.</p>
        {team === null ? <p className={styles.muted}>Ekip yükleniyor...</p> : eligible.length === 0 ? (
          <p className={styles.muted}>Devredebileceğiniz başka bir ekip üyesi bulunamadı.</p>
        ) : eligible.map((m) => {
          const id = Number(m.id ?? m.user_id);
          const first = str(m.first_name);
          const last = str(m.last_name);
          const label = (first + " " + last).trim() || str(m.name) || str(m.email);
          return (
            <button key={id} type="button" className={styles.member} aria-pressed={selected === id} onClick={() => setSelected(id)}>
              <span className={styles.avatarSm}>{(first[0] ?? label[0] ?? "") + (last[0] ?? "")}</span>
              <span><strong>{label}</strong><br /><span className={styles.muted}>{str(m.email)}</span></span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

const OWNER_TYPES = ["owner_visit", "owner_authorization", "owner_shoot"];

export function AppointmentDialog({ contact, onClose, onSaved }: { contact: Row; onClose: () => void; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const name = (str(contact.first_name) + " " + str(contact.last_name)).trim();
  const [title, setTitle] = useState(name ? name + " - Mülk sahibi ziyareti" : "Mülk sahibi ziyareti");
  const [type, setType] = useState("owner_visit");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [description, setDescription] = useState("");
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const iso = turkishDateToIso(date);
  const missing = [title.trim() ? "" : "Başlık", iso ? "" : "Tarih", time ? "" : "Saat"].filter(Boolean);
  async function save() {
    setAsked(true);
    if (missing.length > 0 || busy) return;
    setBusy(true);
    try {
      await officeCall("appointments", officeId, { method: "POST", body: {
        title: title.trim(), type, contact_id: Number(contact.id), starts_at: iso + "T" + time + ":00", status: "planned",
        ...(description.trim() ? { description: description.trim() } : {}),
      } });
      notice("Randevu oluşturuldu!");
      onSaved();
      onClose();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Randevu oluşturulamadı"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} dismissible={!busy} title="Yeni Randevu" subtitle={name} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>Vazgeç</Button><Button loading={busy} onClick={() => { void save(); }}>Kaydet</Button></>}>
      <div className={styles.formGrid}>
        <label className={styles.field}>Başlık *<input data-ui="" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={asked && !title.trim() ? true : undefined} /></label>
        <label className={styles.field}>Tür
          <select data-ui="" value={type} onChange={(e) => setType(e.target.value)}>
            {OWNER_TYPES.map((t) => <option key={t} value={t}>{APPOINTMENT_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        <div className={styles.pair}>
          <label className={styles.field}>Tarih *<input data-ui="" inputMode="numeric" placeholder="GG.AA.YYYY" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => { const v = isoToTurkishDate(iso); if (v) setDate(v); }} aria-invalid={asked && !iso ? true : undefined} /></label>
          <label className={styles.field}>Saat *<input data-ui="" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-invalid={asked && !time ? true : undefined} /></label>
        </div>
        <label className={styles.field}>Açıklama<textarea data-ui="" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        {asked && missing.length > 0 ? <p className={styles.error} role="alert">{missingFieldsMessage(missing)}</p> : null}
      </div>
    </Modal>
  );
}
