"use client";

import { Briefcase, Calendar, Check, Clock, Plus, Search, User, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { officeCall, one, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Drawer } from "@/components/portal/ui";
import { CONTACT_TYPE_CHOICES, isoToTurkishDate, str, turkishDateToIso, type Row } from "@/lib/contacts-screen";
import { maskTurkishDate } from "@/lib/portfolio-actions";
import { withLang } from "@/lib/portal-ux";

import { APPOINTMENT_TYPE_LABELS } from "./appointments";
import styles from "./contacts.module.css";

const APPOINTMENT_TYPES = ["appointment", "lease_renewal", "owner_visit", "owner_authorization", "owner_shoot"];
const OWNER_TYPES = ["owner_visit", "owner_authorization", "owner_shoot"];

/** Bugünün tarihi, İstanbul saatine göre YYYY-AA-GG. */
function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** SS:DD maskesi. */
function maskTime(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length <= 2 ? digits : digits.slice(0, 2) + ":" + digits.slice(2);
}

function validTime(value: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  return Boolean(m && Number(m![1]) < 24 && Number(m![2]) < 60);
}

type Picked = { id: number; first_name: string; last_name: string; phone: string };

function picked(row: Row): Picked {
  return { id: Number(row.id), first_name: str(row.first_name), last_name: str(row.last_name), phone: str(row.phone) };
}

function QuickContactDrawer({ prefill, onClose, onCreated }: { prefill: string; onClose: () => void; onCreated: (contact: Picked) => void }) {
  const { officeId, notice, locale } = useOffice();
  const isPhone = /^[0-9\s+\-()]+$/.test(prefill);
  const parts = prefill.trim().split(/\s+/).filter(Boolean);
  const [first, setFirst] = useState(!isPhone && prefill ? parts[0] ?? "" : "");
  const [last, setLast] = useState(!isPhone && prefill ? parts.slice(1).join(" ") : "");
  const [phone, setPhone] = useState(isPhone ? prefill : "");
  const [email, setEmail] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ first?: string; last?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: { first?: string; last?: string; phone?: string } = {};
    if (!first.trim()) next.first = "Ad zorunludur";
    if (!last.trim()) next.last = "Soyad zorunludur";
    if (!phone.trim()) next.phone = "Telefon zorunludur";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      notice("Eksik alanlar: " + [next.first ? "Ad" : "", next.last ? "Soyad" : "", next.phone ? "Telefon" : ""].filter(Boolean).join(", ") + ".", "error");
      return;
    }
    setBusy(true);
    try {
      const payload = await officeCall("contacts", officeId, { method: "POST", body: {
        first_name: first.trim(), last_name: last.trim(), phone: phone.trim(), email: email.trim() || null,
        contact_types: types.length > 0 ? types : ["other"], ...(notes.trim() ? { notes: notes.trim() } : {}),
      } });
      const created = one(payload);
      notice("Kişi eklendi");
      if (created?.id) onCreated(picked(created));
      onClose();
    } catch (err) {
      notice("Hata: " + (err instanceof Error ? err.message : "Kayıt başarısız"), "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer open onClose={onClose} dismissible={!busy} title="Hızlı Kişi Ekle" subtitle="Temel bilgiler — tam profil için CRM sayfasını kullanın">
      <p className={styles.quickLink}><Link href={withLang("/portal/office/contacts/new", locale)} onClick={onClose}>Tam profil sayfasına git →</Link></p>
      <form onSubmit={(e) => { void submit(e); }} className={styles.formGrid} noValidate>
        <div className={styles.pair}>
          <label className={styles.field}>Ad *<input data-ui="" value={first} onChange={(e) => { setFirst(e.target.value); setErrors((p) => ({ ...p, first: undefined })); }} aria-invalid={errors.first ? true : undefined} />{errors.first ? <small className={styles.error}>{errors.first}</small> : null}</label>
          <label className={styles.field}>Soyad *<input data-ui="" value={last} onChange={(e) => { setLast(e.target.value); setErrors((p) => ({ ...p, last: undefined })); }} aria-invalid={errors.last ? true : undefined} />{errors.last ? <small className={styles.error}>{errors.last}</small> : null}</label>
        </div>
        <label className={styles.field}>Telefon *<input data-ui="" type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErrors((p) => ({ ...p, phone: undefined })); }} aria-invalid={errors.phone ? true : undefined} />{errors.phone ? <small className={styles.error}>{errors.phone}</small> : null}</label>
        <div className={styles.field}><span>Kişi Tipi</span>
          <div className={styles.typeChips}>
            {CONTACT_TYPE_CHOICES.map((t) => {
              const active = types.includes(t.id);
              return <button key={t.id} type="button" aria-pressed={active} className={active ? styles.typeChipOn : styles.typeChip} onClick={() => setTypes(active ? types.filter((x) => x !== t.id) : [...types, t.id])}>{t.label}</button>;
            })}
          </div>
        </div>
        <label className={styles.field}>E-posta (Opsiyonel)<input data-ui="" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className={styles.field}>Notlar<textarea data-ui="" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <button type="submit" className={styles.submitWide} disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
      </form>
    </Drawer>
  );
}

function ContactSearchOrCreate({ value, onChange }: { value: Picked | null; onChange: (contact: Picked | null) => void }) {
  const { officeId } = useOffice();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Row[]>([]);
  const [searching, setSearching] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState("");
  useEffect(() => {
    if (search.trim().length < 3) { setFound([]); setSearching(false); return; }
    let cancelled = false;
    setSearching(true);
    const t = window.setTimeout(() => {
      officeCall("contacts?search=" + encodeURIComponent(search.trim()), officeId)
        .then((p) => { if (!cancelled) setFound(rows(p)); })
        .catch(() => { if (!cancelled) setFound([]); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [search, officeId]);
  const query = search.trim();
  const empty = !createOpen && query.length >= 3 && !searching && found.length === 0;
  function select(c: Picked) {
    onChange(c);
    setCreateOpen(false);
    setPrefill("");
    setSearch("");
    setFound([]);
  }
  return (
    <div className={styles.contactPick}>
      <span className={styles.pickLabel}>Kişi</span>
      {value?.id ? (
        <div className={styles.pickedCard}>
          <div className={styles.pickedMain}>
            <span className={styles.pickedIcon}><User size={20} aria-hidden="true" /></span>
            <div className={styles.pickedText}>
              <div className={styles.pickedName}>{value.first_name} {value.last_name}</div>
              <div className={styles.pickedSub}>{value.phone || "—"}</div>
            </div>
          </div>
          <button type="button" className={styles.changeBtn} onClick={() => { onChange(null); setSearch(""); setFound([]); setCreateOpen(false); }}>değiştir</button>
        </div>
      ) : (
        <>
          <div className={styles.pickRow}>
            <div className={styles.iconField}>
              <Search size={18} aria-hidden="true" />
              <input data-ui="" type="text" placeholder="İsim veya telefon ile ara..." aria-label="Kişi ara" value={search} onChange={(e) => setSearch(e.target.value)} disabled={createOpen} autoComplete="off" />
            </div>
            {!createOpen ? (
              <button type="button" className={styles.newContactBtn} title="Yeni Kişi" onClick={() => { setPrefill(""); setCreateOpen(true); }}>
                <Plus size={18} aria-hidden="true" /><span className={styles.newContactText}>Yeni Kişi</span>
              </button>
            ) : null}
          </div>
          {createOpen ? (
            <div className={styles.createOpenNote}>
              <p>Yeni kişi formu açık</p>
              <button type="button" onClick={() => { setCreateOpen(false); setPrefill(""); }}><X size={14} aria-hidden="true" />İptal / Arama Yap</button>
            </div>
          ) : null}
          {!createOpen ? (
            <div className={styles.pickResults}>
              {found.map((c) => (
                <button type="button" key={String(c.id)} onClick={() => select(picked(c))} className={styles.pickResult}>
                  <span><span className={styles.pickedName}>{str(c.first_name)} {str(c.last_name)}</span><span className={styles.pickedSub}>{str(c.phone)}</span></span>
                  <Check size={16} aria-hidden="true" />
                </button>
              ))}
              {empty ? (
                <div className={styles.pickEmpty}>
                  <p><strong>&apos;{query}&apos;</strong> adına ait bir kayıt bulunamadı.</p>
                  <button type="button" className={styles.quickOpenBtn} onClick={() => { setPrefill(query); setCreateOpen(true); }}><UserPlus size={16} aria-hidden="true" />Bu kişi için hızlı kayıt aç +</button>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {createOpen ? <QuickContactDrawer prefill={prefill} onClose={() => setCreateOpen(false)} onCreated={select} /> : null}
    </div>
  );
}

export function AppointmentDialog({ contact, onClose, onSaved }: { contact: Row; onClose: () => void; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const [title, setTitle] = useState("");
  const [type, setType] = useState("owner_visit");
  const [date, setDate] = useState(() => isoToTurkishDate(todayIso()));
  const [time, setTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [selectedContact, setSelectedContact] = useState<Picked | null>(() => picked(contact));
  const [activityTypes, setActivityTypes] = useState<Row[]>([]);
  const [activityTypeId, setActivityTypeId] = useState("");
  const [allPortfolios, setAllPortfolios] = useState<Row[]>([]);
  const [portfolioSearch, setPortfolioSearch] = useState("");
  const [selectedPortfolio, setSelectedPortfolio] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    officeCall("portfolios?per_page=100", officeId).then((p) => { if (!cancelled) setAllPortfolios(rows(p)); }).catch(() => {});
    officeCall("activity-types", officeId)
      .then((p) => { if (!cancelled) setActivityTypes(rows(p).filter((row) => row.is_active !== false)); })
      .catch(() => { if (!cancelled) setActivityTypes([]); });
    return () => { cancelled = true; };
  }, [officeId]);
  const q = portfolioSearch.toLocaleLowerCase("tr");
  const portfolios = portfolioSearch.length > 1 ? allPortfolios.filter((p) => str(p.title).toLocaleLowerCase("tr").includes(q)).slice(0, 10) : [];
  const iso = turkishDateToIso(date);
  const ready = Boolean(title.trim() && iso && validTime(time));
  async function save() {
    const missing = [title.trim() ? "" : "Başlık", iso ? "" : "Tarih", validTime(time) ? "" : "Başlangıç"].filter(Boolean);
    if (missing.length > 0) { setError("Eksik alanlar: " + missing.join(", ") + "."); return; }
    if (endTime && !validTime(endTime)) { setError("Bitiş Saati SS:DD biçiminde olmalı."); return; }
    if (OWNER_TYPES.includes(type) && !selectedContact?.id) { setError("Mülk sahibi randevusunda kişi seçilmelidir."); return; }
    setError("");
    setBusy(true);
    try {
      await officeCall("appointments", officeId, { method: "POST", body: {
        title: title.trim(),
        starts_at: iso + "T" + time + ":00",
        ...(description ? { description } : {}),
        ...(selectedContact?.id ? { contact_id: selectedContact.id } : {}),
        ...(selectedPortfolio?.id ? { portfolio_id: Number(selectedPortfolio.id) } : {}),
        activity_type_id: activityTypeId ? Number(activityTypeId) : null,
        type,
        status: "planned",
        ...(endTime ? { ends_at: iso + "T" + endTime + ":00" } : {}),
      } });
      notice("Randevu oluşturuldu!");
      onSaved();
      onClose();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "İşlem sırasında bir hata oluştu."), "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer open onClose={onClose} dismissible={!busy} title="Yeni Randevu">
      <div className={styles.apptForm}>
        <label className={styles.apptField}>Randevu türü
          <select data-ui="" value={type} onChange={(e) => setType(e.target.value)}>
            {APPOINTMENT_TYPES.map((t) => <option key={t} value={t}>{APPOINTMENT_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        <label className={styles.apptField}>Başlık *
          <input data-ui="" type="text" placeholder="Örn: Müşteri görüşmesi, Mülk sunumu..." value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>
        {activityTypes.length > 0 ? (
          <label className={styles.apptField}>Etkinlik türü
            <select data-ui="" value={activityTypeId} onChange={(e) => setActivityTypeId(e.target.value)}>
              <option value="">Seçilmedi</option>
              {activityTypes.map((a) => <option key={String(a.id)} value={String(a.id)}>{str(a.name)}</option>)}
            </select>
          </label>
        ) : null}
        <div className={styles.apptPair}>
          <label className={styles.apptField}>Tarih *
            <span className={styles.iconField}><Calendar size={18} aria-hidden="true" /><input data-ui="" inputMode="numeric" placeholder="GG.AA.YYYY" value={date} onChange={(e) => setDate(maskTurkishDate(e.target.value))} /></span>
          </label>
          <label className={styles.apptField}>Başlangıç *
            <span className={styles.iconField}><Clock size={18} aria-hidden="true" /><input data-ui="" inputMode="numeric" placeholder="SS:DD" value={time} onChange={(e) => setTime(maskTime(e.target.value))} /></span>
          </label>
        </div>
        <label className={styles.apptField}>Bitiş Saati
          <span className={styles.iconField}><Clock size={18} aria-hidden="true" /><input data-ui="" inputMode="numeric" placeholder="SS:DD" value={endTime} onChange={(e) => setEndTime(maskTime(e.target.value))} /></span>
        </label>
        <ContactSearchOrCreate value={selectedContact} onChange={setSelectedContact} />
        <div className={styles.apptField}>
          <span><Briefcase size={14} aria-hidden="true" className={styles.inlineIcon} />Portföy</span>
          {selectedPortfolio ? (
            <div className={styles.portfolioPicked}>
              <span className={styles.pickedName}>{str(selectedPortfolio.title)}</span>
              <button type="button" className={styles.changeBtn} onClick={() => { setSelectedPortfolio(null); setPortfolioSearch(""); }}>değiştir</button>
            </div>
          ) : (
            <div className={styles.portfolioSearch}>
              <div className={styles.iconField}>
                <Search size={16} aria-hidden="true" />
                <input data-ui="" type="text" placeholder="Portföy ara..." aria-label="Portföy ara" value={portfolioSearch} onChange={(e) => setPortfolioSearch(e.target.value)} />
              </div>
              {portfolios.length > 0 ? (
                <div className={styles.portfolioResults}>
                  {portfolios.map((p) => <button type="button" key={String(p.id)} onClick={() => setSelectedPortfolio(p)} className={styles.portfolioResult}>{str(p.title)}</button>)}
                </div>
              ) : null}
            </div>
          )}
        </div>
        <label className={styles.apptField}>Notlar
          <textarea data-ui="" rows={2} placeholder="Ek notlar..." value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        <button type="button" className={styles.submitWide} disabled={!ready || busy} onClick={() => { void save(); }}>{busy ? "Kaydediliyor..." : "Randevu Oluştur"}</button>
      </div>
    </Drawer>
  );
}
