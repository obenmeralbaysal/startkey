import type { HomepageContent, NavItem } from "../content/types.ts";
import { config } from "./config.ts";
import { HOMEPAGE_SECTION_KEYS, canonicalizeSections } from "./desk-website.ts";

export type CmsSlide = {
  image_media_id?: number;
  image_url?: string;
  title?: string;
  subtitle?: string;
  button_label?: string;
  button_url?: string;
  starts_at?: string | null;
  ends_at?: string | null;
  visible?: boolean;
};

export type CmsPopup = {
  id: number;
  title?: string;
  body?: string | null;
  image_url?: string | null;
  target?: string;
  target_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  version?: number;
};

export type CmsTeamMember = {
  id: number;
  full_name: string;
  title?: string | null;
  photo_url?: string | null;
  linkedin_url?: string | null;
};

export type CmsTeamGroup = {
  id: number;
  heading: string;
  members: CmsTeamMember[];
};

export type CmsTestimonial = {
  id: number;
  full_name: string;
  role_title?: string | null;
  body: string;
  photo_url?: string | null;
};

export type CmsSuccessEntry = {
  rank?: number | null;
  name: string;
  office?: string | null;
  metric?: string | null;
};

export type CmsSuccessList = {
  id: number;
  title: string;
  period_type?: string;
  period_year?: number;
  entries: CmsSuccessEntry[];
};

export type CmsDocument = {
  id: number;
  title: string;
  category_name?: string | null;
  document_date?: string | null;
  size?: number | null;
};

export type SiteCmsBundle = {
  settings: { blocks?: Record<string, unknown> } | null;
  popups: { items?: CmsPopup[] } | null;
  team: { items?: CmsTeamGroup[] } | null;
  testimonials: { items?: CmsTestimonial[] } | null;
  successLists: { items?: CmsSuccessList[] } | null;
  documents: { items?: CmsDocument[] } | null;
};

export const EMPTY_SITE_CMS: SiteCmsBundle = {
  settings: null,
  popups: null,
  team: null,
  testimonials: null,
  successLists: null,
  documents: null,
};

export const GA4_ID = /^G-[A-Z0-9]{4,12}$/;
export const GTM_ID = /^GTM-[A-Z0-9]{4,10}$/;
export const META_PIXEL_ID = /^[0-9]{6,20}$/;
export const CHAT_ID = /^[A-Za-z0-9_\-/]{1,80}$/;
export const WHATSAPP_ID = /^\+[1-9][0-9]{7,14}$/;

export type AnalyticsIds = {
  ga4_id?: string;
  gtm_id?: string;
  meta_pixel_id?: string;
  chat_provider?: "tawk" | "crisp" | "whatsapp";
  chat_id?: string;
};

export type HomeSectionPlan = { key: string; visible: boolean };

export const DEFAULT_HOME_ORDER = HOMEPAGE_SECTION_KEYS;

export type MergedHomepage = HomepageContent & {
  cmsSlides?: CmsSlide[];
  homeSections?: HomeSectionPlan[];
};

const LOCALES = new Set(["tr", "en", "de"]);

export async function fetchSiteCms(locale: string): Promise<SiteCmsBundle> {
  const safe = LOCALES.has(locale) ? locale : "tr";
  try {
    const response = await fetch(`${config.apiBaseUrl}/api/v1/site/cms?locale=${safe}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return { ...EMPTY_SITE_CMS };
    return normalizeCms(await response.json());
  } catch {
    return { ...EMPTY_SITE_CMS };
  }
}

export function mergeHomepage(content: HomepageContent, cms: SiteCmsBundle | null): MergedHomepage {
  const slides = liveSlides(readSlides(cms));
  const faqItems = readFaq(cms);
  const sections = readSections(cms);
  if (slides.length === 0 && faqItems.length === 0 && sections.length === 0) return content;

  const next = structuredClone(content) as MergedHomepage;
  if (slides.length > 0) next.cmsSlides = slides;
  if (faqItems.length > 0) {
    next.faq = {
      ...next.faq,
      items: faqItems.map((item, index) => ({
        headingId: `cms-faq-h-${index}`,
        collapseId: `cms-faq-c-${index}`,
        buttonClass: index === 0 ? "accordion-button" : "accordion-button collapsed",
        collapseClass: index === 0 ? "accordion-collapse collapse show" : "accordion-collapse collapse",
        expanded: index === 0,
        question: item.question,
        answerHtml: item.answer,
      })),
    };
  }
  if (sections.length > 0) next.homeSections = applySectionOrder([...DEFAULT_HOME_ORDER], sections);
  return next;
}

export function applySectionOrder(defaults: readonly string[], sections: HomeSectionPlan[]): HomeSectionPlan[] {
  const known = new Set(defaults);
  const seen = new Set<string>();
  const specified: HomeSectionPlan[] = [];
  for (const section of sections) {
    if (!known.has(section.key) || seen.has(section.key)) continue;
    seen.add(section.key);
    specified.push(section);
  }
  if (specified.length === 0) return defaults.map((key) => ({ key, visible: true }));
  const result = specified.map((section) => ({ key: section.key, visible: section.visible }));
  defaults.forEach((key, keyIndex) => {
    if (seen.has(key)) return;
    let insertAt = result.length;
    for (let index = 0; index < result.length; index += 1) {
      const current = result[index];
      if (!current) continue;
      const currentIndex = defaults.indexOf(current.key);
      if (currentIndex > keyIndex) {
        insertAt = index;
        break;
      }
    }
    result.splice(insertAt, 0, { key, visible: true });
  });
  return result;
}

export function mergeMeta(meta: HomepageContent["meta"], seo: SeoInput | null | undefined): HomepageContent["meta"] {
  if (!seo) return meta;
  const title = text(seo.title);
  const description = text(seo.description);
  const keywords = Array.isArray(seo.keywords) ? seo.keywords.map((item) => text(item)).filter(Boolean).join(",") : "";
  const image = text(seo.og_image_url);
  if (!title && !description && !keywords && !image) return meta;
  return {
    ...meta,
    title: title || meta.title,
    description: description || meta.description,
    keywords: keywords || meta.keywords,
    ogTitle: title || meta.ogTitle,
    ogDescription: description || meta.ogDescription,
    ogImage: image || meta.ogImage,
    twitterTitle: title || meta.twitterTitle,
    twitterDescription: description || meta.twitterDescription,
    twitterImage: image || meta.twitterImage,
  };
}

export function menuOrDefault(nav: NavItem[], header: unknown): NavItem[] {
  const items = menuItems(header);
  return items.length > 0 ? items : nav;
}

export function footerContactOrDefault(
  footer: HomepageContent["footer"],
  contact: ContactInput | null | undefined,
  social: SocialInput | null | undefined,
  about: FooterInput | null | undefined,
  menuFooter?: unknown,
  legal?: LegalInput | null,
  locale?: string,
): HomepageContent["footer"] {
  const description = text(about?.about);
  const copyright = text(about?.copyright);
  const map = safeUrl(contact?.map_url);
  const nextSocial = socialLinks(social);
  const columns = footerWidgets(menuFooter);
  const widgets = withLegalLinks(columns ?? footer.widgets, locale ?? "tr", legal);
  const widgetsChanged = widgets !== footer.widgets;
  if (!description && !copyright && !map && nextSocial.length === 0 && !widgetsChanged) return footer;
  return {
    ...footer,
    descriptionHtml: description || footer.descriptionHtml,
    copyrightHtml: copyright || footer.copyrightHtml,
    mapLink: map || footer.mapLink,
    social: nextSocial.length > 0 ? nextSocial : footer.social,
    widgets,
  };
}

export const LEGAL_PATHS: Record<"privacy" | "cookies", Record<"tr" | "en" | "de", string>> = {
  privacy: { tr: "/gizlilik-politikasi", en: "/en/privacy-policy", de: "/de/datenschutz" },
  cookies: { tr: "/cerez-politikasi", en: "/en/cookie-policy", de: "/de/cookie-richtlinie" },
};

const LEGAL_LINK_LABELS: Record<"privacy" | "cookies", Record<"tr" | "en" | "de", string>> = {
  privacy: { tr: "Gizlilik", en: "Privacy", de: "Datenschutz" },
  cookies: { tr: "Çerez", en: "Cookies", de: "Cookies" },
};

export function legalPageHtml(key: string, legal: LegalInput | null | undefined): string {
  if (!legal) return "";
  if (key === "kvkk") return legalTextToHtml(text(legal.kvkk));
  if (key === "terms") return legalTextToHtml(text(legal.terms));
  if (key === "privacy") return legalTextToHtml(text(legal.privacy));
  if (key === "cookies") return legalTextToHtml(text(legal.cookies));
  return "";
}

export function legalTextToHtml(raw: string): string {
  if (!raw) return "";
  if (/<[a-z!/][^>]*>/i.test(raw)) return raw;
  return raw
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export function analyticsTags(analytics: unknown): AnalyticsIds {
  const row = record(analytics);
  if (!row) return {};
  const ids: AnalyticsIds = {};
  const ga4 = text(row.ga4_id);
  const gtm = text(row.gtm_id);
  const pixel = text(row.meta_pixel_id);
  if (GA4_ID.test(ga4)) ids.ga4_id = ga4;
  if (GTM_ID.test(gtm)) ids.gtm_id = gtm;
  if (META_PIXEL_ID.test(pixel)) ids.meta_pixel_id = pixel;
  const provider = text(row.chat_provider);
  const chat = text(row.chat_id);
  if (provider === "tawk" || provider === "crisp") {
    if (CHAT_ID.test(chat)) {
      ids.chat_provider = provider;
      ids.chat_id = chat;
    }
  } else if (provider === "whatsapp" && WHATSAPP_ID.test(chat)) {
    ids.chat_provider = "whatsapp";
    ids.chat_id = chat;
  }
  return ids;
}

export function livePopups<T extends { starts_at?: string | null; ends_at?: string | null }>(
  popups: readonly T[] | null | undefined,
  now: Date,
): T[] {
  if (!popups) return [];
  return popups.filter((popup) => inWindow(popup.starts_at, popup.ends_at, now));
}

export function popupForgetKey(id: number, version: number): string {
  return `popup:${id}:${version}`;
}

export function popupSessionKey(id: number): string {
  return `popup-session:${id}`;
}

export function seoOf(cms: SiteCmsBundle | null): SeoInput | null {
  return record(block(cms, "seo")) as SeoInput | null;
}

export function menuHeaderOf(cms: SiteCmsBundle | null): unknown {
  const menus = record(block(cms, "menus"));
  return menus?.header ?? null;
}

export function menuFooterOf(cms: SiteCmsBundle | null): unknown {
  const menus = record(block(cms, "menus"));
  return menus?.footer ?? null;
}

export function contactOf(cms: SiteCmsBundle | null): ContactInput | null {
  return record(block(cms, "contact")) as ContactInput | null;
}

export function socialOf(cms: SiteCmsBundle | null): SocialInput | null {
  return record(block(cms, "social")) as SocialInput | null;
}

export function footerBlockOf(cms: SiteCmsBundle | null): FooterInput | null {
  return record(block(cms, "footer")) as FooterInput | null;
}

export function legalOf(cms: SiteCmsBundle | null): LegalInput | null {
  return record(block(cms, "legal")) as LegalInput | null;
}

export function analyticsOf(cms: SiteCmsBundle | null): unknown {
  return block(cms, "analytics");
}

export function popupItems(cms: SiteCmsBundle | null): CmsPopup[] {
  const items = cms?.popups?.items;
  return Array.isArray(items) ? items.filter((item) => item && typeof item.id === "number") : [];
}

export function teamGroups(cms: SiteCmsBundle | null): CmsTeamGroup[] {
  const items = cms?.team?.items;
  if (!Array.isArray(items)) return [];
  return items.filter((group) => group && typeof group.heading === "string" && group.heading.trim() !== "");
}

type SeoInput = { title?: unknown; description?: unknown; keywords?: unknown; og_image_url?: unknown };
type ContactInput = {
  map_url?: unknown;
  address?: unknown;
  phone?: unknown;
  email?: unknown;
  whatsapp?: unknown;
  working_hours?: unknown;
};
type SocialInput = Record<string, unknown>;
type FooterInput = { about?: unknown; copyright?: unknown };
type LegalInput = { kvkk?: unknown; terms?: unknown; privacy?: unknown; cookies?: unknown };

export type ContactLine = { label: string; text: string; href?: string };

export type ContactCard = {
  icon: string;
  heading: string;
  html: string;
  itemStyle: string;
  infoStyle: string;
};

const CONTACT_LABELS: Record<"tr" | "en" | "de", { address: string; phone: string; email: string; whatsapp: string; hours: string }> = {
  tr: { address: "Adres", phone: "Telefon", email: "Email", whatsapp: "WhatsApp", hours: "Çalışma Saatleri" },
  en: { address: "Address", phone: "Phone", email: "Email", whatsapp: "WhatsApp", hours: "Working Hours" },
  de: { address: "Adresse", phone: "Telefon", email: "Email", whatsapp: "WhatsApp", hours: "Arbeitszeit" },
};

export function phoneHref(value: string): string {
  const compact = value.trim().replace(/[^\d+]/g, "");
  const normalized = compact.startsWith("+") ? `+${compact.slice(1).replace(/\+/g, "")}` : compact.replace(/\+/g, "");
  return normalized ? `tel:${normalized}` : "";
}

export function whatsappHref(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

export function publicContactLines(contact: ContactInput | null | undefined, locale: string): ContactLine[] {
  const labels = contactLabels(locale);
  const lines: ContactLine[] = [];
  const address = text(contact?.address);
  const phone = text(contact?.phone);
  const email = text(contact?.email);
  const whatsapp = text(contact?.whatsapp);
  const hours = text(contact?.working_hours);
  if (address) lines.push({ label: labels.address, text: address });
  if (phone) {
    const href = phoneHref(phone);
    lines.push({ label: labels.phone, text: phone, ...(href ? { href } : {}) });
  }
  if (email) {
    const href = emailHref(email);
    lines.push({ label: labels.email, text: email, ...(href ? { href } : {}) });
  }
  if (whatsapp) {
    const href = whatsappHref(whatsapp);
    lines.push({ label: labels.whatsapp, text: whatsapp, ...(href ? { href } : {}) });
  }
  if (hours) lines.push({ label: labels.hours, text: hours });
  return lines;
}

export function applyContactContent<T extends { items: ContactCard[]; hours: { labelHtml: string; value: string }[] }>(
  page: T,
  contact: ContactInput | null | undefined,
  locale = "tr",
): T {
  const labels = contactLabels(locale);
  let items = page.items.map((item) => ({ ...item }));
  const address = text(contact?.address);
  const phone = text(contact?.phone);
  const email = text(contact?.email);
  const whatsapp = text(contact?.whatsapp);
  const hours = text(contact?.working_hours);
  if (address) items = upsertContact(items, "address", labels.address, `<p>${escapeHtml(address)}</p>`);
  if (email) {
    const href = emailHref(email);
    items = upsertContact(items, "email", labels.email, href ? `<a href="${escapeHtml(href)}">${escapeHtml(email)}</a>` : `<p>${escapeHtml(email)}</p>`);
  }
  if (phone) {
    const href = phoneHref(phone);
    items = upsertContact(items, "phone", labels.phone, href ? `<a href="${escapeHtml(href)}">${escapeHtml(phone)}</a>` : `<p>${escapeHtml(phone)}</p>`);
  }
  if (whatsapp) {
    const href = whatsappHref(whatsapp);
    items = upsertContact(items, "whatsapp", labels.whatsapp, href ? `<a href="${escapeHtml(href)}">${escapeHtml(whatsapp)}</a>` : `<p>${escapeHtml(whatsapp)}</p>`);
  }
  if (!address && !phone && !email && !whatsapp && !hours) return page;
  return {
    ...page,
    items,
    hours: hours ? [{ labelHtml: "", value: hours }] : page.hours,
  };
}

function normalizeCms(body: unknown): SiteCmsBundle {
  const row = record(body);
  if (!row) return { ...EMPTY_SITE_CMS };
  return {
    settings: record(row.settings) as SiteCmsBundle["settings"],
    popups: record(row.popups) as SiteCmsBundle["popups"],
    team: record(row.team) as SiteCmsBundle["team"],
    testimonials: record(row.testimonials) as SiteCmsBundle["testimonials"],
    successLists: record(row.successLists) as SiteCmsBundle["successLists"],
    documents: record(row.documents) as SiteCmsBundle["documents"],
  };
}

function block(cms: SiteCmsBundle | null, name: string): unknown {
  const blocks = cms?.settings && record(cms.settings)?.blocks;
  const bag = record(blocks);
  return bag ? bag[name] ?? null : null;
}

function readSlides(cms: SiteCmsBundle | null): CmsSlide[] {
  const slider = slidesFrom(block(cms, "slider"));
  if (slider.length > 0) return slider;
  return slidesFrom(block(cms, "banners"));
}

function slidesFrom(value: unknown): CmsSlide[] {
  const slides = record(value)?.slides;
  if (!Array.isArray(slides)) return [];
  return slides.filter((slide): slide is CmsSlide => !!slide && typeof slide === "object");
}

function liveSlides(slides: CmsSlide[]): CmsSlide[] {
  const now = new Date();
  return slides.filter((slide) => slide.visible !== false && inWindow(slide.starts_at, slide.ends_at, now) && (text(slide.image_url) !== "" || text(slide.title) !== ""));
}

function readFaq(cms: SiteCmsBundle | null): { question: string; answer: string }[] {
  const items = record(block(cms, "faq"))?.items;
  if (!Array.isArray(items)) return [];
  const rows: { question: string; answer: string }[] = [];
  for (const item of items) {
    const row = record(item);
    const question = text(row?.question);
    const answer = text(row?.answer);
    if (question && answer) rows.push({ question, answer });
  }
  return rows;
}

function readSections(cms: SiteCmsBundle | null): HomeSectionPlan[] {
  const sections = record(block(cms, "homepage"))?.sections;
  if (!Array.isArray(sections)) return [];
  const rows: HomeSectionPlan[] = [];
  for (const section of sections) {
    const row = record(section);
    const key = text(row?.key);
    if (!key) continue;
    rows.push({ key, visible: row?.visible !== false });
  }
  return canonicalizeSections(rows);
}

function menuItems(value: unknown): NavItem[] {
  if (!Array.isArray(value)) return [];
  const items: NavItem[] = [];
  for (const entry of value) {
    const row = record(entry);
    const label = text(row?.label);
    const href = safeUrl(row?.url) || safeUrl(row?.href);
    const children = menuItems(row?.children);
    if (!label || (!href && children.length === 0)) continue;
    items.push({ label, href: href || "#", target: null, children });
  }
  return items;
}

function footerWidgets(value: unknown): HomepageContent["footer"]["widgets"] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const widgets: HomepageContent["footer"]["widgets"] = [];
  for (const entry of value) {
    const row = record(entry);
    const title = text(row?.title);
    const links: { label: string; href: string }[] = [];
    if (Array.isArray(row?.links)) {
      for (const link of row.links) {
        const item = record(link);
        const label = text(item?.label);
        const href = safeUrl(item?.url) || safeUrl(item?.href);
        if (!label || !href) continue;
        links.push({ label, href });
      }
    }
    if (!title && links.length === 0) continue;
    widgets.push({ title, links });
  }
  return widgets.length > 0 ? widgets : null;
}

function withLegalLinks(
  widgets: HomepageContent["footer"]["widgets"],
  locale: string,
  legal: LegalInput | null | undefined,
): HomepageContent["footer"]["widgets"] {
  const extra = legalLinks(locale, legal);
  if (extra.length === 0 || widgets.length === 0) return widgets;
  const index = widgets.findIndex((widget) => widget.links.some((link) => /kvkk|sozles|terms|privacy|cookie|gizlilik|cerez|datenschutz/i.test(link.href)));
  const target = index >= 0 ? index : widgets.length - 1;
  const widget = widgets[target];
  if (!widget) return widgets;
  const seen = new Set(widget.links.map((link) => link.href));
  const links = [...widget.links, ...extra.filter((link) => !seen.has(link.href))];
  if (links.length === widget.links.length) return widgets;
  return widgets.map((item, itemIndex) => (itemIndex === target ? { ...item, links } : item));
}

function legalLinks(locale: string, legal: LegalInput | null | undefined): { label: string; href: string }[] {
  const code = locale === "en" || locale === "de" ? locale : "tr";
  const links: { label: string; href: string }[] = [];
  if (text(legal?.privacy)) links.push({ label: LEGAL_LINK_LABELS.privacy[code], href: LEGAL_PATHS.privacy[code] });
  if (text(legal?.cookies)) links.push({ label: LEGAL_LINK_LABELS.cookies[code], href: LEGAL_PATHS.cookies[code] });
  return links;
}

function contactLabels(locale: string) {
  if (locale === "en" || locale === "de") return CONTACT_LABELS[locale];
  return CONTACT_LABELS.tr;
}

function emailHref(value: string): string {
  const email = value.trim();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return "";
  return `mailto:${email}`;
}

function contactKind(item: ContactCard): "address" | "email" | "phone" | "whatsapp" | "" {
  const icon = item.icon.toLowerCase();
  const heading = item.heading.toLocaleLowerCase("tr");
  if (icon.includes("whatsapp") || heading.includes("whatsapp")) return "whatsapp";
  if (icon.includes("email") || heading.includes("email") || heading.includes("e-posta") || heading.includes("e-mail")) return "email";
  if (icon.includes("call") || heading.includes("telefon") || heading === "phone") return "phone";
  if (icon.includes("map") || heading.includes("adres") || heading === "address" || heading === "adresse") return "address";
  return "";
}

function upsertContact(items: ContactCard[], kind: "address" | "email" | "phone" | "whatsapp", heading: string, html: string): ContactCard[] {
  const index = items.findIndex((item) => contactKind(item) === kind);
  if (index >= 0) return items.map((item, itemIndex) => (itemIndex === index ? { ...item, html } : item));
  const icon = kind === "address" ? "flaticon-map" : kind === "email" ? "flaticon-email-2" : kind === "phone" ? "flaticon-call-2" : "ri-whatsapp-line";
  return [...items, { icon, heading, html, itemStyle: "", infoStyle: "" }];
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const SOCIAL_ICONS: Record<string, string> = {
  facebook: "ri-facebook-fill",
  instagram: "ri-instagram-line",
  x: "ri-twitter-fill",
  linkedin: "ri-linkedin-fill",
  youtube: "ri-youtube-fill",
  tiktok: "ri-tiktok-fill",
};

function socialLinks(social: SocialInput | null | undefined): { icon: string; href: string }[] {
  if (!social) return [];
  const links: { icon: string; href: string }[] = [];
  for (const [key, icon] of Object.entries(SOCIAL_ICONS)) {
    const href = safeUrl(social[key]);
    if (href.startsWith("https://")) links.push({ icon, href });
  }
  return links;
}

function inWindow(starts: unknown, ends: unknown, now: Date): boolean {
  const start = time(starts);
  const end = time(ends);
  if (start !== null && now.getTime() < start) return false;
  if (end !== null && now.getTime() > end) return false;
  return true;
}

function time(value: unknown): number | null {
  const raw = text(value);
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

function safeUrl(value: unknown): string {
  const raw = text(value);
  if (!raw || /javascript\s*:/i.test(raw)) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw;
  return "";
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
