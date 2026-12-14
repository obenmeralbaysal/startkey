export type SahibindenListing =
  | { ok: true; url: string }
  | { ok: false };

export type SahibindenImportError = "invalid" | "not-found" | "upstream" | "forbidden" | "rate-limit";

export const SAHIBINDEN_IMPORT_ERROR_TEXT: Record<SahibindenImportError, string> = {
  invalid: "Geçerli bir sahibinden.com ilan adresi veya ilan numarası girin.",
  "not-found": "İlan bulunamadı.",
  upstream: "İlan okunamadı. Bağlantı zaman aşımına uğradı veya servis yanıt vermedi.",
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
  if (status === 404 || text.includes("bulunamadı") || text.includes("bulunamadi") || text.includes("not found")) {
    return "not-found";
  }
  return "upstream";
}

export type PortfolioImportSource = {
  listing_id?: string;
  url?: string;
  platform?: string;
};

export type PortfolioImportDraft = {
  title: string;
  contactId: string;
  categoryId: string;
  type: "sale" | "rent";
  price: string;
  cityId: string;
  districtId: string;
  neighborhoodId: string;
  attributes: Record<string, string>;
  imageUrls: string[];
  listingUrl: string;
  source: PortfolioImportSource | null;
};

export function portfolioDraftFromImport(payload: unknown): PortfolioImportDraft {
  const root = record(payload) ?? {};
  const data = record(root.data) ?? root;
  const source = record(data.portfolio) ?? record(data.listing) ?? record(data.fields) ?? data;
  const typeRaw = String(source.type ?? source.listing_type ?? source.portfolio_type ?? "").toLocaleLowerCase("tr");
  const priceValue = source.price ?? source.amount;
  const nestedSource = record(source.source);
  return {
    title: typeof source.title === "string" ? source.title : typeof source.name === "string" ? source.name : "",
    contactId: pickId(source, ["contact_id", "contact"]),
    categoryId: pickId(source, ["category_id", "category"]),
    type: typeRaw === "rent" || typeRaw === "kiralık" || typeRaw === "kiralik" ? "rent" : "sale",
    price: priceOf(priceValue),
    cityId: pickId(source, ["city_id", "city"]),
    districtId: pickId(source, ["district_id", "district"]),
    neighborhoodId: pickId(source, ["neighborhood_id", "neighborhood"]),
    attributes: attributesOf(source),
    imageUrls: imageUrlsOf(source),
    listingUrl: listingUrlOf(source, nestedSource),
    source: sourceOf(nestedSource, source),
  };
}

/** Body for POST portfolios/{id}/import/sahibinden/apply. Null when there is nothing to persist. */
export function sahibindenApplyBody(draft: PortfolioImportDraft): { url?: string; draft: Record<string, unknown> } | null {
  if (Object.keys(draft.attributes).length === 0 && draft.imageUrls.length === 0 && draft.listingUrl === "") {
    return null;
  }
  const source = draft.source ?? (draft.listingUrl ? { url: draft.listingUrl } : undefined);
  const body: { url?: string; draft: Record<string, unknown> } = {
    draft: {
      title: draft.title || undefined,
      price: draft.price ? Number(draft.price) : undefined,
      portfolio_type: draft.type,
      category_id: idNumber(draft.categoryId),
      city_id: idNumber(draft.cityId),
      district_id: idNumber(draft.districtId),
      neighborhood_id: idNumber(draft.neighborhoodId),
      attributes: draft.attributes,
      image_urls: draft.imageUrls,
      source,
    },
  };
  if (draft.listingUrl) {
    body.url = draft.listingUrl;
  }
  return body;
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

function attributesOf(source: Record<string, unknown>): Record<string, string> {
  const raw = source.attributes;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value == null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = String(value);
    }
  }
  return out;
}

function imageUrlsOf(source: Record<string, unknown>): string[] {
  const raw = source.image_urls ?? source.imageUrls ?? source.images;
  if (!Array.isArray(raw)) {
    return [];
  }
  const urls: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim() !== "") {
      urls.push(item.trim());
      continue;
    }
    const nested = record(item);
    if (!nested) continue;
    for (const key of ["url", "src", "imageUrl", "image"]) {
      const candidate = nested[key];
      if (typeof candidate === "string" && candidate.trim() !== "") {
        urls.push(candidate.trim());
        break;
      }
    }
  }
  return urls;
}

function listingUrlOf(source: Record<string, unknown>, nested: Record<string, unknown> | null): string {
  for (const candidate of [nested?.url, source.url, source.source_url, source.listing_url]) {
    if (typeof candidate === "string" && /^https?:\/\//i.test(candidate.trim())) {
      return candidate.trim();
    }
  }
  return "";
}

function sourceOf(nested: Record<string, unknown> | null, source: Record<string, unknown>): PortfolioImportSource | null {
  const listingId = typeof nested?.listing_id === "string" ? nested.listing_id.trim()
    : typeof source.listing_id === "string" ? source.listing_id.trim()
    : "";
  const url = listingUrlOf(source, nested);
  const platform = typeof nested?.platform === "string" ? nested.platform
    : typeof nested?.name === "string" ? nested.name
    : undefined;
  if (!listingId && !url && !platform) {
    return null;
  }
  return {
    ...(listingId ? { listing_id: listingId } : {}),
    ...(url ? { url } : {}),
    ...(platform ? { platform } : {}),
  };
}

function idNumber(value: string): number | undefined {
  if (!/^[1-9]\d*$/.test(value)) {
    return undefined;
  }
  return Number(value);
}
