const DOCUMENT_SUFFIX = "StartKey Emlak Sistemi";

const SHARE_LABELS: Record<string, string> = {
  office_name: "Ofis",
  has_phone: "Telefon var mı",
  contact_first_name: "İlgili kişi",
  portfolio: "Portföy",
  id: "No",
  title: "Başlık",
  description: "Açıklama",
  type: "İşlem türü",
  property_type: "Gayrimenkul tipi",
  price: "Fiyat",
  currency: "Para birimi",
  created_at: "Oluşturulma tarihi",
  expires_at: "Son geçerlilik",
  has_watermarked_media: "Filigranlı görsel",
  attributes: "Özellikler",
  agent: "Danışman",
  first_name: "Ad",
  last_name: "Soyad",
  phone: "Telefon",
  initials: "Baş harfler",
  whatsapp_url: "WhatsApp",
  photo_url: "Fotoğraf",
  is_expired: "Süresi doldu",
  is_used: "Kullanıldı",
  single_use: "Tek kullanımlık",
  remaining_hours: "Kalan süre (saat)",
  portfolio_title: "Portföy başlığı",
  province: "İl",
  district: "İlçe",
  neighborhood: "Mahalle",
  address_detail: "Adres",
  complex: "Site",
  complex_name: "Site",
  category: "Kategori",
  cover_image: "Kapak görseli",
  media: "Görseller",
  categories: "Kategoriler",
  label: "Etiket",
  value: "Değer",
  complex_attributes: "Site özellikleri",
  property_attributes: "Gayrimenkul özellikleri",
  city_id: "İl No",
  district_id: "İlçe No",
  neighborhood_id: "Mahalle No",
  latitude: "Enlem",
  longitude: "Boylam",
  ttbs_no: "TTBS",
  publish_badge: "Yayın rozeti",
};

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

const SHARE_DEAL_TYPES: Record<string, string> = {
  sale: "Satılık",
  rent: "Kiralık",
};

export type ShareFieldContext = {
  key?: string;
  record?: Record<string, unknown>;
};

export function shareFieldLabel(key: string, parent?: ShareFieldContext): string {
  if (key === "name") return nameLabel(parent);
  const known = SHARE_LABELS[key];
  if (known) return known;
  const words = key.replace(/_+/g, " ").trim();
  if (!words) return key;
  return words.charAt(0).toLocaleUpperCase("tr-TR") + words.slice(1);
}

function nameLabel(parent?: ShareFieldContext): string {
  if (parent?.key === "agent") return "Ad Soyad";
  const record = parent?.record;
  if (record && (text(record.first_name) || text(record.last_name))) return "Ad Soyad";
  return "Ad";
}

/** Share pages hide the URL secret. Office RecordView keeps its own skip set. */
export function shareHidesKey(key: string): boolean {
  return key === "token";
}

export function shareScalarText(key: string, value: unknown): string | null {
  if (key === "type" && typeof value === "string") {
    return SHARE_DEAL_TYPES[value.trim().toLowerCase()] ?? null;
  }
  if (!key.endsWith("_at") || typeof value !== "string") return null;
  const text = value.trim();
  if (!ISO_INSTANT.test(text)) return null;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const day = pick("day");
  const month = pick("month");
  const year = pick("year");
  const hour = pick("hour").padStart(2, "0");
  const minute = pick("minute").padStart(2, "0");
  if (!day || !month || !year || !hour || !minute) return null;
  return `${day}.${month}.${year} ${hour}:${minute}`;
}

export function isShareAttribute(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || !Object.prototype.hasOwnProperty.call(value, "value")) return false;
  const hasLabel = typeof value.label === "string" && value.label.trim() !== "";
  const hasName = typeof value.name === "string" && value.name.trim() !== "";
  if (!hasLabel && !hasName) return false;
  if ("title" in value || "office_name" in value || "portfolio" in value || "attributes" in value) return false;
  return true;
}

export function isShareAttributeList(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.length > 0 && value.every(isShareAttribute);
}

export function shareAttributeLabel(item: Record<string, unknown>): string {
  if (typeof item.label === "string" && item.label.trim()) return item.label.trim();
  if (typeof item.name === "string" && item.name.trim()) return shareFieldLabel(item.name.trim());
  return shareFieldLabel("value");
}

export function shareSectionTitle(kind: string): string {
  if (kind === "showcase") return "Vitrin";
  if (kind === "intake") return "İlan bilgisi";
  return "Sunum";
}

export function shareDocumentTitle(kind: string, record?: unknown): string {
  const section = shareSectionTitle(kind);
  const detail = shareTitleDetail(kind, record);
  if (!detail) return `${section} - ${DOCUMENT_SUFFIX}`;
  return `${section} - ${detail} - ${DOCUMENT_SUFFIX}`;
}

function shareTitleDetail(kind: string, record: unknown): string {
  const body = shareBody(record);
  if (!body) return "";
  if (kind === "showcase") return officeName(body) || agentName(body);
  if (kind === "intake") return officeName(body);
  return portfolioTitle(body);
}

function shareBody(record: unknown): Record<string, unknown> | null {
  const body = isRecord(record) ? record : null;
  if (!body) return null;
  const inner = isRecord(body.data) ? body.data : null;
  if (!inner) return body;
  if (officeName(body) || agentName(body) || portfolioTitle(body)) return body;
  return inner;
}

function officeName(record: Record<string, unknown>): string {
  const direct = text(record.office_name);
  if (direct) return direct;
  if (!isRecord(record.office)) return "";
  return text(record.office.office_name) || text(record.office.name);
}

function agentName(record: Record<string, unknown>): string {
  if (typeof record.agent === "string" && record.agent.trim()) return record.agent.trim();
  if (isRecord(record.agent)) {
    const named = text(record.agent.name) || joinName(record.agent);
    if (named) return named;
  }
  return joinName(record) || text(record.name);
}

function portfolioTitle(record: Record<string, unknown>): string {
  if (typeof record.portfolio === "string" && record.portfolio.trim()) return record.portfolio.trim();
  if (isRecord(record.portfolio)) {
    const nested = text(record.portfolio.title) || text(record.portfolio.portfolio_title);
    if (nested) return nested;
  }
  return text(record.portfolio_title) || text(record.title);
}

function joinName(record: Record<string, unknown>): string {
  return [text(record.first_name), text(record.last_name)].filter(Boolean).join(" ");
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
