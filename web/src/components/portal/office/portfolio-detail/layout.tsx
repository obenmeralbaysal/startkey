"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRightLeft, Calendar, ChevronRight, Handshake, Home, Image as ImageIcon, Pencil, PhoneCall, Rocket, Share2, Trash2 } from "lucide-react";

import { canDeleteRecords, isManager, roleOf } from "@/components/portal/office/access";
import { advisorsFromTeam, officeCall, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Button, Modal, SearchableSelect, StatusBadge, Textarea, Input, type BadgeTone } from "@/components/portal/ui";
import { DETAIL_COPY } from "@/content/portfolio-detail-copy";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { listingButton, listingView } from "@/lib/listing-publish";
import { contactOptions } from "@/lib/manual-listing";
import { missingFieldsMessage } from "@/lib/missing-fields";
import { cardPrice, missingForNextStage, portfolioStage } from "@/lib/portfolio-card";
import { detailEditable, isRow, missingClosingDocuments, moneyText, personName, str, yes } from "@/lib/portfolio-detail";
import { portfolioRent, rowTab, type PortfolioRow } from "@/lib/portfolio-list";
import { canShareShowcase, isPortfolioCreator, portfolioCreatorId } from "@/lib/portfolio-permissions";
import { withLang } from "@/lib/portal-ux";

import styles from "./portfolio-detail.module.css";
import { RemoteState, useRemote } from "./shared";

const detailStatus = (portfolio: OfficeRecord) => str(portfolio.status);

const STAGE_TONE: Record<string, BadgeTone> = { active: "success", prospect: "warning", closed: "neutral" };

function useCopy() {
  const { locale } = useOffice();
  return { copy: DETAIL_COPY[locale], tabs: PORTAL_UX_COPY[locale].listings.tabs, locale };
}

/** Portföyler › kategori yolu › başlık */
export function DetailBreadcrumb({ portfolio }: { portfolio: OfficeRecord }) {
  const { copy, locale } = useCopy();
  const crumbs = Array.isArray(portfolio.category_breadcrumb) ? portfolio.category_breadcrumb.map(str).filter(Boolean) : [];
  return (
    <nav className={styles.breadcrumb} aria-label={copy.portfolios}>
      <Link href={withLang("/portal/office/portfolios", locale)}><Home size={13} aria-hidden="true" />{copy.portfolios}</Link>
      {crumbs.map((name, index) => <span key={index}><ChevronRight size={13} aria-hidden="true" />{name}</span>)}
      <span className={styles.crumbCurrent}><ChevronRight size={13} aria-hidden="true" />{str(portfolio.title)}</span>
    </nav>
  );
}

export function DetailHeader({ portfolio, decision }: { portfolio: OfficeRecord; decision?: ReactNode }) {
  const { copy, tabs } = useCopy();
  const row = portfolio as PortfolioRow;
  const rent = portfolioRent(row);
  const tab = rowTab(row);
  const stage = portfolioStage(row);
  const status = tab && tab !== "all" ? tabs[tab] : str(portfolio.status);
  const web = listingView(portfolio);
  const place = [portfolio.province ?? portfolio.city, portfolio.district, portfolio.neighborhood].map(str).filter(Boolean).join(" / ");
  const eids = yes(portfolio.eids_hidden) ? "" : str(portfolio.eids_code);
  return (
    <header className={styles.head}>
      <div className={styles.badges}>
        <StatusBadge tone={rent ? "navy" : "primary"}>{rent ? copy.rent : copy.sale}</StatusBadge>
        {status ? <StatusBadge tone={STAGE_TONE[stage] ?? "neutral"}>{status}</StatusBadge> : null}
        {stage === "active" ? <StatusBadge tone={web === "live" ? "success" : "neutral"}>{web === "live" ? "Web sitesinde yayında" : web === "pending" ? "Yayın onayı bekliyor" : "Web sitesinde değil"}</StatusBadge> : null}
        {yes(portfolio.is_draft) ? <StatusBadge tone="warning">{copy.draft}</StatusBadge> : null}
        {eids ? <StatusBadge tone="neutral">{copy.eidsCode}: {eids}</StatusBadge> : null}
      </div>
      {decision}
      <h1 className={styles.title}>{str(portfolio.title)}</h1>
      {place ? <p className={styles.place}>{place}</p> : null}
    </header>
  );
}

export type SideActions = {
  primary: "publish" | "approve" | "showcase" | "sahibinden" | null;
  primaryDisabled: boolean;
  primaryTitle: string | null;
  onPrimary: () => void;
  showcaseOpen: boolean;
  showcaseReason: string | null;
  onShowcase: () => void;
  onAddCaller: () => void;
  onAppointment: () => void;
  onMatches: () => void;
  onEdit: () => void;
  onMedia?: () => void;
  publicationLabel?: string | null;
  onPublication?: () => void;
  closingControl?: ReactNode;
  onSaved: () => void;
};

export function DetailSidePanel({ id, portfolio, canWrite, actions }: { id: string; portfolio: OfficeRecord; canWrite: boolean; actions: SideActions }) {
  const { copy, locale } = useCopy();
  const { office, officeId, notice, userId, isSuperAdmin } = useOffice();
  const role = roleOf(office);
  const row = portfolio as PortfolioRow;
  const rent = portfolioRent(row);
  const price = cardPrice(row);
  const amount = price.amount;
  const missingRaw = missingForNextStage(row);
  // API kapanış için next_stage "closed" gönderir; ortak yardımcı bunu "active" sayar. Yalnız detay panelinde düzeltilir.
  const nextStage = isRow(portfolio.completeness) ? str(portfolio.completeness.next_stage) : "";
  const baseMissing = missingRaw ? { ...missingRaw, stage: nextStage === "closed" || nextStage === "closing" ? "closing" as const : missingRaw.stage } : null;
  // Kapanış evrakları completeness özetinde yok; aktif portföyde kapanış kuralları ayrıca okunur.
  const closingDocs = useRemote(detailStatus(portfolio) === "active" ? "portfolios/" + id + "/compliance-requirements?stage=" + (str(portfolio.type) === "rent" ? "close_rent" : "close_sale") : "");
  const missingDocs = detailStatus(portfolio) === "active" ? missingClosingDocuments(closingDocs.data) : [];
  const missingLabels = [...(baseMissing?.labels ?? []), ...missingDocs.filter((label) => !(baseMissing?.labels ?? []).includes(label))];
  const missing = missingLabels.length > 0 ? { stage: missingDocs.length > 0 && !baseMissing ? "closing" as const : baseMissing?.stage ?? "closing" as const, labels: missingLabels } : null;
  const own = isSuperAdmin || isPortfolioCreator(portfolio, userId) === true;
  const manager = isSuperAdmin || isManager(role);
  const status = str(portfolio.status);
  const editable = detailEditable(portfolio, canWrite);
  const shareAllowed = canShareShowcase(portfolio, userId, isSuperAdmin, { role, officeId });
  const [listingBusy, setListingBusy] = useState(false);
  const [reassign, setReassign] = useState(false);
  const [remove, setRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const listing = listingButton(listingView(portfolio));
  const showListing = status === "active" && (own || manager) && actions.primary !== "showcase";
  const contact = isRow(portfolio.contact) ? portfolio.contact : null;
  const masked = contact !== null && yes(contact.is_masked);
  const creator = isRow(portfolio.creator) ? portfolio.creator : null;
  const priceLabel = price.caption === "realizedSale" ? "Gerçekleşen satış bedeli" : price.caption === "realizedRent" ? "Gerçekleşen kira bedeli" : rent ? copy.rentPrice : copy.salePrice;

  async function toggleListing() {
    if (listingBusy) return;
    setListingBusy(true);
    try {
      const payload = await officeCall("portfolios/" + id + "/" + listing.action, officeId, { method: "POST", body: {} });
      notice(typeof payload.message === "string" ? payload.message : "Kaydedildi.");
      actions.onSaved();
    } catch (error) {
      notice("Hata: " + (error instanceof Error ? error.message : "İşlem tamamlanamadı."));
    } finally {
      setListingBusy(false);
    }
  }

  async function deletePortfolio() {
    setRemoving(true);
    try {
      await officeCall("portfolios/" + id, officeId, { method: "DELETE" });
      notice(copy.removed);
      window.location.href = withLang("/portal/office/portfolios", locale);
    } catch (error) {
      notice("Hata: " + (error instanceof Error ? error.message : "İşlem tamamlanamadı."));
      setRemoving(false);
    }
  }

  const publishRequest = Boolean(actions.publicationLabel && actions.onPublication);
  const primaryLabel = actions.primary === "approve" ? copy.approve : publishRequest ? actions.publicationLabel ?? null : actions.primary === "sahibinden" ? copy.sahibinden : actions.primary === "publish" ? copy.publish : null;

  return (
    <div className={styles.sideStack}>
      <section className={styles.priceCard} aria-label={priceLabel} data-detail="side-price">
        <div className={styles.priceLabel}>{priceLabel}</div>
        <div className={styles.priceValue}>{amount == null ? "—" : moneyText(amount, portfolio.currency) + (rent && !price.caption ? copy.perMonth : "")}</div>
        {missing ? (
          <p className={styles.missingNote} data-detail="missing">
            {missing.stage === "active" ? copy.missingActive : copy.missingClosing}: {missing.labels.join(", ")}
          </p>
        ) : null}
        <div className={styles.sideActions}>
          {primaryLabel ? (
            <Button fullWidth size="lg" leftIcon={<Rocket size={18} aria-hidden="true" />} disabled={actions.primaryDisabled} title={actions.primaryTitle ?? undefined} onClick={publishRequest && actions.primary !== "approve" ? actions.onPublication : actions.onPrimary}>{primaryLabel}</Button>
          ) : null}
          {publishRequest && actions.primary === "sahibinden" ? <Button fullWidth variant="secondary" onClick={actions.onPrimary}>{copy.sahibinden}</Button> : null}
          {actions.closingControl ?? null}
          {showListing ? <Button fullWidth variant="secondary" loading={listingBusy} onClick={() => { void toggleListing(); }}>{listing.label}</Button> : null}
          <Button fullWidth size="lg" variant={primaryLabel ? "secondary" : "primary"} leftIcon={<PhoneCall size={18} aria-hidden="true" />} onClick={actions.onAddCaller}>{copy.addCaller}</Button>
          <Button fullWidth variant="secondary" leftIcon={<Calendar size={18} aria-hidden="true" />} onClick={actions.onAppointment}>{copy.appointment}</Button>
          {shareAllowed && actions.primary !== "showcase" ? (
            <Button fullWidth variant="secondary" leftIcon={<Share2 size={18} aria-hidden="true" />} disabled={!actions.showcaseOpen} title={actions.showcaseReason ?? undefined} onClick={actions.onShowcase}>{copy.showcase}</Button>
          ) : null}
          {actions.primary === "showcase" ? (
            <Button fullWidth variant="secondary" leftIcon={<Share2 size={18} aria-hidden="true" />} disabled={!actions.showcaseOpen} title={actions.showcaseReason ?? undefined} onClick={actions.onShowcase}>{copy.showcase}</Button>
          ) : null}
          {own || isSuperAdmin ? <Button fullWidth variant="secondary" leftIcon={<Handshake size={18} aria-hidden="true" />} onClick={actions.onMatches}>{copy.matches}</Button> : null}
          {editable ? (
            <div className={styles.sidePair}>
              <Button variant="secondary" leftIcon={<Pencil size={16} aria-hidden="true" />} onClick={actions.onEdit}>{copy.edit}</Button>
              <Button variant="secondary" leftIcon={<ImageIcon size={16} aria-hidden="true" />} onClick={() => { if (actions.onMedia) actions.onMedia(); else document.getElementById("detay-galeri")?.scrollIntoView({ block: "start", behavior: "smooth" }); }}>{copy.media}</Button>
            </div>
          ) : null}
          {manager ? <Button fullWidth variant="ghost" leftIcon={<ArrowRightLeft size={16} aria-hidden="true" />} onClick={() => setReassign(true)}>{copy.reassign}</Button> : null}
          {canDeleteRecords(role) ? <Button fullWidth variant="ghost" leftIcon={<Trash2 size={16} aria-hidden="true" />} onClick={() => setRemove(true)}>{copy.remove}</Button> : null}
        </div>
      </section>

      <section className={styles.personCard} id="detay-malik" data-detail="side-owner">
        <h2 className={styles.personTitle}>{copy.owner}</h2>
        {!contact ? <p className="glass-muted">{copy.ownerNone}</p> : (
          <div className={styles.personRow}>
            <span className={styles.avatar} aria-hidden="true">{(str(contact.first_name)[0] ?? "?").toLocaleUpperCase("tr-TR")}</span>
            <div>
              <strong>{masked ? [contact.first_name, contact.last_name].map((item) => str(item).charAt(0)).filter(Boolean).map((letter) => letter + ".").join(" ") : personName(contact) || "Kişi"}</strong>
              {!masked && str(contact.phone) ? <a href={"tel:" + str(contact.phone).replace(/[^\d+]/g, "")}>{str(contact.phone)}</a> : null}
              {!masked && str(contact.email) ? <a href={"mailto:" + str(contact.email)}>{str(contact.email)}</a> : null}
              {masked ? <small>{copy.ownerHidden}. {copy.ownerHiddenHint}</small> : null}
              {!masked && str(contact.id) ? <Link className={styles.personLink} href={withLang("/portal/office/contacts/" + str(contact.id), locale)}>{copy.contactCard}</Link> : null}
            </div>
          </div>
        )}
      </section>

      {creator ? (
        <section className={styles.personCard} data-detail="side-consultant" data-emphasis={masked ? "true" : undefined}>
          <h2 className={styles.personTitle}>{copy.consultant}</h2>
          <div className={styles.personRow}>
            <span className={styles.avatar} aria-hidden="true">{(str(creator.first_name)[0] ?? "?").toLocaleUpperCase("tr-TR")}</span>
            <div>
              <strong>{personName(creator)}</strong>
              {str(creator.phone) ? <a href={"tel:" + str(creator.phone).replace(/[^\d+]/g, "")}>{str(creator.phone)}</a> : <small>{copy.consultantRole}</small>}
              {masked ? <small>{copy.consultantHint}</small> : null}
            </div>
          </div>
        </section>
      ) : null}

      {reassign ? <ReassignDialog id={id} portfolio={portfolio} onClose={() => setReassign(false)} onSaved={() => { setReassign(false); actions.onSaved(); }} /> : null}
      {remove ? (
        <Modal open onClose={() => setRemove(false)} dismissible={!removing} title={copy.remove} footer={<><Button variant="secondary" disabled={removing} onClick={() => setRemove(false)}>{copy.cancel}</Button><Button variant="danger" loading={removing} onClick={() => { void deletePortfolio(); }}>{copy.remove}</Button></>}>
          <p>{copy.removeAsk}</p>
        </Modal>
      ) : null}
    </div>
  );
}

function ReassignDialog({ id, portfolio, onClose, onSaved }: { id: string; portfolio: OfficeRecord; onClose: () => void; onSaved: () => void }) {
  const { copy } = useCopy();
  const { officeId, notice } = useOffice();
  const team = useRemote("team");
  const [picked, setPicked] = useState("");
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const current = portfolioCreatorId(portfolio);
  const people = advisorsFromTeam(team.data).filter((item) => String(item.id) !== current);
  const target = people.find((item) => String(item.id) === picked);
  async function save() {
    if (!target) { setAsked(true); return; }
    setBusy(true);
    try {
      await officeCall("portfolios/" + id + "/reassign", officeId, { method: "PUT", body: { user_id: target.id } });
      notice(copy.reassignDone);
      onSaved();
    } catch (error) {
      notice("Hata: " + (error instanceof Error ? error.message : "İşlem tamamlanamadı."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} dismissible={!busy} title={copy.reassignTitle} subtitle={str(portfolio.title)} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{copy.cancel}</Button><Button loading={busy} onClick={() => { void save(); }}>{copy.reassign}</Button></>}>
      <SearchableSelect label={copy.consultant} required value={picked} onChange={setPicked} options={people.map((item) => ({ value: String(item.id), label: item.name }))} placeholder={copy.reassignPick} error={asked && !target ? missingFieldsMessage([copy.consultant]) : undefined} disabled={team.loading || busy} />
      {team.error ? <RemoteState remote={team} empty="" isEmpty={false} /> : null}
    </Modal>
  );
}

/** Telefonda altta sabit fiyat ve işlem çubuğu; gövdeye taşınır ki kart kırpması etkilemesin. */
export function DetailMobileBar({ portfolio, canAddCaller, onAddCaller, onAppointment }: { portfolio: OfficeRecord; canAddCaller: boolean; onAddCaller: () => void; onAppointment: () => void }) {
  const { copy } = useCopy();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const row = portfolio as PortfolioRow;
  const rent = portfolioRent(row);
  const price = cardPrice(row);
  const label = price.caption ? "Gerçekleşen bedel" : rent ? copy.rentPrice : copy.salePrice;
  return createPortal(
    <div className={styles.mobileBar} data-detail="mobile-bar">
      <div className={styles.mobilePrice}>
        <span>{label}</span>
        <strong>{price.amount == null ? "—" : moneyText(price.amount, portfolio.currency) + (rent && !price.caption ? copy.perMonth : "")}</strong>
      </div>
      {canAddCaller ? <Button leftIcon={<PhoneCall size={16} aria-hidden="true" />} onClick={onAddCaller}>{copy.addCaller.replace(" ekle", "")}</Button> : null}
      <Button variant="secondary" leftIcon={<Calendar size={16} aria-hidden="true" />} onClick={onAppointment}>{copy.appointment.replace(" al", "")}</Button>
    </div>,
    document.body,
  );
}

export type AppointmentContact = { id: string; name: string } | null;

/** Reonix'teki gibi portföye bağlı randevu: kişi, tarih, saat ve not. */
/** gg.aa.yyyy -> yyyy-aa-gg; gecersizse bos doner. */
export function trDateToIso(value: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value.trim());
  if (!m) return "";
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? m[3] + "-" + m[2] + "-" + m[1] : "";
}

export function AppointmentDialog({ id, portfolio, contact, onClose, onSaved }: { id: string; portfolio: OfficeRecord; contact: AppointmentContact; onClose: () => void; onSaved: () => void }) {
  const { copy } = useCopy();
  const { officeId, notice } = useOffice();
  const contacts = useRemote("contacts?limit=100");
  const [picked, setPicked] = useState(contact?.id ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const options = contactOptions(contacts.data).map((item) => ({ value: item.id, label: item.label }));
  if (contact && !options.some((item) => item.value === contact.id)) options.unshift({ value: contact.id, label: contact.name });
  const iso = trDateToIso(date);
  const missing = [picked ? "" : copy.contact, iso ? "" : copy.date, time ? "" : copy.time].filter(Boolean);
  async function save() {
    setAsked(true);
    if (missing.length > 0 || busy) return;
    setBusy(true);
    const person = options.find((item) => item.value === picked)?.label.split(" · ")[0] ?? "";
    try {
      await officeCall("appointments", officeId, { method: "POST", body: {
        portfolio_id: Number(id), contact_id: Number(picked), title: (person ? person + " - " : "") + str(portfolio.title),
        starts_at: iso + "T" + time + ":00", status: "planned", ...(note.trim() ? { description: note.trim() } : {}),
      } });
      notice(copy.appointmentSaved);
      onSaved();
      onClose();
    } catch (error) {
      notice("Hata: " + (error instanceof Error ? error.message : "İşlem tamamlanamadı."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} dismissible={!busy} title={copy.appointmentTitle} subtitle={str(portfolio.title)} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{copy.cancel}</Button><Button loading={busy} onClick={() => { void save(); }}>{copy.save}</Button></>}>
      <div className={styles.dialogForm}>
        <SearchableSelect label={copy.contact + " *"} value={picked} onChange={setPicked} options={options} placeholder={copy.contactPick} disabled={contacts.loading || busy} error={asked && !picked ? missingFieldsMessage([copy.contact]) : undefined} />
        <div className={styles.sidePair}>
          <Input label={copy.date + " *"} type="text" inputMode="numeric" placeholder="gg.aa.yyyy" autoComplete="off" maxLength={10} value={date} onChange={(event) => setDate(event.target.value)} error={asked && !iso ? (date.trim() ? copy.dateInvalid : missingFieldsMessage([copy.date])) : undefined} />
          <Input label={copy.time + " *"} type="time" value={time} onChange={(event) => setTime(event.target.value)} error={asked && !time ? missingFieldsMessage([copy.time]) : undefined} />
        </div>
        <Textarea label={copy.note} value={note} rows={3} maxLength={1000} onChange={(event) => setNote(event.target.value)} />
      </div>
    </Modal>
  );
}
