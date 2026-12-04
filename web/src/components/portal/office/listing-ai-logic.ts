/** Listing fields the office portal may send to AI or valuation. Contact and person keys are dropped. */

export const LISTING_FIELD_KEYS = [
  "type",
  "category",
  "category_name",
  "category_path",
  "property_type",
  "price",
  "currency",
  "gross_m2",
  "net_m2",
  "gross_area",
  "net_area",
  "area_m2",
  "room_count",
  "rooms",
  "bathroom_count",
  "bathrooms",
  "floor",
  "total_floors",
  "building_age",
  "heating",
  "furnished",
  "in_site",
  "in_complex",
  "balcony",
  "elevator",
  "parking",
  "facade",
  "view",
  "deed_status",
  "credit_eligible",
  "credit_eligibility",
  "swap",
  "city",
  "city_name",
  "district",
  "district_name",
  "neighborhood",
  "neighborhood_name",
  "title",
  "description",
  "attributes",
] as const;

export const TRANSLATE_LOCALES = ["en", "de", "ru", "az", "ar"] as const;

export const LISTING_LOCALES = ["tr", "en", "de", "ru", "az", "ar"] as const;

const TEXT_KEYS = new Set(["title", "description"]);

const ATTRIBUTE_PII = /phone|email|e-?mail|contact|owner|address|note|tc\b|kimlik|telefon|sahip|musteri|müşteri/i;

export type LocaleText = { title: string; description: string };

export type TextSuggestion = LocaleText & {
  locale: string;
  notice: string;
  usageId: number | null;
};

export type ValuationSuggestion = {
  currency: string;
  min: number | null;
  max: number | null;
  confidence: string;
  confidenceLabel: string;
  reason: string;
  basedOn: string[];
  missing: string[];
  disclaimer: string;
  notice: string;
  usageId: number | null;
};

export type UsageView = {
  id: string;
  action: string;
  when: string;
  credits: string;
  charge: string;
  status: string;
  portfolioHref: string;
  applied: string;
  summary: string;
};

const ACTION_LABELS: Record<string, string> = {
  listing_text: "Açıklama yaz",
  translate: "Çevir",
  valuation: "Değerle",
};

const STATUS_LABELS: Record<string, string> = {
  success: "Başarılı",
  failed: "Başarısız",
  limited: "Sınır",
};

const AI_FALLBACK: Record<number, string> = {
  429: "AI kullanım sınırı doldu. Formu doldurmaya devam edebilirsiniz.",
  503: "Yapay zekâ şu anda yanıt veremedi. Formu doldurmaya devam edebilirsiniz; biraz sonra tekrar deneyin.",
  402: "ReBit bakiyeniz yetersiz.",
};

const SUGGESTION_NOTICE = "Bu metin yapay zekâ önerisidir. Kontrol edip onaylamadan ilana yazılmaz.";
const VALUATION_DISCLAIMER = "Tahmini değerdir; hukuki veya kesin değer değildir.";

export function redactListingText(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/(?:\+?90[\s.-]?)?0?\d{3}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g, "")
    .replace(/\b\d{11}\b/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+\n/g, "\n")
    .trim();
}

export function whitelistFields(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of LISTING_FIELD_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    if (key === "attributes") {
      const attributes = cleanAttributes(input.attributes);
      if (attributes.length > 0) out.attributes = attributes;
      continue;
    }
    const value = fieldValue(key, input[key]);
    if (value == null || value === "") continue;
    out[key] = value;
  }
  return out;
}

export function listingTextBody(portfolioId: number, locale: string, fields: Record<string, unknown>): Record<string, unknown> {
  return {
    portfolio_id: portfolioId,
    locale: locale || "tr",
    fields: whitelistFields(fields),
  };
}

/** Null when the picker selection is empty, unknown, or the source locale. */
export function translateBody(
  portfolioId: number,
  sourceLocale: string,
  targets: readonly string[],
  title: string,
  description: string,
): Record<string, unknown> | null {
  const source = LISTING_LOCALES.includes(sourceLocale as (typeof LISTING_LOCALES)[number]) ? sourceLocale : "";
  if (!source) return null;
  const unique: string[] = [];
  for (const target of targets) {
    if (!validTargetLocale(target, source) || unique.includes(target)) continue;
    unique.push(target);
  }
  if (unique.length < 1 || unique.length > 5) return null;
  return {
    portfolio_id: portfolioId,
    source_locale: source,
    target_locales: unique,
    title: redactListingText(title).slice(0, 300),
    description: redactListingText(description).slice(0, 10000),
  };
}

export function validTargetLocale(value: string, sourceLocale = "tr"): boolean {
  return (TRANSLATE_LOCALES as readonly string[]).includes(value) && value !== sourceLocale;
}

export function defaultTargetLocale(sourceLocale: string): string {
  return sourceLocale === "en" ? "de" : "en";
}

export function valuationBody(portfolioId: number, fields: Record<string, unknown>): Record<string, unknown> {
  return { portfolio_id: portfolioId, fields: whitelistFields(fields) };
}

export function turkishSaveBody(title: string, description: string): { title: string; description: string } {
  return { title, description };
}

export function translationSaveBody(locale: string, title: string, description: string): Record<string, unknown> {
  return { translations: { [locale]: { title, description } } };
}

/** API message for 429, 503, and 402. Other statuses are not this mapping. */
export function aiFailureMessage(status: number, payload: unknown): string | null {
  if (status !== 429 && status !== 503 && status !== 402) return null;
  const message = isRecord(payload) && typeof payload.message === "string" ? payload.message.trim() : "";
  return message || AI_FALLBACK[status];
}

export function confidenceLabel(value: unknown): string {
  if (value === "high") return "Yüksek";
  if (value === "medium") return "Orta";
  if (value === "low") return "Düşük";
  return "";
}

export function textSuggestion(payload: unknown): TextSuggestion | null {
  const data = dataOf(payload);
  if (!data) return null;
  const title = typeof data.title === "string" ? data.title : "";
  const description = typeof data.description === "string" ? data.description : "";
  if (!title && !description) return null;
  return {
    title,
    description,
    locale: typeof data.locale === "string" && data.locale ? data.locale : "tr",
    notice: typeof data.notice === "string" && data.notice.trim() ? data.notice.trim() : SUGGESTION_NOTICE,
    usageId: usageId(data.usage_id),
  };
}

export function translationSuggestions(payload: unknown): { byLocale: Record<string, LocaleText>; notice: string; usageId: number | null } | null {
  const data = dataOf(payload);
  if (!data || !isRecord(data.translations)) return null;
  const byLocale: Record<string, LocaleText> = {};
  for (const [locale, value] of Object.entries(data.translations)) {
    if (!isRecord(value)) continue;
    byLocale[locale] = {
      title: typeof value.title === "string" ? value.title : "",
      description: typeof value.description === "string" ? value.description : "",
    };
  }
  if (Object.keys(byLocale).length === 0) return null;
  return {
    byLocale,
    notice: typeof data.notice === "string" && data.notice.trim() ? data.notice.trim() : SUGGESTION_NOTICE,
    usageId: usageId(data.usage_id),
  };
}

export function valuationSuggestion(payload: unknown): ValuationSuggestion | null {
  const data = dataOf(payload);
  if (!data) return null;
  const confidence = typeof data.confidence === "string" ? data.confidence : "";
  if (!confidence && data.reason == null && data.estimate_min == null && data.estimate_max == null) return null;
  return {
    currency: typeof data.currency === "string" ? data.currency : "",
    min: finite(data.estimate_min),
    max: finite(data.estimate_max),
    confidence,
    confidenceLabel: confidenceLabel(confidence),
    reason: typeof data.reason === "string" ? data.reason : "",
    basedOn: stringList(data.based_on),
    missing: stringList(data.missing),
    disclaimer: typeof data.disclaimer === "string" && data.disclaimer.trim() ? data.disclaimer.trim() : VALUATION_DISCLAIMER,
    notice: typeof data.notice === "string" && data.notice.trim() ? data.notice.trim() : SUGGESTION_NOTICE,
    usageId: usageId(data.usage_id),
  };
}

export function storedTranslations(payload: unknown): Record<string, LocaleText> {
  const data = dataOf(payload);
  const out: Record<string, LocaleText> = {};
  const source = data && isRecord(data.translations) ? data.translations : Array.isArray(data?.translations) ? data.translations : Array.isArray(payload) ? payload : null;
  if (isRecord(source)) {
    for (const [locale, value] of Object.entries(source)) {
      if (!isRecord(value) || locale === "tr") continue;
      out[locale] = {
        title: typeof value.title === "string" ? value.title : "",
        description: typeof value.description === "string" ? value.description : "",
      };
    }
    return out;
  }
  if (Array.isArray(source)) {
    for (const row of source) {
      if (!isRecord(row) || typeof row.locale !== "string" || row.locale === "tr") continue;
      out[row.locale] = {
        title: typeof row.title === "string" ? row.title : "",
        description: typeof row.description === "string" ? row.description : "",
      };
    }
  }
  return out;
}

export function formatIstanbul(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function usageView(row: Record<string, unknown>): UsageView {
  const actionKey = typeof row.action === "string" ? row.action : "";
  const action = typeof row.action_label === "string" && row.action_label.trim() ? row.action_label.trim() : (ACTION_LABELS[actionKey] ?? actionKey);
  const statusKey = typeof row.status === "string" ? row.status : "";
  const status = STATUS_LABELS[statusKey] ?? statusKey;
  const portfolioId = Number(row.portfolio_id);
  const charged = row.charged === true;
  const applied = typeof row.applied_at === "string" && row.applied_at.trim() ? "Forma aktarıldı" : "";
  const view: UsageView = {
    id: String(row.id ?? ""),
    action,
    when: formatIstanbul(typeof row.created_at === "string" ? row.created_at : ""),
    credits: row.credits == null || row.credits === "" ? "" : String(row.credits),
    charge: charged ? "" : "Ücretlendirilmedi",
    status,
    portfolioHref: Number.isInteger(portfolioId) && portfolioId > 0 ? `/portal/office/portfolios/${portfolioId}` : "",
    applied,
    summary: "",
  };
  view.summary = [view.when, view.credits ? `${view.credits} kredi` : "", view.charge, view.status, view.applied].filter(Boolean).join(" · ");
  return view;
}

export function usagePage(payload: unknown): { rows: Record<string, unknown>[]; page: number; last: number } {
  const body = isRecord(payload) ? payload : {};
  const nested = isRecord(body.data) ? body.data : null;
  const list = Array.isArray(body.data) ? body.data : nested && Array.isArray(nested.data) ? nested.data : [];
  const meta = isRecord(body.meta) ? body.meta : nested ?? {};
  const page = Number(meta.current_page ?? 1);
  const last = Number(meta.last_page ?? 1);
  return {
    rows: list.filter(isRecord),
    page: Number.isFinite(page) && page > 0 ? page : 1,
    last: Number.isFinite(last) && last > 0 ? last : 1,
  };
}

export function limitText(used: unknown, limit: unknown): string {
  const amount = Number(used);
  const cap = Number(limit);
  const usedText = Number.isFinite(amount) ? String(amount) : "0";
  if (!Number.isFinite(cap) || cap <= 0) return `${usedText}/sınırsız`;
  return `${usedText}/${cap}`;
}

export type WalletView = {
  balance: string;
  used: string;
  requests: string;
  officeLimit: string;
  userLimit: string;
  notice: string;
};

export function walletView(payload: unknown): WalletView | null {
  const data = dataOf(payload);
  if (!data || !("balance" in data)) return null;
  const limits = isRecord(data.limits) ? data.limits : {};
  const office = isRecord(limits.office) ? limits.office : {};
  const user = isRecord(limits.user) ? limits.user : {};
  return {
    balance: data.balance == null ? "0" : String(data.balance),
    used: data.used_credits_this_month == null ? "0" : String(data.used_credits_this_month),
    requests: data.requests_this_month == null ? "0" : String(data.requests_this_month),
    officeLimit: limitText(office.used, office.limit),
    userLimit: limitText(user.used, user.limit),
    notice: typeof data.notice === "string" ? data.notice : "",
  };
}

export function localeLabel(locale: string): string {
  const labels: Record<string, string> = { tr: "TR", en: "EN", de: "DE", ru: "RU", az: "AZ", ar: "AR" };
  return labels[locale] ?? locale.toUpperCase();
}

export function money(value: number | null): string {
  if (value == null) return "";
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(value);
}

function fieldValue(key: string, value: unknown): string | number | boolean | null {
  const scalar = plainValue(value);
  if (scalar == null) return null;
  if (typeof scalar === "string" && TEXT_KEYS.has(key)) return redactListingText(scalar);
  return scalar;
}

function plainValue(value: unknown): string | number | boolean | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.trim();
  if (isRecord(value)) {
    if (typeof value.name === "string" && value.name.trim()) return value.name.trim();
    if (typeof value.label === "string" && value.label.trim()) return value.label.trim();
    if (typeof value.path === "string" && value.path.trim()) return value.path.trim();
  }
  return null;
}

function cleanAttributes(value: unknown): Array<Record<string, string | number | boolean>> {
  if (!Array.isArray(value)) return [];
  const out: Array<Record<string, string | number | boolean>> = [];
  for (const row of value) {
    if (!isRecord(row)) continue;
    const label = [row.key, row.name, row.label].filter((item) => typeof item === "string").join(" ");
    if (ATTRIBUTE_PII.test(label)) continue;
    const raw = row.value;
    if (typeof raw !== "string" && typeof raw !== "number" && typeof raw !== "boolean") continue;
    const next: Record<string, string | number | boolean> = { value: typeof raw === "string" ? raw.trim() : raw };
    if (typeof row.definition_id === "number") next.definition_id = row.definition_id;
    if (typeof row.key === "string" && row.key.trim()) next.key = row.key.trim();
    if (next.value === "") continue;
    out.push(next);
  }
  return out;
}

function dataOf(payload: unknown): Record<string, unknown> | null {
  if (!isRecord(payload)) return null;
  if (isRecord(payload.data)) return payload.data;
  return payload;
}

function usageId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function finite(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
