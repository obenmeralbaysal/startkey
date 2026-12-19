export const SITE_TITLE_BRAND = "Startkey Türkiye";

/**
 * Document titles use the Turkish homepage form: "Startkey Türkiye | Page".
 * A title that already starts with the site name is left as it is.
 * Turkish titles that are a bare heading stay bare. English and German bare
 * headings, and any title that is only "| Page", gain the site name.
 */
export function withSiteDocumentTitle(title: string, locale: string): string {
  const trimmed = title.trim();
  if (trimmed === "" || trimmed.startsWith(SITE_TITLE_BRAND)) return trimmed;
  if (trimmed.startsWith("|")) return `${SITE_TITLE_BRAND} ${trimmed}`;
  if (locale === "en" || locale === "de") return `${SITE_TITLE_BRAND} | ${trimmed}`;
  return trimmed;
}
