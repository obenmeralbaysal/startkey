"use client";

import { ArrowRightLeft, Bell, CalendarDays, Copy, Ellipsis, Eye, Image as ImageIcon, MapPin, Navigation, Pencil, PhoneCall, Share2, TriangleAlert, User, UserRound } from "lucide-react";
import Link from "next/link";
import type { DragEvent } from "react";

import { isWatermarkedImage, portfolioMedia, WatermarkBadge } from "@/components/portal/office/watermark";
import { Button, ButtonLink, IconButton, Menu, StatusBadge, type BadgeTone } from "@/components/portal/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { fill, PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { listingView } from "@/lib/listing-publish";
import type { Locale } from "@/lib/locales";
import {
  activationErrorLabels, cardCategory, cardDirections, cardOwner, cardPhotos, cardPlace, cardPrice, cardRights, countOf, daysOnMarket, eidsLeft, ERRORS_SHOWN, missingForNextStage, portfolioStage, sahibindenNo,
  type CardViewer,
} from "@/lib/portfolio-card";
import { awaitsRenewalApproval, PORTFOLIO_STAGES, portfolioCode, portfolioConsultant, portfolioRent, portfolioTab, portfolioTitle, waitingBadge, type PortfolioRow, type PortfolioStage, type PortfolioTab } from "@/lib/portfolio-list";
import { withLang } from "@/lib/portal-ux";
import { exemptListBadge } from "@/lib/publish-decision";

import styles from "./portfolio-list.module.css";

export type CardAction = "photos" | "missing" | "caller" | "matches" | "reassign" | "share" | "clone" | "revision" | "listing" | "approve";

export type CardHandlers = {
  viewer: CardViewer;
  locale: Locale;
  now: number;
  busy: boolean;
  onAction: (action: CardAction, row: PortfolioRow) => void;
  onStage: (row: PortfolioRow, stage: PortfolioStage) => void;
};

const TAB_TONE: Record<PortfolioTab, BadgeTone> = { all: "neutral", active: "success", pending: "warning", waiting: "warning", draft: "navy", revision: "primary", closed: "neutral" };
const EIDS_TONE = { healthy: "success", warning: "warning", critical: "primary", expired: "neutral" } as const;

export const stageLabels = (locale: Locale): Record<PortfolioStage, string> => {
  const tabs = PORTAL_UX_COPY[locale].listings.tabs;
  return { prospect: tabs.draft, active: tabs.active, closed: tabs.closed };
};

export function cardMoney(row: PortfolioRow, amount: number | null, locale: Locale): string {
  if (amount == null) return "";
  const currency = typeof row.currency === "string" && /^[A-Z]{3}$/.test(row.currency) ? row.currency : "TRY";
  const text = new Intl.NumberFormat(locale === "en" ? "en-GB" : locale === "de" ? "de-DE" : "tr-TR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  return portfolioRent(row) ? text + PORTAL_UX_COPY[locale].listings.priceMonth : text;
}

function Cover({ row, small, handlers }: { row: PortfolioRow; small?: boolean; handlers: CardHandlers }) {
  const copy = PORTFOLIO_LIST_COPY[handlers.locale];
  const photos = cardPhotos(portfolioMedia(row));
  const first = photos[0];
  const className = small ? styles.coverSmall : styles.cover;
  if (!first) return <span className={className} data-empty=""><ImageIcon size={small ? 18 : 24} aria-hidden="true" />{small ? null : <span>{copy.noPhoto}</span>}</span>;
  return (
    <button type="button" className={className} aria-label={`${copy.openPhotos}: ${portfolioTitle(row)} (${photos.length})`} onClick={() => handlers.onAction("photos", row)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={first.url} loading="lazy" draggable={false} />
      {small ? null : <span className={styles.photoCount}><ImageIcon size={12} aria-hidden="true" />{photos.length}</span>}
      {small ? null : <WatermarkBadge flagged={isWatermarkedImage(first.source)} />}
    </button>
  );
}

function Badges({ row, handlers, small }: { row: PortfolioRow; handlers: CardHandlers; small?: boolean }) {
  const { locale, now } = handlers;
  const copy = PORTFOLIO_LIST_COPY[locale];
  const tabs = PORTAL_UX_COPY[locale].listings.tabs;
  const tab = portfolioTab(row.status ?? row.state);
  const stage = portfolioStage(row);
  const eids = eidsLeft(row, now);
  const web = listingView(row);
  const wait = waitingBadge(row);
  const source = sahibindenNo(row);
  const days = daysOnMarket(row, now);
  return (
    <div className={styles.badges}>
      <StatusBadge tone={TAB_TONE[tab ?? "all"]}>{tab ? tabs[tab] : String(row.status ?? "")}</StatusBadge>
      {awaitsRenewalApproval(row) ? <StatusBadge tone="warning">{tabs.pending}</StatusBadge> : null}
      {wait && tab !== "closed" && activationErrorLabels(row).length === 0 ? <StatusBadge tone="warning">{wait}</StatusBadge> : null}
      {exemptListBadge(row) ? <StatusBadge tone="navy">{copy.exempt}</StatusBadge> : null}
      {eids && stage !== "closed" ? <StatusBadge tone={EIDS_TONE[eids.tone]}>{fill(copy.eids[eids.tone], { days: eids.days })}</StatusBadge> : null}
      {small ? null : (
        <>
          {stage === "active" ? <StatusBadge tone={web === "live" ? "success" : web === "pending" ? "warning" : "neutral"}>{web === "live" ? copy.live : web === "pending" ? copy.livePending : copy.notLive}</StatusBadge> : null}
          {stage === "closed" ? null : <StatusBadge>{fill(stage === "active" ? copy.activeFor : copy.savedFor, { days })}</StatusBadge>}
          {source ? <StatusBadge tone="neutral">Sahibinden #{source}</StatusBadge> : null}
        </>
      )}
    </div>
  );
}

function StageSelect({ row, handlers }: { row: PortfolioRow; handlers: CardHandlers }) {
  const labels = stageLabels(handlers.locale);
  const stage = portfolioStage(row);
  return (
    <select
      data-ui=""
      className={styles.stageSelect}
      data-stage={stage}
      aria-label={`${PORTFOLIO_LIST_COPY[handlers.locale].stage}: ${portfolioTitle(row)}`}
      value={stage}
      disabled={handlers.busy}
      onChange={(event) => {
        const next = PORTFOLIO_STAGES.find((item) => item === event.target.value);
        if (next) handlers.onStage(row, next);
      }}
    >
      {PORTFOLIO_STAGES.map((item) => <option key={item} value={item}>{labels[item]}</option>)}
    </select>
  );
}

export function PortfolioCard({ row, handlers }: { row: PortfolioRow; handlers: CardHandlers }) {
  const { locale, viewer, busy, onAction } = handlers;
  const copy = PORTFOLIO_LIST_COPY[locale];
  const base = PORTAL_UX_COPY[locale].listings;
  const id = String(row.id ?? "");
  const title = portfolioTitle(row);
  const href = withLang(`/portal/office/portfolios/${id}`, locale);
  const rights = cardRights(row, viewer);
  const stage = portfolioStage(row);
  const price = cardPrice(row);
  const missing = missingForNextStage(row);
  const errors = activationErrorLabels(row);
  const matches = rights.own ? countOf(row.office_demand_matches_count) : 0;
  const seekers = countOf(row.seekers_count);
  const visits = countOf(row.appointments_count);
  const owner = cardOwner(row);
  const consultant = portfolioConsultant(row);
  const place = cardPlace(row);
  const category = cardCategory(row);
  const directions = cardDirections(row);
  const reason = String(row.status) === "revisions_requested" && typeof row.rejection_reason === "string" ? row.rejection_reason.trim() : "";
  const view = listingView(row);
  return (
    <article className={styles.card} data-stage={stage} data-portfolio={id}>
      <Cover row={row} handlers={handlers} />
      <div className={styles.main}>
        <p className={styles.top}>
          <span className={styles.code}>{portfolioCode(row)}</span>
          <StatusBadge tone={portfolioRent(row) ? "navy" : "primary"}>{portfolioRent(row) ? copy.rent : copy.sale}</StatusBadge>
          {category ? <span className={styles.category}>{category}</span> : null}
        </p>
        <h2 className={styles.title}><Link href={href}>{title}</Link></h2>
        <div className={styles.priceRow}>
          <strong className={styles.price}>{cardMoney(row, price.amount, locale)}</strong>
          {price.caption ? <span className={styles.caption}>{copy.captions[price.caption]}</span> : null}
        </div>
        <Badges row={row} handlers={handlers} />
        <ul className={styles.facts}>
          {place ? <li><MapPin size={14} aria-hidden="true" />{place}</li> : null}
          {owner ? <li><User size={14} aria-hidden="true" /><span className="ux-sr">{copy.owner}: </span>{owner}</li> : null}
          {consultant && !(rights.own && !viewer.isSuperAdmin) ? <li><UserRound size={14} aria-hidden="true" /><span className="ux-sr">{copy.consultant}: </span>{consultant}</li> : null}
        </ul>
        {matches > 0 || missing ? (
          <div className={styles.links}>
            {matches > 0 ? <button type="button" onClick={() => onAction("matches", row)}><Bell size={14} aria-hidden="true" />{fill(copy.matches, { count: matches })}</button> : null}
            {missing ? <button type="button" data-tone="warning" onClick={() => onAction("missing", row)}><TriangleAlert size={14} aria-hidden="true" /><span>{fill(missing.stage === "closing" ? copy.missingClosing : copy.missingActive, { fields: missing.labels.join(", ") })}</span></button> : null}
          </div>
        ) : null}
        {reason ? (
          <div className={styles.note}>
            <p><strong>{copy.revision}:</strong> {reason}</p>
            {rights.edit ? <ButtonLink variant="secondary" size="sm" href={`${href}#detay-bilgiler`}>{copy.fix}</ButtonLink> : null}
          </div>
        ) : null}
        {errors.length > 0 ? (
          <div className={styles.note}>
            <p><strong>{copy.incomplete}</strong></p>
            <ul>
              {errors.slice(0, ERRORS_SHOWN).map((label) => <li key={label}>{label}</li>)}
              {errors.length > ERRORS_SHOWN ? <li>{fill(copy.moreErrors, { count: errors.length - ERRORS_SHOWN })}</li> : null}
            </ul>
            {rights.edit ? <ButtonLink variant="secondary" size="sm" href={`${href}#detay-bilgiler`}>{copy.complete}</ButtonLink> : null}
          </div>
        ) : null}
      </div>
      <div className={styles.side}>
        {rights.approve ? (
          <div className={styles.review}>
            <Button size="sm" disabled={busy} onClick={() => onAction("approve", row)}>{base.approve}</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => onAction("revision", row)}>{base.requestRevision}</Button>
          </div>
        ) : null}
        {rights.closing === "review" ? <ButtonLink variant="secondary" size="sm" href={`${href}#detay-yonetim`}>{copy.closingReview}</ButtonLink> : null}
        {rights.closing === "wait" ? <StatusBadge tone="warning">{copy.closingWait}</StatusBadge> : null}
        {rights.stage || (rights.own && row.status === "active") ? (
          <div className={styles.review}>
            {rights.stage ? <StageSelect row={row} handlers={handlers} /> : null}
            {rights.own && row.status === "active" ? <Button size="sm" variant="secondary" disabled={busy} onClick={() => onAction("listing", row)}>{view === "live" ? copy.unpublish : view === "pending" ? copy.withdraw : copy.publish}</Button> : null}
          </div>
        ) : null}
        <div className={styles.actions}>
          {rights.edit ? (
            <Button variant="secondary" size="sm" className={styles.callerButton} leftIcon={<PhoneCall size={16} aria-hidden="true" />} onClick={() => onAction("caller", row)} aria-label={`${copy.caller}: ${title}${seekers > 0 ? ` (${seekers})` : ""}`}>
              {copy.callers}{seekers > 0 ? ` (${seekers})` : ""}
            </Button>
          ) : seekers > 0 ? <span className={styles.callerCount}><PhoneCall size={16} aria-hidden="true" />{copy.callers} ({seekers})</span> : null}
          {rights.share ? <IconButton label={copy.share} variant="secondary" disabled={busy} onClick={() => onAction("share", row)}><Share2 size={18} aria-hidden="true" /></IconButton> : null}
          {directions ? <a className={styles.iconLink} href={directions} target="_blank" rel="noopener noreferrer" aria-label={copy.directions} title={copy.directions}><Navigation size={18} aria-hidden="true" /></a> : null}
          <Link className={styles.iconLink} href={`${href}#detay-randevular`} aria-label={visits > 0 ? `${copy.visits} (${visits})` : copy.visits} title={copy.visits}>
            <CalendarDays size={18} aria-hidden="true" />
            {visits > 0 ? <span className={styles.bubble} aria-hidden="true">{visits}</span> : null}
          </Link>
          <Link className={styles.iconLink} href={href} aria-label={`${copy.open}: ${title}`} title={copy.open}><Eye size={18} aria-hidden="true" /></Link>
          {rights.edit ? <Link className={styles.iconLink} href={`${href}#detay-bilgiler`} aria-label={`${copy.edit}: ${title}`} title={copy.edit}><Pencil size={18} aria-hidden="true" /></Link> : null}
          <Menu
            label={copy.more}
            iconOnly
            icon={<Ellipsis size={18} aria-hidden="true" />}
            items={[
              { id: "clone", label: copy.clone, icon: <Copy size={16} aria-hidden="true" />, onSelect: () => onAction("clone", row) },
              ...(rights.reassign ? [{ id: "reassign", label: copy.reassign, icon: <ArrowRightLeft size={16} aria-hidden="true" />, onSelect: () => onAction("reassign", row) }] : []),
            ]}
          />
        </div>
      </div>
    </article>
  );
}

/** Narrow card for the board columns. */
export function BoardCard({ row, handlers, dragging, onDragStart, onDragEnd }: { row: PortfolioRow; handlers: CardHandlers; dragging: boolean; onDragStart: (event: DragEvent) => void; onDragEnd: () => void }) {
  const { locale, viewer, onAction } = handlers;
  const copy = PORTFOLIO_LIST_COPY[locale];
  const id = String(row.id ?? "");
  const rights = cardRights(row, viewer);
  const price = cardPrice(row);
  const missing = missingForNextStage(row);
  const category = cardCategory(row);
  return (
    <article className={styles.boardCard} data-stage={portfolioStage(row)} data-dragging={dragging || undefined} draggable={rights.stage} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className={styles.boardHead}>
        <Cover row={row} small handlers={handlers} />
        <div className={styles.boardText}>
          <p className={styles.top}>
            <span className={styles.code}>{portfolioCode(row)}</span>
            <StatusBadge tone={portfolioRent(row) ? "navy" : "primary"}>{portfolioRent(row) ? copy.rent : copy.sale}</StatusBadge>
          </p>
          <h3 className={styles.title}><Link draggable={false} href={withLang(`/portal/office/portfolios/${id}`, locale)}>{portfolioTitle(row)}</Link></h3>
          {category ? <p className={styles.category}>{category}</p> : null}
        </div>
      </div>
      <strong className={styles.price}>{cardMoney(row, price.amount, locale)}</strong>
      {price.caption ? <span className={styles.caption}>{copy.captions[price.caption]}</span> : null}
      <Badges row={row} handlers={handlers} small />
      {cardPlace(row) ? <ul className={styles.facts}><li><MapPin size={14} aria-hidden="true" />{cardPlace(row)}</li></ul> : null}
      {missing ? <div className={styles.links}><button type="button" data-tone="warning" onClick={() => onAction("missing", row)}><TriangleAlert size={14} aria-hidden="true" /><span>{fill(missing.stage === "closing" ? copy.missingClosing : copy.missingActive, { fields: missing.labels.join(", ") })}</span></button></div> : null}
      {rights.stage ? <StageSelect row={row} handlers={handlers} /> : null}
    </article>
  );
}
