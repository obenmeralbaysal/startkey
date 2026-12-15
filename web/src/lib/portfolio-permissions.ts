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

/** False only when the creator is known and is not the current user. */
export function canShareShowcase(row: Record<string, unknown>, userId: number | null | undefined): boolean {
  return isPortfolioCreator(row, userId) !== false;
}

/** True for an admin, an unknown creator, or the creator. False only for a known non-creator who is not an admin. */
export function canClosePortfolio(row: Record<string, unknown>, userId: number | null | undefined, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  return isPortfolioCreator(row, userId) !== false;
}
