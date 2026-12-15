/** Creator checks for showcase share and portfolio close. They do not call the API. */

export const SHOWCASE_DENIED = "Vitrin bağlantısı oluşturma yetkiniz yok.";

function positiveId(value: unknown): string | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return String(value);
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return value;
  return null;
}

/** Reads created_by, then creator.id. Only positive integer ids. */
export function portfolioCreatorId(row: Record<string, unknown>): string | null {
  const direct = positiveId(row.created_by);
  if (direct) return direct;
  const creator = row.creator;
  if (creator && typeof creator === "object" && !Array.isArray(creator)) {
    return positiveId((creator as Record<string, unknown>).id);
  }
  return null;
}

/** Null when the creator or the current user id is unknown. */
export function isPortfolioCreator(row: Record<string, unknown>, userId: number | null | undefined): boolean | null {
  const creator = portfolioCreatorId(row);
  if (creator == null || userId == null || !Number.isInteger(userId) || userId <= 0) return null;
  return creator === String(userId);
}

export type PortfolioViewer = {
  role?: string | null;
  officeId?: number | null;
};

/** Owner of the selected office, unless the listing names a different office. */
function isListingOfficeOwner(row: Record<string, unknown>, viewer: PortfolioViewer | null | undefined): boolean {
  if (viewer?.role !== "owner") return false;
  const listingOffice = positiveId(row.office_id);
  const officeId = viewer.officeId;
  const currentOffice = typeof officeId === "number" && Number.isInteger(officeId) && officeId > 0 ? String(officeId) : null;
  if (listingOffice != null && currentOffice != null && listingOffice !== currentOffice) return false;
  return true;
}

/** Admin, creator, unknown creator, or an owner of the listing's office. */
function mayActOnPortfolio(
  row: Record<string, unknown>,
  userId: number | null | undefined,
  isAdmin: boolean,
  viewer?: PortfolioViewer | null,
): boolean {
  if (isAdmin) return true;
  if (isPortfolioCreator(row, userId) !== false) return true;
  return isListingOfficeOwner(row, viewer);
}

/** Admin, creator, unknown creator, or an owner of the listing's office. */
export function canShareShowcase(
  row: Record<string, unknown>,
  userId: number | null | undefined,
  isAdmin = false,
  viewer?: PortfolioViewer | null,
): boolean {
  return mayActOnPortfolio(row, userId, isAdmin, viewer);
}

/** Admin, creator, unknown creator, or an owner of the listing's office. */
export function canClosePortfolio(
  row: Record<string, unknown>,
  userId: number | null | undefined,
  isAdmin: boolean,
  viewer?: PortfolioViewer | null,
): boolean {
  return mayActOnPortfolio(row, userId, isAdmin, viewer);
}
