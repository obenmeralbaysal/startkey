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
  contact_name: "İletişim adı",
  full_name: "Ad soyad",
  city: "İl",
  parent_id: "Üst kategori",
  office_id: "Ofis no",
  depth: "Derinlik",
  path: "Yol",
  slug: "Kısa ad",
  icon_emoji: "Simge",
  icon_name: "Simge adı",
  color: "Renk",
  sort_order: "Sıra",
  children: "Alt kategoriler",
  is_leaf: "Son kategori",
  options: "Seçenekler",
  scope: "Kapsam",
  input_type: "Giriş tipi",
  is_room_count: "Oda sayısı mı",
  is_building_age: "Bina yaşı mı",
  status: "Durum",
  message: "Mesaj",
  data: "Veri",
};

/** Attribute `name` keys. Labels with parentheses stay as written. */
export const SHARE_ATTRIBUTE_LABELS: Record<string, string> = {
  ada_no: "Ada No",
  agac_sayisi: "Ağaç Sayısı",
  agac_turu: "Ağaç Türü",
  aidat: "Aidat (₺)",
  akilli_ev: "Akıllı Ev Sistemi",
  arsa_alani_m2: "Arsa Alanı (m²)",
  arsa_pay_orani: "Arsa Pay Oranı",
  asansor: "Asansör",
  asma_kat: "Asma Kat",
  avm_icinde: "AVM İçinde",
  bahce_m2: "Bahçe Alanı (m²)",
  balkon: "Balkon",
  banyo_sayisi: "Banyo Sayısı",
  bina_kat_sayisi: "Bina Kat Sayısı",
  bina_yasi: "Bina Yaşı",
  blok_sayisi: "Blok Sayısı",
  brut_m2: "Brüt m²",
  bulundugu_kat: "Bulunduğu Kat",
  cadde_uzeri: "Cadde Üzeri",
  cephe: "Cephe",
  depo_alani: "Depo Alanı (m²)",
  elektrik: "Elektrik",
  enerji_kimlik_belgesi: "Enerji Kimlik Belgesi",
  esya_listesi: "Eşya Açıklaması",
  esyali: "Eşyalı",
  ev_var_mi: "Üzerinde Yapı",
  gabari: "Gabari",
  garaj: "Garaj",
  guvenlik: "7/24 Güvenlik",
  havuz: "Havuz",
  havuz_olcusu: "Havuz Ölçüsü (m²)",
  imar_durumu: "İmar Durumu",
  isitma: "Isıtma",
  kaks_emsal: "KAKS / Emsal",
  kat_sayisi: "Kat Sayısı",
  kdv_dahil: "KDV Dahil",
  kepenk: "Kepenk",
  kose_parsel: "Köşe Parsel",
  krediye_uygun: "Krediye Uygun",
  kullanim_durumu: "Kullanım Durumu",
  kurulu_guc_kva: "Kurulu Güç (kVA)",
  manzara: "Manzara",
  mustaki_tipi: "Müteahhit / Yapımcı",
  mutfak: "Mutfak",
  net_m2: "Net m²",
  oda_sayisi: "Oda Sayısı",
  otopark: "Otopark",
  pafta_no: "Pafta No",
  parsel_m2: "Parsel m²",
  parsel_no: "Parsel No",
  proje_durumu: "Proje Durumu",
  restoran: "Restoran",
  sauna_hamam: "Sauna / Hamam",
  sera: "Sera",
  site_adi: "Site Adı",
  site_icinde: "Site İçinde",
  site_icinde_servisler: "Sosyal Tesisler",
  spa: "SPA / Hamam",
  su_durumu: "Su Durumu",
  takas: "Takas",
  taks: "TAKS",
  tapu_durumu: "Tapu Durumu",
  tavan_yuksekligi: "Tavan Yüksekliği (m)",
  teslim_tarihi: "Teslim Tarihi",
  tir_giris: "TIR Girişi",
  toplam_konut_sayisi: "Toplam Konut/Ünite Sayısı",
  trafo: "Trafo",
  turizm_belgesi: "Turizm Belgesi",
  vinc: "Vinç",
  vitrin_uzunlugu: "Vitrin Uzunluğu (m)",
  yangin_sistemi: "Yangın Söndürme Sistemi",
  yapi_tipi: "Yapı Tipi",
  yatak_sayisi: "Yatak Sayısı",
  yildiz_sayisi: "Yıldız Sayısı",
  yola_cephe_m: "Yola Cephe (m)",
  gross_area: "Brüt alan",
  net_area: "Net alan",
  clean_area: "Net alan",
  area_m2: "Alan (m²)",
  area: "Alan",
  room_count: "Oda sayısı",
  building_age: "Bina yaşı",
  bathroom_count: "Banyo sayısı",
  floor: "Bulunduğu kat",
  heating: "Isıtma",
};

const ATTRIBUTE_LABEL_BY_KEY: Record<string, string> = {};
for (const [key, label] of Object.entries(SHARE_ATTRIBUTE_LABELS)) {
  ATTRIBUTE_LABEL_BY_KEY[foldKey(key)] = label;
}

const SHARE_HIDDEN = new Set([
  "password",
  "token",
  "access_token",
  "remember_token",
  "media",
  "complex_attributes",
  "property_attributes",
  "url",
  "file_path",
  "is_watermarked",
  "is_showcase",
  "is_cover",
]);

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

const SHARE_DEAL_TYPES: Record<string, string> = {
  sale: "Satılık",
  rent: "Kiralık",
};

export type ShareFieldContext = {
  key?: string;
  record?: Record<string, unknown>;
};

export function shareFieldLabel(key: string, parent?: ShareFieldContext): string | null {
  if (key === "name") return nameLabel(parent);
  return SHARE_LABELS[key] ?? null;
}

export function shareFieldCovered(key: string): boolean {
  return shareHidesKey(key) || shareFieldLabel(key) != null;
}

function nameLabel(parent?: ShareFieldContext): string {
  if (parent?.key === "agent") return "Ad Soyad";
  const record = parent?.record;
  if (record && (text(record.first_name) || text(record.last_name))) return "Ad Soyad";
  return "Ad";
}

/** Keys the share view skips on purpose. Office RecordView keeps its own skip set. */
export function shareHidesKey(key: string): boolean {
  return SHARE_HIDDEN.has(key);
}

export function shareScalarText(key: string, value: unknown, parent?: ShareFieldContext): string | null {
  if (key === "type" && typeof value === "string") {
    return SHARE_DEAL_TYPES[value.trim().toLowerCase()] ?? null;
  }
  if (key === "price") return formatSharePrice(value, parent?.record?.currency);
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

export function shareAttributeLabel(item: Record<string, unknown>): string | null {
  if (typeof item.label === "string" && item.label.trim()) return item.label.trim();
  if (typeof item.name === "string" && item.name.trim()) {
    return ATTRIBUTE_LABEL_BY_KEY[foldKey(item.name)] ?? null;
  }
  return null;
}

export function shareErrorMessage(kind: string, status: number, message: string): string {
  if (kind === "showcase" && status === 404) return "Vitrin bulunamadı.";
  return message;
}

function foldKey(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function formatSharePrice(value: unknown, currency: unknown): string | null {
  const parts = decimalParts(value);
  if (!parts) return null;
  const amount = parts.frac ? `${parts.grouped},${parts.frac}` : parts.grouped;
  const signed = parts.negative ? `-${amount}` : amount;
  return `${signed} ${moneySuffix(currency)}`;
}

function moneySuffix(currency: unknown): string {
  const code = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  if (code === "" || code === "TRY") return "₺";
  if (code === "USD") return "$";
  if (code === "EUR") return "€";
  if (code === "GBP") return "£";
  return code;
}

function decimalParts(value: unknown): { negative: boolean; grouped: string; frac: string | null } | null {
  const text = decimalText(value);
  if (text == null) return null;
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const negative = match[1] === "-";
  let intDigits = (match[2] ?? "0").replace(/^0+(?=\d)/, "");
  const rounded = roundCents(match[3] ?? "");
  if (rounded === "carry") intDigits = (BigInt(intDigits) + BigInt(1)).toString();
  return {
    negative,
    grouped: intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
    frac: rounded === "carry" || rounded === "none" ? null : rounded,
  };
}

function decimalText(value: unknown): string | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) return null;
    return value.toFixed(2);
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return null;
  return text;
}

function roundCents(frac: string): "none" | "carry" | string {
  if (frac.length === 0 || /^0+$/.test(frac)) return "none";
  const padded = frac.padEnd(2, "0");
  let cents = Number(padded.slice(0, 2));
  const next = padded[2];
  if (next !== undefined && next >= "5") cents += 1;
  if (cents >= 100) return "carry";
  if (cents === 0) return "none";
  return String(cents).padStart(2, "0");
}

/** Names shown for intake categories. The source record stays intact for the category select. */
/** Intake, Vitrin and Sunum show only the category names under «Kategoriler». */
export function intakeDisplayRecord(record: unknown, kind: string): unknown {
  if (!isRecord(record) || !Array.isArray(record.categories)) return record;
  const names = intakeCategoryNames(record.categories);
  const copy: Record<string, unknown> = { ...record };
  if (names.length === 0) delete copy.categories;
  else copy.categories = names;
  return copy;
}

function intakeCategoryNames(items: unknown[]): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const name = intakeCategoryName(item);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

export const UNNAMED_CATEGORY = "Adsız kategori";

export type IntakeCategoryOption = { id: string; label: string };

/**
 * Options for the intake «Kategori» select. Items without an id are dropped (nothing to send).
 * Duplicates are removed by id, so two categories with different ids and the same name both stay selectable.
 * A category without a name is labelled «Adsız kategori».
 * Only when a label collides: prefix the parent name («Konut › Daire») when the parent is in the same list
 * (by parent_id, or by the last ancestor id in path); otherwise append the slug («Daire (daire-2)»).
 * If the slug is missing or the labels still collide, the id is appended so every option stays distinct.
 */
export function intakeCategoryOptions(categories: unknown): IntakeCategoryOption[] {
  if (!Array.isArray(categories)) return [];
  const rows: { id: string; name: string; slug: string; parentId: string | null; record: Record<string, unknown> }[] = [];
  const byId = new Map<string, Record<string, unknown>>();
  const seenIds = new Set<string>();
  for (const item of categories) {
    if (!isRecord(item)) continue;
    const id = categoryId(item.id);
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    byId.set(id, item);
    rows.push({ id, name: text(item.name) || UNNAMED_CATEGORY, slug: text(item.slug), parentId: categoryParentId(item, id), record: item });
  }
  const base = rows.map((row) => row.name);
  const counts = new Map<string, number>();
  for (const label of base) counts.set(label, (counts.get(label) ?? 0) + 1);
  const labels = rows.map((row, index) => {
    if ((counts.get(base[index]) ?? 0) < 2) return base[index];
    const parent = row.parentId ? byId.get(row.parentId) : undefined;
    const parentName = parent ? text(parent.name) : "";
    if (parentName) return `${parentName} › ${base[index]}`;
    if (row.slug) return `${base[index]} (${row.slug})`;
    return `${base[index]} (#${row.id})`;
  });
  const labelCounts = new Map<string, number>();
  for (const label of labels) labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  return rows.map((row, index) => ({
    id: row.id,
    label: (labelCounts.get(labels[index]) ?? 0) > 1 && !labels[index].endsWith(`(#${row.id})`)
      ? `${labels[index]} (#${row.id})`
      : labels[index],
  }));
}

function categoryId(raw: unknown): string {
  if (typeof raw === "number" && Number.isInteger(raw) && raw > 0) return String(raw);
  if (typeof raw === "string" && /^[1-9]\d*$/.test(raw.trim())) return raw.trim();
  return "";
}

/** parent_id first; otherwise the last ancestor id in path (path lists ancestors and the category itself). */
function categoryParentId(item: Record<string, unknown>, id: string): string | null {
  const direct = categoryId(item.parent_id);
  if (direct && direct !== id) return direct;
  if (typeof item.path !== "string") return null;
  const ids = item.path.split("/").map((part) => categoryId(part)).filter((part) => part && part !== id);
  return ids.length > 0 ? ids[ids.length - 1] : null;
}

function intakeCategoryName(item: unknown): string {
  if (typeof item === "string") return text(item);
  if (isRecord(item)) return text(item.name);
  return "";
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
