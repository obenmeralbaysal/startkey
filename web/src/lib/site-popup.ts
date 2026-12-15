/** Pages whose main content is a form. The site popup must not cover them. */
export const FORM_PAGE_KINDS = [
  "contact",
  "franchise",
  "consultant-application",
  "career",
  "appraisal",
  "training-detail",
] as const;

/**
 * Public form paths, including locale prefixes and the unprefixed URLs that
 * redirect onto them. Training entries are detail prefixes; the list URLs are not.
 */
const FORM_PAGE_PATHS = [
  "/iletisim",
  "/contact",
  "/kontakt",
  "/tr/iletisim",
  "/en/contact",
  "/en/iletisim",
  "/de/kontakt",
  "/de/iletisim",
  "/franchise-basvuru",
  "/franchise-form",
  "/tr/franchise-basvuru",
  "/en/franchise-form",
  "/en/franchise-basvuru",
  "/de/franchise-form",
  "/de/franchise-basvuru",
  "/danisman-basvuru",
  "/consultant-form",
  "/tr/danisman-basvuru",
  "/en/consultant-form",
  "/de/consultant-form",
  "/kariyer",
  "/careers",
  "/karriere",
  "/tr/kariyer",
  "/en/careers",
  "/de/karriere",
  "/ekspertiz-talebi",
  "/appraisal-request",
  "/gutachten-anfrage",
  "/tr/ekspertiz-talebi",
  "/en/appraisal-request",
  "/de/gutachten-anfrage",
];

const FORM_PAGE_PREFIXES = [
  "/egitim-detay",
  "/education-detail",
  "/tr/egitim-detay",
  "/en/education-detail",
  "/en/egitim-detay",
  "/de/education-detail",
  "/de/egitim-detay",
];

export function normalizePublicPath(pathname: string | null | undefined): string {
  if (!pathname) return "";
  const cut = pathname.split(/[?#]/, 1)[0] ?? "";
  const withSlash = cut.startsWith("/") ? cut : `/${cut}`;
  if (withSlash.length > 1 && withSlash.endsWith("/")) return withSlash.slice(0, -1);
  return withSlash;
}

export function isFormPageKind(kind: string | null | undefined): boolean {
  return kind != null && (FORM_PAGE_KINDS as readonly string[]).includes(kind);
}

export function isFormPagePath(pathname: string | null | undefined): boolean {
  const path = normalizePublicPath(pathname);
  if (path === "") return false;
  if (FORM_PAGE_PATHS.includes(path)) return true;
  return FORM_PAGE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Show the popup only when neither the API page kind nor the public path is a form.
 * A missing kind (homepage, or the marker not yet on the page) falls through to the path.
 */
export function shouldShowSitePopup(page: { kind?: string | null; pathname?: string | null }): boolean {
  if (isFormPageKind(page.kind)) return false;
  if (isFormPagePath(page.pathname)) return false;
  return true;
}
