import { detailMedia, detailPin, directionsUrl, isRow, mapSearchUrl, personName, str, yes, type DetailMedia, type DetailRow } from "./portfolio-detail.ts";
import { portfolioRent, showApprovalActions, type PortfolioRow, type PortfolioStage } from "./portfolio-list.ts";
import { canShareShowcase, isPortfolioCreator } from "./portfolio-permissions.ts";

/** What one portfolio card shows and which actions it offers. Everything comes from the list row; nothing is fetched here. */

const DAY = 86_400_000;

function amount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function countOf(value: unknown): number {
  const number = amount(value);
  return number != null && number > 0 ? Math.floor(number) : 0;
}

/** A returned listing goes back to the stage it was sent from: closing papers keep it in Aktif. */
export function portfolioStage(row: PortfolioRow): PortfolioStage {
  const status = str(row.status);
  if (status === "closed") return "closed";
  if (status === "active" || status === "pending_closing_approval") return "active";
  if (status === "revisions_requested") {
    const stage = str(row.compliance_stage);
    if (stage) return stage.startsWith("clos") ? "active" : "prospect";
    const next = isRow(row.completeness) ? str(row.completeness.next_stage) : "";
    return row.pending_closing_payload || next === "closing" ? "active" : "prospect";
  }
  return "prospect";
}

export type PriceCaption = "realizedSale" | "realizedRent" | "listingOnly";

/** A closed listing shows what it really sold or rented for; without that figure it says so. */
export function cardPrice(row: PortfolioRow): { amount: number | null; caption: PriceCaption | null } {
  const listed = amount(row.price);
  if (str(row.status) !== "closed") return { amount: listed, caption: null };
  if (yes(row.price_is_realized) || row.price_source === "closing") {
    return { amount: amount(row.display_price) ?? amount(row.closing_price) ?? listed, caption: portfolioRent(row) ? "realizedRent" : "realizedSale" };
  }
  return { amount: amount(row.display_price) ?? listed, caption: "listingOnly" };
}

export type EidsTone = "healthy" | "warning" | "critical" | "expired";

/** Days left on the EİDS permission. Exempt listings and rows whose EİDS fields are hidden have none. */
export function eidsLeft(row: PortfolioRow, now: number): { tone: EidsTone; days: number } | null {
  if (row.eids_hidden === true || row.eids_status === "exempt") return null;
  const expires = str(row.eids_expires_at);
  const end = expires ? Date.parse(`${expires.slice(0, 10)}T00:00:00+03:00`) : Number.NaN;
  const today = Math.floor((now + 3 * 3_600_000) / DAY);
  const days = typeof row.remaining_days === "number" ? row.remaining_days : Number.isNaN(end) ? null : Math.floor((end + 3 * 3_600_000) / DAY) - today;
  if (row.eids_status === "expired" || row.eids_expired === true || (days != null && days < 0)) return { tone: "expired", days: 0 };
  if (days == null) return null;
  return { tone: days <= 7 ? "critical" : days <= 30 ? "warning" : "healthy", days };
}

export function daysOnMarket(row: PortfolioRow, now: number): number {
  if (typeof row.active_duration_days === "number") return Math.max(0, Math.floor(row.active_duration_days));
  const created = Date.parse(str(row.created_at));
  return Number.isNaN(created) ? 0 : Math.max(0, Math.floor((now - created) / DAY));
}

/** Names of the fields that still block the next stage. */
export function missingForNextStage(row: PortfolioRow): { stage: "active" | "closing"; labels: string[] } | null {
  const info = isRow(row.completeness) ? row.completeness : null;
  if (!info || info.is_ready !== false) return null;
  const labels = Array.isArray(info.missing_labels) ? info.missing_labels.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
  if (labels.length === 0) return null;
  return { stage: info.next_stage === "closing" ? "closing" : "active", labels };
}

export const ERRORS_SHOWN = 4;

export function activationErrorLabels(row: PortfolioRow): string[] {
  if (str(row.status) !== "incomplete_data" || !Array.isArray(row.activation_errors)) return [];
  return row.activation_errors
    .map((item: unknown) => (typeof item === "string" ? item : isRow(item) ? str(item.label) || str(item.message) : ""))
    .filter(Boolean);
}

/** The Sahibinden listing number, when the record came from there. */
export function sahibindenNo(row: PortfolioRow): string {
  return str(row.source_listing_id);
}

/** Reonix hides the owner of someone else's listing down to initials. */
export function cardOwner(row: PortfolioRow): string {
  const contact = isRow(row.contact) ? row.contact : null;
  if (!contact) return "";
  if (!yes(contact.is_masked)) return personName(contact);
  return [contact.first_name, contact.last_name].map((item) => str(item).charAt(0)).filter(Boolean).map((letter) => `${letter}.`).join(" ");
}

export function cardPlace(row: PortfolioRow): string {
  const parts = [["province", "city"], ["district"], ["neighborhood"]].map((keys) => {
    for (const key of keys) {
      const value = str(row[key]) || str(row[`${key}_name`]);
      if (value) return value;
    }
    return "";
  });
  return parts.filter(Boolean).join(" / ");
}

export function cardCategory(row: PortfolioRow): string {
  if (Array.isArray(row.category_breadcrumb)) return row.category_breadcrumb.map((item: unknown) => (typeof item === "string" ? item : "")).filter(Boolean).join(" › ");
  return isRow(row.category) ? str(row.category.name) : "";
}

/** Photos with the cover first. Videos and documents stay out of the card. */
export function cardPhotos(rows: readonly DetailRow[]): DetailMedia[] {
  const images = detailMedia(rows).filter((item) => item.kind === "image");
  const cover = images.findIndex((item) => item.cover);
  return cover > 0 ? [images[cover], ...images.slice(0, cover), ...images.slice(cover + 1)] : images;
}

/** Route to the pin, or a map search for the address when there is no pin. */
export function cardDirections(row: PortfolioRow): string {
  if (detailPin(row)) return directionsUrl(row);
  return cardPlace(row) ? mapSearchUrl(row) : "";
}

export type CardViewer = { role: string; userId: number | null; isSuperAdmin: boolean; officeId: number | null; canVerifyClosings: boolean };

export type CardRights = { own: boolean; edit: boolean; stage: boolean; share: boolean; reassign: boolean; approve: boolean; closing: "review" | "wait" | null };

const MANAGERS = new Set(["owner", "manager", "office_manager"]);
const SHARED_STATUS = new Set(["active", "prospect"]);

/** The server checks every one of these again; this only keeps dead buttons off the card. */
export function cardRights(row: PortfolioRow, viewer: CardViewer): CardRights {
  const own = viewer.isSuperAdmin || isPortfolioCreator(row, viewer.userId) === true;
  const manager = viewer.isSuperAdmin || MANAGERS.has(viewer.role);
  const status = str(row.status);
  const locked = status === "closed" || status === "pending_closing_approval";
  return {
    own,
    edit: own || manager,
    stage: own && !locked,
    share: SHARED_STATUS.has(status) && canShareShowcase(row, viewer.userId, viewer.isSuperAdmin, viewer),
    reassign: manager,
    approve: showApprovalActions(viewer.role, row),
    closing: status === "pending_closing_approval" ? (viewer.isSuperAdmin || viewer.role === "owner" || viewer.canVerifyClosings ? "review" : "wait") : null,
  };
}

export type MapPin = { id: string; title: string; latitude: number; longitude: number; stage: PortfolioStage; row: PortfolioRow };

export function mapPins(rows: readonly PortfolioRow[]): MapPin[] {
  return rows.flatMap((row) => {
    const pin = detailPin(row);
    const id = str(row.id);
    return pin && id ? [{ id, title: str(row.title) || `#${id}`, ...pin, stage: portfolioStage(row), row }] : [];
  });
}

/** «8,3 Mn ₺» for map pins, where the full price does not fit. */
export function shortPrice(value: number | null, currency: unknown): string {
  if (value == null) return "—";
  const code = typeof currency === "string" && /^[A-Z]{3}$/.test(currency) ? currency : "TRY";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: code, notation: "compact", maximumFractionDigits: 1 }).format(value);
}
