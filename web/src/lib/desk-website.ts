import { encodeFilters, type FilterValues } from "./filter-state.ts";

export const WEBSITE_TABS = [
  ["menuler", "Menüler"],
  ["icerik-sayfalari", "İçerik Sayfaları"],
  ["haberler", "Haber / Blog / Duyuru"],
  ["anasayfa-duzeni", "Anasayfa Düzeni"],
  ["slider", "Slider Ayarları"],
  ["seo", "SEO"],
  ["sss", "SSS"],
  ["iletisim", "İletişim&Adres"],
  ["sosyal-medya", "Sosyal Medya"],
  ["analitik", "Analitik kodları"],
  ["yasal-metinler", "Yasal Metinler"],
  ["footer", "Footer"],
  ["popup", "Popup Yönetimi"],
  ["gm-dosyalar", "GM Paylaşılmış Dosyalar"],
  ["gm-ekibimiz", "Genel Müdürlük Ekibimiz"],
  ["website-yorumlari", "Website Yorumları"],
  ["basari-listeleri", "Başarı Listeleri"],
] as const;

export type WebsiteTab = (typeof WEBSITE_TABS)[number][0];

export const WEBSITE_TAB_GROUPS: readonly { readonly label: string; readonly tabs: readonly WebsiteTab[] }[] = [
  {
    label: "Site içeriği",
    tabs: ["menuler", "icerik-sayfalari", "haberler", "anasayfa-duzeni", "slider", "seo", "sss", "iletisim", "sosyal-medya", "analitik", "yasal-metinler", "footer"],
  },
  { label: "Popup Yönetimi", tabs: ["popup"] },
  { label: "GM Paylaşılmış Dosyalar", tabs: ["gm-dosyalar"] },
  { label: "Ekip ve Referanslar", tabs: ["gm-ekibimiz", "website-yorumlari", "basari-listeleri"] },
];

export const WEBSITE_TAB_LABELS: Record<string, string> = Object.fromEntries(WEBSITE_TABS);

export const LOCALIZED_BLOCKS = new Set(["menus", "slider", "banners", "seo", "faq", "contact", "legal", "footer"]);

export const BLOCK_FOR_TAB: Partial<Record<WebsiteTab, string>> = {
  menuler: "menus",
  "anasayfa-duzeni": "homepage",
  slider: "slider",
  seo: "seo",
  sss: "faq",
  iletisim: "contact",
  "sosyal-medya": "social",
  analitik: "analytics",
  "yasal-metinler": "legal",
  footer: "footer",
};

export const HOMEPAGE_SECTION_KEYS = [
  "heroSearch",
  "counters",
  "offices",
  "featured",
  "about",
  "howItWorks",
  "addListing",
  "video",
  "cities",
  "testimonials",
  "successLists",
  "faq",
  "newsletter",
] as const;

export const HOMEPAGE_SECTION_LABELS: Record<(typeof HOMEPAGE_SECTION_KEYS)[number], string> = {
  heroSearch: "Arama alanı",
  counters: "Sayaçlar",
  offices: "Ofis haritası",
  featured: "Öne çıkan ilanlar",
  about: "Hakkımızda bölümleri",
  howItWorks: "Nasıl çalışır",
  addListing: "İlan ekle",
  video: "Tanıtım videosu",
  cities: "Popüler şehirler",
  testimonials: "Referanslar",
  successLists: "Başarı listeleri",
  faq: "SSS",
  newsletter: "Bülten",
};

export const ANALYTICS_HINT = "reCAPTCHA anahtarları burada tutulmaz; sunucu ayarındadır.";
export const LOCALE_FALLBACK_NOTE = "Bu dil boşsa sitede Türkçe gösterilir.";

/** Ready popup targets. Paths are the first corporate list entry in `api/config/site.php`. */
export const POPUP_TARGET_URLS = {
  franchise: { tr: "/tr/franchise-basvuru", en: "/en/franchise-form", de: "/de/franchise-form" },
  consulting: { tr: "/tr/danisman-basvuru", en: "/en/consultant-form", de: "/de/consultant-form" },
  seminar: { tr: "/tr/egitimlerimiz", en: "/en/our-educations", de: "/de/our-educations" },
} as const;

export type PopupLocaleDraft = { title: string; body: string; image_media_path: string };

export function popupTargetUrl(target: string, locale: string): string | null {
  const row = POPUP_TARGET_URLS[target as keyof typeof POPUP_TARGET_URLS];
  if (!row) return null;
  const code = locale === "en" || locale === "de" ? locale : "tr";
  return row[code];
}

export function popupTranslationsPayload(
  contentType: string,
  drafts: { en: PopupLocaleDraft; de: PopupLocaleDraft },
): {
  en: { title: string; body: string | null; image_media_path: string | null };
  de: { title: string; body: string | null; image_media_path: string | null };
} {
  const one = (row: PopupLocaleDraft) => ({
    title: row.title,
    body: contentType === "text" ? row.body : null,
    image_media_path: contentType === "image" ? row.image_media_path : null,
  });
  return { en: one(drafts.en), de: one(drafts.de) };
}

export function panelUiLocale(search: string, htmlLang: string): "tr" | "en" | "de" {
  const query = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("lang") ?? "";
  const raw = (query || htmlLang || "tr").trim().toLowerCase();
  if (raw === "en" || raw.startsWith("en-")) return "en";
  if (raw === "de" || raw.startsWith("de-")) return "de";
  return "tr";
}

export const DOCUMENT_ROLES = [
  ["franchise_admin", "Franchise yöneticisi"],
  ["office_owner", "Ofis sahibi"],
  ["broker", "Broker / Ofis Müdürü"],
  ["agent", "Danışman"],
  ["assistant", "Asistan"],
] as const;

export function documentRoleLabel(key: string): string {
  return DOCUMENT_ROLES.find(([value]) => value === key)?.[1] ?? key;
}

export const EMPTY_TEXT = "Henüz kayıt yok.";
export const SAVE_ERROR = "Kaydedilemedi, tekrar deneyin.";
export const DENIED_TEXT = "Bu işlem için yetkiniz yok.";

export const GA4_ID = /^G-[A-Z0-9]{4,12}$/;
export const GTM_ID = /^GTM-[A-Z0-9]{4,10}$/;
export const META_PIXEL_ID = /^[0-9]{6,20}$/;
export const CHAT_ID = /^[A-Za-z0-9_\-/]{1,80}$/;
export const WHATSAPP_ID = /^\+[1-9][0-9]{7,14}$/;

export type PopupStep = "list" | "form" | "saved";
export type SlideStep = "list" | "draft" | "saved";

export function websiteTab(value: string | null | undefined): WebsiteTab {
  const slug = (value ?? "").toLowerCase();
  return (WEBSITE_TABS as readonly (readonly [string, string])[]).some((item) => item[0] === slug)
    ? (slug as WebsiteTab)
    : "menuler";
}

export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const next = [...items];
  const current = next[index];
  const other = next[target];
  if (current === undefined || other === undefined) return [...items];
  next[index] = other;
  next[target] = current;
  return next;
}

export function nextPopupStep(step: PopupStep): PopupStep {
  if (step === "list") return "form";
  if (step === "form") return "saved";
  return "saved";
}

export function nextSlideStep(step: SlideStep): SlideStep {
  if (step === "list") return "draft";
  if (step === "draft") return "saved";
  return "saved";
}

export function websiteFilterQuery(values: FilterValues, defaults: FilterValues): string {
  return encodeFilters(values, defaults).toString();
}

export type AnalyticsDraft = {
  ga4_id: string;
  gtm_id: string;
  meta_pixel_id: string;
  chat_provider: string;
  chat_id: string;
};

export function analyticsFieldError(draft: AnalyticsDraft): Partial<Record<keyof AnalyticsDraft, string>> {
  const errors: Partial<Record<keyof AnalyticsDraft, string>> = {};
  if (draft.ga4_id && !GA4_ID.test(draft.ga4_id)) errors.ga4_id = "GA4 kimliği G- ile başlamalıdır.";
  if (draft.gtm_id && !GTM_ID.test(draft.gtm_id)) errors.gtm_id = "GTM kimliği GTM- ile başlamalıdır.";
  if (draft.meta_pixel_id && !META_PIXEL_ID.test(draft.meta_pixel_id)) errors.meta_pixel_id = "Pixel kimliği yalnızca rakam olmalıdır.";
  if (draft.chat_provider === "whatsapp") {
    if (draft.chat_id && !WHATSAPP_ID.test(draft.chat_id)) errors.chat_id = "WhatsApp numarası + ile başlamalıdır.";
  } else if (draft.chat_provider === "tawk" || draft.chat_provider === "crisp") {
    if (draft.chat_id && !CHAT_ID.test(draft.chat_id)) errors.chat_id = "Sohbet kimliği geçersiz.";
  }
  return errors;
}

export function analyticsPayload(draft: AnalyticsDraft): Record<string, string> | null {
  if (Object.keys(analyticsFieldError(draft)).length > 0) return null;
  const data: Record<string, string> = {};
  if (draft.ga4_id) data.ga4_id = draft.ga4_id;
  if (draft.gtm_id) data.gtm_id = draft.gtm_id;
  if (draft.meta_pixel_id) data.meta_pixel_id = draft.meta_pixel_id;
  if (draft.chat_provider === "tawk" || draft.chat_provider === "crisp" || draft.chat_provider === "whatsapp") {
    data.chat_provider = draft.chat_provider;
    if (draft.chat_id) data.chat_id = draft.chat_id;
  } else if (draft.chat_provider === "none" || draft.chat_provider === "") {
    data.chat_provider = "none";
  }
  return data;
}

export type NewsStatus = "draft" | "published" | "scheduled";

export type NewsLocaleDraft = { title: string; summary: string; body: string; keywords: string[] };

export type NewsRow = {
  id: number;
  kind: string;
  status: string;
  published_at: string | null;
  scheduled: boolean;
  locales: { locale: string; title: string; summary: string; body: string; keywords: string[] }[];
};

export function newsStatus(row: NewsRow, now = Date.now()): NewsStatus {
  if (row.scheduled) return "scheduled";
  if (row.status === "published" && row.published_at) {
    const time = Date.parse(row.published_at);
    if (!Number.isNaN(time) && time > now) return "scheduled";
  }
  return row.status === "published" ? "published" : "draft";
}

export function filterNews(rows: readonly NewsRow[], filters: { kind: string; status: string; locale: string; q: string }, now = Date.now()): NewsRow[] {
  const query = filters.q.trim().toLocaleLowerCase("tr");
  return rows.filter((row) => {
    if (filters.kind && row.kind !== filters.kind) return false;
    if (filters.status && newsStatus(row, now) !== filters.status) return false;
    if (filters.locale && !row.locales.some((locale) => locale.locale === filters.locale && locale.title.trim() !== "")) return false;
    if (!query) return true;
    return row.locales.some((locale) => locale.title.toLocaleLowerCase("tr").includes(query));
  });
}

export function localeFallback(locale: string, title: string): boolean {
  return locale !== "tr" && title.trim() === "";
}

export type PopupBadge = "live" | "scheduled" | "expired" | "passive";

export function popupBadge(row: { status?: string; starts_at?: string | null; ends_at?: string | null }, now = Date.now()): PopupBadge {
  if (row.status !== "active") return "passive";
  const start = row.starts_at ? Date.parse(row.starts_at) : NaN;
  const end = row.ends_at ? Date.parse(row.ends_at) : NaN;
  if (!Number.isNaN(start) && start > now) return "scheduled";
  if (!Number.isNaN(end) && end < now) return "expired";
  return "live";
}

export function filterPopups<T extends Record<string, unknown>>(
  rows: readonly T[],
  filters: { status: string; q: string },
  now = Date.now(),
): T[] {
  const query = filters.q.trim().toLocaleLowerCase("tr");
  return rows.filter((row) => {
    const badge = popupBadge({
      status: typeof row.status === "string" ? row.status : undefined,
      starts_at: typeof row.starts_at === "string" ? row.starts_at : null,
      ends_at: typeof row.ends_at === "string" ? row.ends_at : null,
    }, now);
    if (filters.status && badge !== filters.status) return false;
    if (!query) return true;
    const title = typeof row.title === "string" ? row.title : "";
    return title.toLocaleLowerCase("tr").includes(query);
  });
}

export function reorderPayload(groups: { id: number }[], members: { id: number; group_id: number }[]): {
  groups: { id: number; position: number }[];
  members: { id: number; group_id: number; position: number }[];
} {
  return {
    groups: groups.map((group, position) => ({ id: group.id, position })),
    members: members.map((member, position) => ({ id: member.id, group_id: member.group_id, position })),
  };
}

export function copyLocale<T>(rows: { locale: string | null; data: T }[], locale: string): T | null {
  const tr = rows.find((row) => row.locale === "tr");
  if (!tr || locale === "tr") return null;
  return tr.data;
}

export function canonicalHomeKey(key: string): string {
  if (key === "hero" || key === "search") return "heroSearch";
  if (key === "about1" || key === "about2" || key === "about3") return "about";
  if (key === "news") return "";
  return key;
}

export function canonicalizeSections(sections: readonly { key: string; visible: boolean }[]): { key: string; visible: boolean }[] {
  const seen = new Set<string>();
  const next: { key: string; visible: boolean }[] = [];
  for (const section of sections) {
    const key = canonicalHomeKey(section.key);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push({ key, visible: section.visible });
  }
  return next;
}

export function menuUrlError(url: string): string {
  const value = url.trim();
  if (value === "" || value === "#") return "";
  if (value.startsWith("/") && !value.startsWith("//")) return "";
  if (/^https:\/\/[^\s]+$/i.test(value)) return "";
  return "Bağlantı geçersiz.";
}

export function commitChips(current: readonly string[], raw: string): string[] {
  const keywords = [...current];
  for (const part of raw.split(",")) {
    const token = part.trim();
    if (token) keywords.push(token);
  }
  return keywords;
}

export type BuiltinHomepage = {
  nav?: { label: string; href: string; children?: { label: string; href: string }[] }[];
  faq?: { items?: { question: string; answerHtml: string }[] };
  hero?: { slides?: { image_url?: string; title?: string; subtitle?: string; button_label?: string; button_url?: string; visible?: boolean }[] };
  footer?: { widgets?: { title: string; links?: { label: string; href: string }[] }[] };
};

export function defaultBlockData(block: string, homepage: BuiltinHomepage | null): Record<string, unknown> | null {
  if (!homepage) return null;
  if (block === "menus") {
    return {
      header: (homepage.nav ?? []).map((item) => ({
        label: item.label,
        url: item.href,
        children: (item.children ?? []).map((child) => ({ label: child.label, url: child.href })),
      })),
      footer: (homepage.footer?.widgets ?? []).map((widget) => ({
        title: widget.title,
        links: (widget.links ?? [])
          .filter((link) => link.label.trim() !== "" || link.href.trim() !== "")
          .map((link) => ({ label: link.label, url: link.href })),
      })),
    };
  }
  if (block === "faq") {
    return {
      items: (homepage.faq?.items ?? [])
        .filter((item) => item.question.trim() !== "")
        .map((item) => ({ question: item.question, answer: item.answerHtml })),
    };
  }
  if (block === "slider" || block === "banners") {
    return {
      slides: (homepage.hero?.slides ?? []).map((slide) => ({
        title: slide.title ?? "",
        subtitle: slide.subtitle ?? "",
        image_url: slide.image_url ?? "",
        button_label: slide.button_label ?? "",
        button_url: slide.button_url ?? "",
        visible: slide.visible !== false,
      })),
    };
  }
  return null;
}
