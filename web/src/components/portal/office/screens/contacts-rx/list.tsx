"use client";

import { Edit2, FileText, Home, Mail, MoreVertical, Phone, Plus, Search, Sparkles, Trash2, ArrowRightLeft, User, UserCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ExportButton } from "@/components/portal/common";
import { AdvisorSelect, useOfficeAdvisors } from "@/components/portal/office/advisors";
import { officeCall, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { roleOf } from "@/components/portal/office/access";
import { LocationFilters } from "@/components/portal/office/screens/customers/LocationFilters";
import {
  CONTACT_LANGUAGES,
  CONTACT_STAGES,
  CUSTOMER_FILTER_DEFAULTS,
  GENDERS,
  INCOME_CURRENCIES,
  customerFilterQuery,
  type CustomerFilters,
} from "@/lib/customers";
import {
  CONTACT_TYPE_TABS,
  canDeleteContact,
  canReassignContact,
  canSeeContactOwner,
  contactInitials,
  contactListQuery,
  contactTypeLabel,
  contactTypes,
  creatorName,
  isOwnerContact,
  str,
  type Row,
} from "@/lib/contacts-screen";
import { withLang } from "@/lib/portal-ux";

import { OwnerAppointments } from "./appointments";
import { AppointmentDialog } from "./appointment-dialog";
import { IntakeLinkDialog, ReassignDialog } from "./dialogs";
import styles from "./contacts.module.css";

export function ContactsListScreen() {
  const { officeId, office, locale, userId, isSuperAdmin, notice } = useOffice();
  const role = roleOf(office);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeType, setActiveType] = useState("all");
  const [extra, setExtra] = useState<CustomerFilters>(CUSTOMER_FILTER_DEFAULTS);
  const [contacts, setContacts] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [intake, setIntake] = useState<Row | null>(null);
  const [reassign, setReassign] = useState<Row | null>(null);
  const [appointment, setAppointment] = useState<Row | null>(null);
  const [appointmentKey, setAppointmentKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), search ? 500 : 0);
    return () => window.clearTimeout(timer);
  }, [search]);

  const extraQuery = customerFilterQuery({ ...extra, type: "", q: "" });
  const extraParams = Object.fromEntries(new URLSearchParams(extraQuery).entries());
  const path = contactListQuery(debounced, activeType, extraParams);

  useEffect(() => {
    let cancelled = false;
    setError("");
    officeCall(path, officeId)
      .then((payload) => { if (!cancelled) setContacts(rows(payload)); })
      .catch((reason: Error) => { if (!cancelled) { setContacts([]); setError(reason.message || "Kişiler yüklenemedi."); } });
    return () => { cancelled = true; };
  }, [path, officeId, version]);

  const go = (href: string) => { window.location.href = withLang(href, locale); };

  async function remove(id: number) {
    setOpenMenu(null);
    if (!window.confirm("Bu kişiyi silmek istediğinize emin misiniz?")) return;
    try {
      await officeCall("contacts/" + id, officeId, { method: "DELETE" });
      notice("Kişi silindi");
      setVersion((v) => v + 1);
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Kişi silinemedi"));
    }
  }

  return (
    <div className={styles.screen} data-screen="kisiler">
      <div className={styles.head}>
        <div className={styles.headText}>
          <h1>Kişiler</h1>
          <p>Müşteri rehberinizi yönetin ve etkileşimlerinizi takip edin.</p>
        </div>
        <div className={styles.headActions}>
          <Link className={styles.primary} href={withLang("/portal/office/contacts/new", locale)}>
            <Plus size={20} strokeWidth={3} aria-hidden="true" />
            <span>Yeni Kişi</span>
          </Link>
        </div>
      </div>

      <div className={styles.search}>
        <Search size={20} aria-hidden="true" />
        <input data-ui="" type="text" aria-label="Kişi ara" placeholder="İsim veya telefon ile ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className={styles.tabs} role="group" aria-label="Kişi tipi">
        {CONTACT_TYPE_TABS.map((tab) => (
          <button key={tab.id} type="button" className={styles.tab} aria-pressed={activeType === tab.id} onClick={() => setActiveType(tab.id)}>{tab.label}</button>
        ))}
      </div>

      <details className={styles.more}>
        <summary>Diğer süzgeçler ve Excel</summary>
        <div className={styles.moreBody}>
          <ExtraFilters values={extra} onChange={setExtra} />
          <div className={styles.extraActions}>
            <Link className={styles.secondary} href={withLang("/portal/office/musteri-aktar", locale)}>{"Excel'den Aktar"}</Link>
            <ExportButton report="kisiler" href={"/api/v1/portal/office/contacts/export" + (path.includes("?") ? path.slice(path.indexOf("?")) : "")} headers={{ "X-Portal-Office": String(officeId) }} />
          </div>
        </div>
      </details>

      {error ? <p className={styles.notice} data-tone="error" role="alert">{error}</p> : null}
      {contacts === null ? <p className={styles.muted}>Kişiler yükleniyor…</p> : contacts.length > 0 ? (
        <div className={styles.cards}>
          {contacts.map((contact) => {
            const id = Number(contact.id);
            const owner = isOwnerContact(contact);
            const creator = creatorName(contact);
            return (
              <div
                key={id}
                role="button"
                tabIndex={0}
                className={styles.card}
                data-contact-card={id}
                onClick={() => go("/portal/office/contacts/" + id)}
                onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); go("/portal/office/contacts/" + id); } }}
              >
                <div className={styles.cardMain}>
                  <div className={styles.avatar} aria-hidden="true">{contactInitials(contact.first_name, contact.last_name)}</div>
                  <div className={styles.cardInfo}>
                    <h3 className={styles.cardName}>
                      {str(contact.first_name)} {str(contact.last_name)}
                      {contactTypes(contact).filter((t) => t !== "other").map((t) => (
                        <span key={t} className={styles.badge} data-type={t}>{contactTypeLabel(t)}</span>
                      ))}
                    </h3>
                    <div className={styles.meta}>
                      <span className={styles.metaItem}><Phone size={14} aria-hidden="true" />{str(contact.phone)}</span>
                      {str(contact.email) ? <span className={styles.metaItem}><Mail size={14} aria-hidden="true" />{str(contact.email)}</span> : null}
                      {canSeeContactOwner(role, isSuperAdmin) && creator ? (
                        <span className={styles.metaItem + " " + styles.metaOwner} title="Oluşturan / Sahip"><UserCircle size={14} aria-hidden="true" />{creator}</span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className={styles.cardSide} onClick={(e) => e.stopPropagation()}>
                  <div className={styles.cardButtons}>
                    <Link className={styles.action + " " + styles.actionDemand} href={withLang("/portal/office/demands/new?contact_id=" + id, locale)}>
                      <FileText size={14} aria-hidden="true" /><span>Talep</span>
                    </Link>
                    <Link className={styles.action + " " + styles.actionPortfolio} href={withLang("/portal/office/portfolios/new/manual?contact_id=" + id, locale)}>
                      <Home size={14} aria-hidden="true" /><span>Portföy</span>
                    </Link>
                    <div className={styles.menuWrap}>
                      <button type="button" className={styles.iconBtn} aria-label="Daha Fazla" aria-expanded={openMenu === id} onClick={() => setOpenMenu(openMenu === id ? null : id)}>
                        <MoreVertical size={18} aria-hidden="true" />
                      </button>
                      {openMenu === id ? (
                        <>
                          <div className={styles.backdrop} onClick={(e) => { e.stopPropagation(); setOpenMenu(null); }} />
                          <div className={styles.menu} role="menu">
                            {owner ? (
                              <button type="button" role="menuitem" className={styles.menuItem} onClick={() => { setIntake(contact); setOpenMenu(null); }}>
                                <span className={styles.menuIcon}><Sparkles size={16} aria-hidden="true" /></span>
                                Mülk Sahibi İlan Giriş Linki Üret
                              </button>
                            ) : null}
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => { setOpenMenu(null); go("/portal/office/contacts/" + id); }}>
                              <span className={styles.menuIcon}><Edit2 size={16} aria-hidden="true" /></span>
                              Profili Aç
                            </button>
                            {canReassignContact(role) ? (
                              <button type="button" role="menuitem" className={styles.menuItem} onClick={() => { setReassign(contact); setOpenMenu(null); }}>
                                <span className={styles.menuIcon}><ArrowRightLeft size={16} aria-hidden="true" /></span>
                                Kişiyi Devret
                              </button>
                            ) : null}
                            {canDeleteContact(role, contact, userId) ? (
                              <button type="button" role="menuitem" className={styles.menuItem + " " + styles.menuDanger} onClick={() => { void remove(id); }}>
                                <span className={styles.menuIcon}><Trash2 size={16} aria-hidden="true" /></span>
                                Kişiyi Sil
                              </button>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {owner ? <OwnerAppointments contactId={id} refreshKey={appointmentKey} onCreate={() => setAppointment(contact)} /> : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : !error ? (
        <div className={styles.empty}>
          <User size={36} aria-hidden="true" />
          <h2>Kişi bulunamadı</h2>
          <p className={styles.muted}>{search ? "Arama kriterlerinize uygun kişi yok." : "Henüz hiç kişi eklenmemiş."}</p>
          {search ? (
            <button type="button" className={styles.linkBtn} onClick={() => setSearch("")}>Aramayı Temizle</button>
          ) : (
            <Link className={styles.linkBtn} href={withLang("/portal/office/contacts/new", locale)}>Yeni Kişi Ekle</Link>
          )}
        </div>
      ) : null}

      {intake ? <IntakeLinkDialog contact={intake} onClose={() => setIntake(null)} /> : null}
      {reassign ? <ReassignDialog contactId={Number(reassign.id)} currentOwnerId={Number(reassign.created_by) || undefined} onClose={() => setReassign(null)} onDone={() => setVersion((v) => v + 1)} /> : null}
      {appointment ? <AppointmentDialog contact={appointment} onClose={() => setAppointment(null)} onSaved={() => setAppointmentKey((k) => k + 1)} /> : null}
    </div>
  );
}

function ExtraFilters({ values, onChange }: { values: CustomerFilters; onChange: (next: CustomerFilters) => void }) {
  const { officeId } = useOffice();
  const team = useOfficeAdvisors(officeId);
  const set = (key: keyof CustomerFilters, value: string) => onChange({ ...values, [key]: value });
  const textField = (key: keyof CustomerFilters, label: string) => (
    <label className={styles.field}>{label}<input data-ui="" value={values[key]} onChange={(e) => set(key, e.target.value)} /></label>
  );
  const select = (key: keyof CustomerFilters, label: string, options: readonly { value: string; label: string }[]) => (
    <label className={styles.field}>{label}
      <select data-ui="" value={values[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Tümü</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
  return (
    <div className={styles.filterGrid}>
      {textField("id", "Id")}
      {textField("first_name", "Ad")}
      {textField("last_name", "Soyad")}
      {textField("source_type", "Geliş Tipi")}
      {select("stage", "Aşaması", CONTACT_STAGES.map((s) => ({ value: s.key, label: s.label })))}
      {textField("nationality", "Uyruk")}
      <LocationFilters cityId={values.city_id} districtId={values.district_id} neighborhoodId={values.neighborhood_id} onChange={(next) => onChange({ ...values, ...next })} />
      {textField("email", "Email")}
      {textField("phone", "Telefon")}
      {select("contact_language", "İletişim Dili", CONTACT_LANGUAGES)}
      {textField("income_min", "Min Gelir")}
      {textField("income_max", "Maks Gelir")}
      {select("income_currency", "Birim", INCOME_CURRENCIES.map((c) => ({ value: c, label: c })))}
      {textField("investment_budget_min", "Min Yatırım Bütçesi")}
      {textField("investment_budget_max", "Maks Yatırım Bütçesi")}
      {textField("rent_budget_min", "Min Kiralama Bütçesi")}
      {textField("rent_budget_max", "Maks Kiralama Bütçesi")}
      <AdvisorSelect className={styles.field} empty={team.empty} label="Danışman" placeholder="Danışman seçin" value={values.assigned_to} advisors={team.advisors} onChange={(value: string) => set("assigned_to", value)} />
      {select("gender", "Cinsiyet", GENDERS)}
      {textField("age_min", "Yaş en az")}
      {textField("age_max", "Yaş en çok")}
      {textField("children_min", "Çocuk sayısı en az")}
      {textField("children_max", "Çocuk sayısı en çok")}
    </div>
  );
}
