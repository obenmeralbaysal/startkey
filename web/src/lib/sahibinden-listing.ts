export type SahibindenListing =
  | { ok: true; url: string }
  | { ok: false };

export type SahibindenImportError = "invalid" | "not-found" | "upstream" | "forbidden" | "rate-limit" | "unavailable";

export const SAHIBINDEN_IMPORT_ERROR_TEXT: Record<SahibindenImportError, string> = {
  invalid: "Geçerli bir sahibinden.com ilan adresi veya ilan numarası girin.",
  "not-found": "İlan bulunamadı.",
  upstream: "İlan okunamadı. İlan yayından kalkmış, sayfa erişimi engellenmiş ya da servis yanıt vermemiş olabilir. Forma bilgi doldurulmadı; yeniden deneyin ya da bilgileri elle girin.",
  unavailable: "Sahibinden'den ilan okuma şu an kullanılamıyor. Forma bilgi doldurulmadı; bilgileri elle girebilirsiniz.",
  forbidden: "Bu işlem için yetkiniz yok.",
  "rate-limit": "Çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin.",
};

const LISTING_NUMBER = /^\d{6,12}$/;

export function parseSahibindenListing(input: string): SahibindenListing {
  const value = input.trim();
  if (LISTING_NUMBER.test(value)) {
    return { ok: true, url: value };
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host !== "sahibinden.com" && !host.endsWith(".sahibinden.com")) {
    return { ok: false };
  }
  if (!/\/ilan\//i.test(url.pathname)) {
    return { ok: false };
  }
  return { ok: true, url: url.toString() };
}

export function classifySahibindenImportFailure(status: number, message = ""): SahibindenImportError {
  const text = message.toLocaleLowerCase("tr");
  if (status === 403 || text.includes("yetkiniz") || text.includes("forbidden")) {
    return "forbidden";
  }
  if (status === 429 || text.includes("rate limit") || text.includes("too many") || text.includes("çok fazla")) {
    return "rate-limit";
  }
  if (status === 503) {
    return "unavailable";
  }
  if (status === 404 || text.includes("bulunamadı") || text.includes("bulunamadi") || text.includes("not found")) {
    return "not-found";
  }
  return "upstream";
}

export type PortfolioImportDraft = {
  title: string;
  contactId: string;
  categoryId: string;
  type: "sale" | "rent";
  price: string;
  cityId: string;
  districtId: string;
  neighborhoodId: string;
  description: string;
  currency: string;
  addressDetail: string;
  latitude: number | null;
  longitude: number | null;
  /** Attribute definition id → value, valid for categoryId only. */
  attributes: Record<string, string>;
  imageUrls: string[];
  duplicateOf: string;
  owner: { firstName: string; lastName: string; phone: string };
};

/** Upper limit of the media import endpoint. */
const MAX_IMAGES = 50;

/** The token of an import that is still reading the page, or "" when the draft is ready. */
export function pendingImportToken(payload: unknown): string {
  const data = record(record(payload)?.data);
  return data?.state === "running" && typeof data.import_token === "string" ? data.import_token : "";
}

export function importStillRunning(payload: unknown): boolean {
  return record(record(payload)?.data)?.state === "running";
}

/** Fields the form does not ask for but the listing (or the speech) supplied. */
export function importedDraftFields(draft: PortfolioImportDraft): Record<string, unknown> {
  return {
    ...(draft.description ? { description: draft.description } : {}),
    ...(draft.currency ? { currency: draft.currency } : {}),
    ...(draft.addressDetail ? { address_detail: draft.addressDetail.slice(0, 500) } : {}),
    ...(draft.latitude != null && draft.longitude != null ? { latitude: draft.latitude, longitude: draft.longitude } : {}),
  };
}

export function portfolioDraftFromImport(payload: unknown): PortfolioImportDraft {
  const root = record(payload) ?? {};
  const data = record(root.data) ?? root;
  const source = record(data.portfolio) ?? record(data.listing) ?? record(data.fields) ?? data;
  const typeRaw = String(source.type ?? source.listing_type ?? source.portfolio_type ?? "").toLocaleLowerCase("tr");
  const priceValue = source.price ?? source.amount;
  return {
    title: typeof source.title === "string" ? source.title : typeof source.name === "string" ? source.name : "",
    contactId: pickId(source, ["contact_id", "contact"]),
    categoryId: pickId(source, ["category_id", "category"]),
    type: typeRaw === "rent" || typeRaw === "kiralık" || typeRaw === "kiralik" ? "rent" : "sale",
    price: priceOf(priceValue),
    cityId: pickId(source, ["city_id", "city"]),
    districtId: pickId(source, ["district_id", "district"]),
    neighborhoodId: pickId(source, ["neighborhood_id", "neighborhood"]),
    description: textOf(source.description),
    currency: textOf(source.currency),
    addressDetail: textOf(source.address_detail),
    latitude: numberOf(source.latitude),
    longitude: numberOf(source.longitude),
    attributes: attributesOf(source.attributes),
    imageUrls: Array.isArray(source.image_urls)
      ? source.image_urls.filter((url): url is string => typeof url === "string" && url !== "").slice(0, MAX_IMAGES)
      : [],
    duplicateOf: pickId(source, ["duplicate_of"]),
    owner: { firstName: textOf(source.owner_first_name), lastName: textOf(source.owner_last_name), phone: textOf(source.owner_phone) },
  };
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function attributesOf(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, item] of Object.entries(record(value) ?? {})) {
    if (!/^[1-9]\d*$/.test(id)) continue;
    const text = Array.isArray(item) ? JSON.stringify(item) : typeof item === "string" || typeof item === "number" ? String(item) : "";
    if (text !== "" && text !== "[]") out[id] = text;
  }
  return out;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function pickId(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      return String(Math.trunc(value));
    }
    if (typeof value === "string" && /^[1-9]\d*$/.test(value.trim())) {
      return value.trim();
    }
    const nested = record(value);
    if (nested) {
      const id = pickId(nested, ["id"]);
      if (id) return id;
    }
  }
  return "";
}

function priceOf(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return String(value);
  }
  if (typeof value !== "string") {
    return "";
  }
  const digits = value.replace(/\D/g, "").replace(/^0+/, "");
  return digits;
}
