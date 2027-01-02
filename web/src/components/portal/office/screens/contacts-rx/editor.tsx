"use client";

import { ArrowLeft, Calendar, History, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { OfficeError, officeCall, one } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { contactDemandRows, contactPortfolioRows } from "@/lib/contact-links";
import {
  closingRows,
  contactFormFromRecord,
  contactInitials,
  contactPayload,
  contactTypeLabel,
  contactTypes,
  emptyContactForm,
  isoToTurkishDate,
  isOwnerContact,
  missingContactLabels,
  str,
  type ContactFormValues,
  type CustomDraft,
  type ImportantDate,
  type Row,
} from "@/lib/contacts-screen";
import { contactSavedMessage, type PublishEffect } from "@/lib/foreign-national";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import { withLang } from "@/lib/portal-ux";

import { OwnerAppointments } from "./appointments";
import { BillingProfilesPanel } from "./billing";
import { AppointmentDialog } from "./appointment-dialog";
import { BasicsSection, DatesCustomSection, DemographicsSection, LocationSection, type FormApi, type PhoneConflict } from "./sections";
import { DocumentVault } from "./vault";
import { WhatsappDrawer } from "./whatsapp";
import styles from "./contacts.module.css";

type TabId = "profile" | "fields" | "vault" | "history";
const TABS: { id: TabId; label: string; icon: typeof MapPin; requiresId: boolean }[] = [
  { id: "profile", label: "Profil & Konum", icon: MapPin, requiresId: false },
  { id: "fields", label: "Yıl Dönümleri & Özel Alanlar", icon: Calendar, requiresId: false },
  { id: "vault", label: "🔒 Evrak Kasası", icon: MapPin, requiresId: true },
  { id: "history", label: "İşlem Geçmişi", icon: History, requiresId: true },
];

const RESULT_LABELS: Record<string, string> = { sold: "Satıldı", rented: "Kiralandı" };

export function ContactEditor({ id }: { id?: string }) {
  const { officeId, locale, notice } = useOffice();
  const editing = Boolean(id);
  const [contact, setContact] = useState<Row | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(editing);
  const [tab, setTab] = useState<TabId>("profile");
  const [values, setValues] = useState<ContactFormValues>(() => emptyContactForm());
  const [dates, setDates] = useState<ImportantDate[]>([]);
  const [custom, setCustom] = useState<CustomDraft[]>([]);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [phoneConflict, setPhoneConflict] = useState<PhoneConflict | null>(null);
  const [saving, setSaving] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [appointmentKey, setAppointmentKey] = useState(0);
  const [seeded, setSeeded] = useState(editing);

  useEffect(() => {
    if (editing) return;
    const seed = new URLSearchParams(window.location.search).get("phone") ?? "";
    if (seed) setValues(emptyContactForm(seed));
    setSeeded(true);
  }, [editing]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    officeCall("contacts/" + id, officeId)
      .then((payload) => {
        if (cancelled) return;
        const row = one(payload);
        if (!row) { setLoadError("Kişi yüklenemedi"); return; }
        setContact(row);
        const hydrated = contactFormFromRecord(row);
        setValues(hydrated.values);
        setDates(hydrated.dates);
        setCustom(hydrated.custom);
      })
      .catch((e: Error) => { if (!cancelled) setLoadError(e.message || "Kişi yüklenemedi"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, officeId]);

  const patch = (next: Partial<ContactFormValues>) => {
    setValues((current) => ({ ...current, ...next }));
    setInvalid((current) => current.filter((label) => !(label in { Ad: next.first_name, Soyad: next.last_name, Telefon: next.phone })));
  };
  const api: FormApi = { values, patch, dates, setDates, custom, setCustom, phoneConflict, invalid };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const missing = missingContactLabels(values, editing);
    if (values.birth_date === "" && document.querySelector<HTMLInputElement>('[aria-label="Doğum Tarihi"]')?.value) missing.push("Doğum Tarihi (GG.AA.YYYY)");
    if (missing.length) {
      setInvalid(missing);
      setFormError(missingFieldsMessage(missing));
      if (missing.some((m) => m === "Ad" || m === "Soyad" || m === "Telefon")) setTab("profile");
      revealMissingFieldSoon(document, "[aria-invalid='true']");
      return;
    }
    setInvalid([]);
    setFormError("");
    setPhoneConflict(null);
    setSaving(true);
    try {
      const body = contactPayload(values, dates, custom);
      if (editing && id) {
        const payload = await officeCall("contacts/" + id, officeId, { method: "PUT", body });
        const effect = (one(payload) as { publish_effect?: PublishEffect } | null)?.publish_effect;
        notice(contactSavedMessage(effect));
        const fresh = one(await officeCall("contacts/" + id, officeId));
        if (fresh) {
          setContact(fresh);
          const hydrated = contactFormFromRecord(fresh);
          setValues(hydrated.values);
          setDates(hydrated.dates);
          setCustom(hydrated.custom);
        }
      } else {
        const payload = await officeCall("contacts", officeId, { method: "POST", body });
        notice("Kişi eklendi");
        const created = one(payload);
        if (created?.id) window.location.href = withLang("/portal/office/contacts/" + String(created.id), locale);
      }
    } catch (error) {
      if (error instanceof OfficeError && error.status === 409 && error.data?.contact_id) {
        setPhoneConflict({ id: Number(error.data.contact_id), message: error.message });
      }
      const message = error instanceof Error ? error.message : "Kayıt başarısız";
      setFormError(message);
      notice("Hata: " + message);
    } finally {
      setSaving(false);
    }
  }

  if (loading || !seeded) return <p className={styles.muted}>Kişi yükleniyor…</p>;
  if (editing && !contact) return <p className={styles.notice} data-tone="error" role="alert">{loadError || "Kişi yüklenemedi"}</p>;

  const headerSource = editing && contact ? contact : { first_name: values.first_name, last_name: values.last_name };
  const fullName = (str(headerSource.first_name) + " " + str(headerSource.last_name)).trim();
  const displayName = editing ? fullName : fullName || "Yeni Kişi";
  const initials = contactInitials(headerSource.first_name, headerSource.last_name) || "?";
  const types = contactTypes(contact).filter((t) => t !== "other");
  const phone = str(contact?.phone);
  const email = str(contact?.email);

  const errorNote = formError ? <p className={styles.notice} data-tone="error" role="alert">{formError}</p> : null;

  return (
    <div className={styles.detail} data-screen={editing ? "kisi-karti" : "yeni-kisi"}>
      <div className={styles.sticky}>
        <div className={styles.stickyTop}>
          <Link href={withLang("/portal/office/contacts", locale)} className={styles.back} aria-label="Kişilere dön"><ArrowLeft size={18} aria-hidden="true" /></Link>
          <div className={styles.avatarSm} aria-hidden="true">{initials}</div>
          <div className={styles.stickyText}>
            <h1>{displayName}</h1>
            {editing ? (
              <div className={styles.typeLine}>{types.map((t) => <span key={t}>{contactTypeLabel(t)}</span>)}</div>
            ) : <p>Yeni kişi profili oluşturun</p>}
          </div>
          {editing ? (
            <div className={styles.contactBtns}>
              {phone ? (
                <>
                  <a href={"tel:" + phone} className={styles.round + " " + styles.roundCall} title="Ara" aria-label="Ara"><Phone size={16} aria-hidden="true" /></a>
                  <button type="button" className={styles.round + " " + styles.roundWa} title="WhatsApp Sohbet" aria-label="WhatsApp Sohbet" onClick={() => setChatOpen(true)}><MessageCircle size={16} aria-hidden="true" /></button>
                </>
              ) : null}
              {email ? <a href={"mailto:" + email} className={styles.round} title="E-posta" aria-label="E-posta"><Mail size={16} aria-hidden="true" /></a> : null}
            </div>
          ) : null}
        </div>
        <div className={styles.detailTabs} role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            const locked = !editing && t.requiresId;
            return (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={styles.detailTab} disabled={locked} title={locked ? "Önce kişiyi kaydedin" : undefined} onClick={() => { if (!locked) setTab(t.id); }}>
                <Icon size={14} aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.detailBody}>
        {editing && contact && isOwnerContact(contact) && id ? (
          <div className={styles.panel}>
            <OwnerAppointments contactId={Number(id)} refreshKey={appointmentKey} onCreate={() => setAppointmentOpen(true)} />
          </div>
        ) : null}

        {tab === "profile" ? (
          <form onSubmit={(e) => { void save(e); }} className={styles.twoCol} noValidate>
            <div className={styles.col}>
              <BasicsSection api={api} locale={locale} />
              <DemographicsSection api={api} />
            </div>
            <div className={styles.col}>
              <LocationSection api={api} />
              {editing && id ? (
                <div className={styles.panel}><BillingProfilesPanel contactId={Number(id)} /></div>
              ) : (
                <div className={styles.panel + " " + styles.panelDashed}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Fatura Profilleri</p>
                  <p className={styles.muted}>Kişi kaydedildikten sonra fatura profilleri eklenebilir.</p>
                </div>
              )}
              {errorNote}
              <div>
                <button type="submit" className={styles.primary} disabled={saving}>
                  {saving ? "Kaydediliyor…" : editing ? "Profili Kaydet" : "Kişiyi Oluştur"}
                </button>
              </div>
            </div>
          </form>
        ) : null}

        {tab === "fields" ? (
          <form onSubmit={(e) => { void save(e); }} className={styles.col} noValidate>
            <DatesCustomSection api={api} />
            {errorNote}
            <div>
              <button type="submit" className={styles.primary} disabled={saving}>
                {saving ? "Kaydediliyor…" : editing ? "Alanları Kaydet" : "Kişiyi Oluştur"}
              </button>
            </div>
          </form>
        ) : null}

        {tab === "vault" && editing && id ? (
          <div className={styles.panel}><DocumentVault contactId={Number(id)} /></div>
        ) : null}

        {tab === "history" && editing && id ? <ContactHistory id={id} locale={locale} /> : null}
      </div>

      {editing && chatOpen && id ? <WhatsappDrawer contactId={Number(id)} contactName={fullName} onClose={() => setChatOpen(false)} /> : null}
      {editing && appointmentOpen && contact ? <AppointmentDialog contact={contact} onClose={() => setAppointmentOpen(false)} onSaved={() => setAppointmentKey((k) => k + 1)} /> : null}
    </div>
  );
}

function ContactHistory({ id, locale }: { id: string; locale: string }) {
  const { officeId } = useOffice();
  const [activity, setActivity] = useState<unknown>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    officeCall("contacts/" + id + "/activity", officeId)
      .then((p) => { if (!cancelled) setActivity(p); })
      .catch(() => { if (!cancelled) { setActivity({}); setFailed(true); } });
    return () => { cancelled = true; };
  }, [id, officeId]);
  if (activity === undefined) return <p className={styles.muted}>Yükleniyor…</p>;
  const portfolios = contactPortfolioRows(activity);
  const demands = contactDemandRows(activity);
  const closings = closingRows(activity);
  const money = (v: unknown) => {
    const n = Number(v);
    return v == null || v === "" || !Number.isFinite(n) ? "" : new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n) + " TL";
  };
  return (
    <div className={styles.col}>
      {failed ? <p className={styles.muted}>İşlem geçmişi yüklenemedi.</p> : null}
      <section className={styles.panel}>
        <h2>Portföyler</h2>
        {portfolios.length ? <div className={styles.history}>{portfolios.map((p) => (
          <Link key={p.id} href={withLang(p.href, locale)} className={styles.historyItem}><strong>{p.title}</strong>{p.detail ? <span>{p.detail}</span> : null}</Link>
        ))}</div> : <p className={styles.muted}>Portföy yok</p>}
      </section>
      <section className={styles.panel}>
        <h2>Talepler</h2>
        {demands.length ? <div className={styles.history}>{demands.map((d) => (
          <Link key={d.id} href={withLang(d.href, locale)} className={styles.historyItem}><strong>Talep #{d.id}</strong>{d.detail ? <span>{d.detail}</span> : null}</Link>
        ))}</div> : <p className={styles.muted}>Talep yok</p>}
      </section>
      <section className={styles.panel}>
        <h2>Kapanışlar</h2>
        {closings.length ? <div className={styles.history}>{closings.map((c) => {
          const detail = [RESULT_LABELS[str(c.result)] ?? str(c.result), money(c.closing_price), c.closed_at ? isoToTurkishDate(str(c.closed_at)) : ""].filter(Boolean).join(" · ");
          return <div key={String(c.id) + "-" + String(c.portfolio_id)} className={styles.historyItem}><strong>{str(c.portfolio_title) || "Kapanış #" + String(c.id)}</strong>{detail ? <span>{detail}</span> : null}</div>;
        })}</div> : <p className={styles.muted}>Kapanış yok</p>}
      </section>
    </div>
  );
}
