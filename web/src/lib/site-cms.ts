import type { HomepageContent, NavItem } from "../content/types.ts";
import { config } from "./config.ts";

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

export const DEFAULT_HOME_ORDER = [
  "hero",
  "search",
  "counters",
  "offices",
  "featured",
  "about1",
  "about2",
  "about3",
  "howItWorks",
  "addListing",
  "video",
  "cities",
  "testimonials",
  "successLists",
  "faq",
  "news",
  "newsletter",
] as const;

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
  const specified = sections.filter((section) => known.has(section.key));
  const named = new Set(specified.map((section) => section.key));
  const queue = [...specified];
  return defaults.map((key) => {
    if (!named.has(key)) return { key, visible: true };
    return queue.shift() ?? { key, visible: true };
  });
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
): HomepageContent["footer"] {
  const description = text(about?.about);
  const copyright = text(about?.copyright);
  const map = safeUrl(contact?.map_url);
  const nextSocial = socialLinks(social);
  if (!description && !copyright && !map && nextSocial.length === 0) return footer;
  return {
    ...footer,
    descriptionHtml: description || footer.descriptionHtml,
    copyrightHtml: copyright || footer.copyrightHtml,
    mapLink: map || footer.mapLink,
    social: nextSocial.length > 0 ? nextSocial : footer.social,
  };
}

export function legalPageHtml(key: string, legal: LegalInput | null | undefined): string {
  if (!legal) return "";
  if (key === "kvkk") return text(legal.kvkk);
  if (key === "terms") return text(legal.terms);
  return "";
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
type ContactInput = { map_url?: unknown; address?: unknown; phone?: unknown; email?: unknown };
type SocialInput = Record<string, unknown>;
type FooterInput = { about?: unknown; copyright?: unknown };
type LegalInput = { kvkk?: unknown; terms?: unknown; privacy?: unknown; cookies?: unknown };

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
  return rows;
}

function menuItems(value: unknown): NavItem[] {
  if (!Array.isArray(value)) return [];
  const items: NavItem[] = [];
  for (const entry of value) {
    const row = record(entry);
    const label = text(row?.label);
    const href = safeUrl(row?.url) || safeUrl(row?.href);
    if (!label || !href) continue;
    const children = menuItems(row?.children);
    items.push({ label, href, target: null, children });
  }
  return items;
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
