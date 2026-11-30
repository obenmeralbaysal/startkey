import { networkHref, networkLang, NETWORK_MENU, networkRole } from "./portal-network.ts";
import type { Locale } from "./locales.ts";

export const CONTENT_PATH = "/portal/desk/icerik";

export const CONTENT_TABS = ["pages", "news", "announcement", "blog"] as const;

export type ContentTab = (typeof CONTENT_TABS)[number];

export function contentHref(tab: ContentTab = "pages", lang?: string | null): string {
  const locale = networkLang(lang);
  const path = tab === "pages" ? CONTENT_PATH : `${CONTENT_PATH}/${tab}`;
  return `${path}?lang=${locale}`;
}

export function tabFromParts(parts: readonly string[]): ContentTab {
  const head = parts[0] ?? "pages";
  return (CONTENT_TABS as readonly string[]).includes(head) ? (head as ContentTab) : "pages";
}

export function articleType(tab: ContentTab): "news" | "announcement" | "blog" | null {
  return tab === "pages" ? null : tab;
}

/** Short locale date for the İçerik table. Missing or invalid values render as an em dash. */
export function formatContentUpdatedAt(value: string | null | undefined, lang: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const locale = lang === "en" ? "en-GB" : lang === "de" ? "de-DE" : "tr-TR";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function canReadContent(user: unknown): boolean {
  const record = asRecord(user);
  if (!record) return false;
  if (record.is_admin === true) return true;
  const role = networkRole(record);
  return role === "franchise_admin" || role === "franchise_staff";
}

export function canWriteContent(user: unknown): boolean {
  const record = asRecord(user);
  if (!record) return false;
  if (record.is_admin === true) return true;
  return networkRole(record) === "franchise_admin";
}

/** Extra HQ link kept out of NETWORK_MENU so the existing three-item chrome tests stay stable. */
export function contentNavItem(lang: string | null | undefined, currentPath: string): {
  href: string;
  section: "icerik";
} {
  return {
    href: contentHref("pages", lang),
    section: "icerik",
  };
}

export function isContentPath(pathname: string): boolean {
  return pathname === CONTENT_PATH || pathname.startsWith(`${CONTENT_PATH}/`);
}

export function networkAndContentHrefs(lang: string | null | undefined): string[] {
  const locale = networkLang(lang);
  return [
    ...NETWORK_MENU.map((item) => networkHref(item.section, { lang: locale })),
    contentHref("pages", locale),
  ];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const nested = record.data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const user = (nested as Record<string, unknown>).user;
    if (user && typeof user === "object" && !Array.isArray(user)) return user as Record<string, unknown>;
    return nested as Record<string, unknown>;
  }
  const user = record.user;
  if (user && typeof user === "object" && !Array.isArray(user)) return user as Record<string, unknown>;
  return record;
}
