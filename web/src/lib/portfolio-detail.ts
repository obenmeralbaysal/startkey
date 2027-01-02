/** Portföy detayındaki okunur bilgiler ve düzenleme gövdesi. API çağrısı yapmaz. */

export type DetailRow = Record<string, unknown>;

export type DetailFact = { id: string; label: string; value: string };

export type DetailAttributeGroup = { id: string; title: string; items: DetailFact[] };

export function isRow(value: unknown): value is DetailRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function rowList(value: unknown): DetailRow[] {
  return Array.isArray(value) ? value.filter(isRow) : [];
}

export function str(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function yes(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

function positiveId(value: unknown): number | null {
  const number = Number(str(value));
  return Number.isInteger(number) && number > 0 ? number : null;
}

export function amountOf(value: unknown): number | null {
  const raw = str(value);
  if (raw === "") return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

export function currencyCode(value: unknown): string {
  const code = str(value).toUpperCase();
  if (code === "" || code === "TL") return "TRY";
  return /^[A-Z]{3}$/.test(code) ? code : "TRY";
}

export function moneyText(amount: unknown, currency: unknown): string {
  const number = amountOf(amount);
  if (number === null) return "";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: currencyCode(currency), maximumFractionDigits: 0 }).format(number);
}

export function personName(value: unknown): string {
  if (!isRow(value)) return "";
  return `${str(value.first_name)} ${str(value.last_name)}`.trim() || str(value.name);
}

/** UTC değerleri İstanbul saatine çevirir. Yalnız tarih olan değer kaydırılmaz. */
export function dateText(value: unknown, withTime = false): string {
  const raw = str(value);
  if (raw === "") return "";
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (plain) return `${plain[3]}.${plain[2]}.${plain[1]}`;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

/** Özellik değeri: çoklu seçim, evet/hayır ve düz metin. Boş değer null döner. */
export function attributeText(value: unknown, inputType: unknown): string | null {
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  const raw = str(value);
  if (raw === "") return null;
  if (raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const items = parsed.map(str).filter((item) => item !== "");
        return items.length > 0 ? items.join(", ") : null;
      }
    } catch {
      return raw;
    }
  }
  if (str(inputType) === "boolean" || str(inputType) === "checkbox") {
    return raw === "true" || raw === "1" ? "Evet" : "Hayır";
  }
  return raw;
}

/** Üst özelliğe bağlı alanlar ayrı grup olur; kalanlar «Genel özellikler» altında. */
export function attributeGroups(attributes: unknown): DetailAttributeGroup[] {
  const items = rowList(attributes).flatMap((row) => {
    const definition = isRow(row.definition) ? row.definition : null;
    const label = definition ? str(definition.label) || str(definition.name) : "";
    if (!definition || label === "") return [];
    const value = attributeText(row.value, definition.input_type);
    if (value === null) return [];
    return [{
      id: str(row.definition_id) || str(definition.id) || str(row.id),
      label,
      value,
      parent: str(definition.parent_id),
      order: amountOf(definition.sort_order) ?? 0,
    }];
  });
  items.sort((a, b) => a.order - b.order);
  const known = new Set(items.map((item) => item.id));
  const parents = new Set(items.filter((item) => item.parent !== "" && known.has(item.parent)).map((item) => item.parent));
  const fact = ({ id, label, value }: DetailFact): DetailFact => ({ id, label, value });
  const general = items.filter((item) => !parents.has(item.id) && (item.parent === "" || !known.has(item.parent)));
  const groups: DetailAttributeGroup[] = general.length > 0 ? [{ id: "general", title: "Genel özellikler", items: general.map(fact) }] : [];
  for (const parent of items.filter((item) => parents.has(item.id))) {
    groups.push({
      id: parent.id,
      title: parent.value === "Evet" ? parent.label : `${parent.label}: ${parent.value}`,
      items: items.filter((item) => item.parent === parent.id).map(fact),
    });
  }
  return groups;
}

const HIGHLIGHTS: { id: string; unit?: string; match: (label: string) => boolean }[] = [
  { id: "room", match: (label) => label.includes("oda say") },
  { id: "size", unit: "m²", match: (label) => /metrekare|m²|m2/.test(label) },
  { id: "age", match: (label) => label.includes("bina yaş") },
  { id: "floor", match: (label) => /bulunduğu kat|^kat$/.test(label) },
  { id: "facade", match: (label) => label.includes("cephe") },
  { id: "parking", match: (label) => label.includes("otopark") },
  { id: "zoning", match: (label) => label.includes("imar") },
];

/** Her türden en çok bir öne çıkan özellik; değer yoksa listelenmez. */
export function highlightFacts(attributes: unknown): DetailFact[] {
  const found = new Map<string, DetailFact>();
  for (const row of rowList(attributes)) {
    const definition = isRow(row.definition) ? row.definition : null;
    if (!definition) continue;
    const label = str(definition.label) || str(definition.name);
    const value = attributeText(row.value, definition.input_type);
    if (label === "" || value === null) continue;
    const lower = label.toLocaleLowerCase("tr-TR");
    const hint = yes(definition.is_room_count) ? HIGHLIGHTS[0] : HIGHLIGHTS.find((item) => item.match(lower));
    if (!hint || found.has(hint.id)) continue;
    found.set(hint.id, { id: hint.id, label, value: hint.unit && /^[\d.,]+$/.test(value) ? `${value} ${hint.unit}` : value });
  }
  return HIGHLIGHTS.flatMap((item) => found.get(item.id) ?? []);
}

/** Geçmiş satırında özellik adını yazmak için: tanım no → ad. */
export function attributeLabels(attributes: unknown): Map<string, string> {
  const labels = new Map<string, string>();
  for (const row of rowList(attributes)) {
    const definition = isRow(row.definition) ? row.definition : null;
    const label = definition ? str(definition.label) || str(definition.name) : "";
    if (label) labels.set(str(row.definition_id), label);
  }
  return labels;
}

export function breadcrumbText(row: DetailRow): string {
  return Array.isArray(row.category_breadcrumb) ? row.category_breadcrumb.map(str).filter((item) => item !== "").join(" › ") : "";
}

export function locationParts(row: DetailRow): string[] {
  return [row.province, row.district, row.neighborhood, row.complex_name].map(str).filter((item) => item !== "");
}

export type DetailPin = { latitude: number; longitude: number };

export function detailPin(row: DetailRow): DetailPin | null {
  const latitude = amountOf(row.latitude);
  const longitude = amountOf(row.longitude);
  if (latitude === null || longitude === null) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) return null;
  return { latitude, longitude };
}

/** Koordinat varsa pin, yoksa adres metni aranır. */
export function mapSearchUrl(row: DetailRow): string {
  const pin = detailPin(row);
  const query = pin ? `${pin.latitude},${pin.longitude}` : [str(row.address_detail), ...locationParts(row).reverse()].filter(Boolean).join(", ");
  return query === "" ? "" : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function directionsUrl(row: DetailRow): string {
  const pin = detailPin(row);
  return pin ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${pin.latitude},${pin.longitude}`)}` : "";
}

const EIDS_STATUS: Record<string, string> = {
  active: "Aktif",
  pending: "Bekliyor",
  expired: "Süresi doldu",
  exempt: "Muaf",
};

/** Temel bilgiler. Gizlenen EİDS alanları (eids_hidden) yazılmaz. */
export function basicFacts(row: DetailRow): DetailFact[] {
  const facts: DetailFact[] = [];
  const add = (id: string, label: string, value: string) => {
    if (value !== "") facts.push({ id, label, value });
  };
  const type = str(row.type) || str(row.portfolio_type);
  add("type", "İşlem", type === "rent" ? "Kiralık" : type === "sale" ? "Satılık" : "");
  add("category", "Kategori", breadcrumbText(row));
  add("price", "Fiyat", moneyText(row.price, row.currency));
  if (yes(row.price_is_realized)) add("realized", "Gerçekleşen bedel", moneyText(row.display_price, row.currency));
  add("consultant", "Danışman", personName(row.creator));
  add("source", "Sahibinden ilan no", str(row.source_listing_id));
  add("created", "Kayıt tarihi", dateText(row.created_at));
  add("activated", "Yayına alınma", dateText(row.activated_at));
  if (str(row.status) === "active") {
    const days = amountOf(row.active_duration_days);
    if (days !== null && days >= 0) add("days", "Yayında", `${days} gün`);
  }
  add("closed", "Kapanış tarihi", dateText(row.closed_at));
  if (!yes(row.eids_hidden)) {
    add("eids", "EİDS durumu", EIDS_STATUS[str(row.eids_status)] ?? "");
    add("eids-code", "EİDS kodu", str(row.eids_code));
    const end = dateText(row.eids_expires_at);
    const left = amountOf(row.remaining_days);
    add("eids-end", "EİDS bitiş", end && left !== null && left >= 0 ? `${end} (${left} gün kaldı)` : end);
  }
  return facts;
}

export function missingStageText(row: DetailRow): string {
  const summary = isRow(row.completeness) ? row.completeness : null;
  if (!summary || yes(summary.is_ready) || str(summary.next_stage) === "") return "";
  const labels = Array.isArray(summary.missing_labels) ? summary.missing_labels.map(str).filter((item) => item !== "") : [];
  if (labels.length === 0) return "";
  return `${str(summary.next_stage) === "active" ? "Aktife almak" : "Kapatmak"} için eksikler: ${labels.join(", ")}.`;
}

const FIELD_LABELS: Record<string, string> = {
  price: "Fiyat",
  title: "Başlık",
  description: "Açıklama",
  status: "Durum",
  type: "İşlem türü",
  contact_id: "Mülk sahibi",
  city_id: "İl",
  district_id: "İlçe",
  neighborhood_id: "Mahalle",
  address_detail: "Açık adres",
};

const STATUS_LABELS: Record<string, string> = {
  prospect: "Potansiyel",
  active: "Aktif",
  closed: "Kapalı",
  pending_activation_approval: "Yayın onayı bekliyor",
  pending_closing_approval: "Kapanış onayı bekliyor",
  revisions_requested: "Düzeltme istendi",
  incomplete_data: "Eksik bilgi",
};

function changeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "boş";
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  if (Array.isArray(value)) return value.map(changeValue).join(", ");
  if (isRow(value)) return str(value.label) || str(value.name) || str(value.value) || "kayıt";
  const raw = str(value);
  return STATUS_LABELS[raw] ?? (raw === "sale" ? "Satılık" : raw === "rent" ? "Kiralık" : attributeText(raw, "") ?? "boş");
}

/** Geçmiş satırı: kullanıcıya görünen Türkçe cümle. */
export function activityText(row: DetailRow, currency: unknown = "TRY", labels: ReadonlyMap<string, string> = new Map()): string {
  const kind = str(row.event_type);
  const from = changeValue(row.old_value);
  const to = changeValue(row.new_value);
  if (kind === "price_change") {
    return `Fiyat değişti: ${moneyText(row.old_value, currency) || from} → ${moneyText(row.new_value, currency) || to}`;
  }
  if (kind === "deal_shift") return `İşlem türü değişti: ${from} → ${to}`;
  if (kind === "status_change") return `Durum değişti: ${from} → ${to}`;
  if (kind === "ownership_transfer") return "Mülk sahibi değişti.";
  if (kind === "clone_created") return "Başka bir portföyden kopyalanarak oluşturuldu.";
  if (kind === "media_deleted") return "Görsel silindi.";
  if (kind === "media_restored") return "Görsel geri yüklendi.";
  const meta = isRow(row.meta) ? row.meta : {};
  const key = str(row.attribute_key);
  const label = labels.get(str(row.definition_id)) || str(meta.label) || FIELD_LABELS[key] || key.replace(/[_-]+/g, " ") || "Alan";
  return `${label} güncellendi: ${from} → ${to}`;
}

export function matchTitle(row: DetailRow): string {
  const person = personName(row.contact);
  if (person && !yes(row.is_masked)) return person;
  return str(row.title) || `Talep #${str(row.id)}`;
}

export function matchMeta(row: DetailRow): string {
  const places = rowList(row.locations)
    .map((place) => [place.district_name, place.neighborhood_name].map(str).filter(Boolean).join(" / ") || str(place.city_name))
    .filter((item) => item !== "");
  const min = moneyText(row.min_price, row.currency);
  const max = moneyText(row.max_price, row.currency);
  const budget = min && max ? `${min} – ${max}` : max ? `en çok ${max}` : min ? `en az ${min}` : "";
  const place = places.length > 0 ? [...new Set(places)].slice(0, 3).join(", ") : [row.province, row.district_name].map(str).filter(Boolean).join(" / ");
  return [place, budget, str(row.agent_name) || personName(row.assigned_to)].filter((item) => item !== "").join(" · ");
}

export function matchScore(row: DetailRow): string {
  const score = amountOf(row.match_score);
  return score === null ? "" : `%${Math.round(score)}`;
}

export type DetailDocument = { id: string; title: string; note: string; status: string; path: string; fileName: string };

const DOCUMENT_STATUS: Record<string, string> = { approved: "Onaylı", pending: "Bekliyor", rejected: "Reddedildi" };

/** Yüklenen evraklar. Sürüm listesi yalnız indirme yetkisi olana döner. */
export function complianceDocuments(payload: unknown, portfolioId: string): DetailDocument[] {
  const data = isRow(payload) && isRow(payload.data) ? payload.data : null;
  if (!data) return [];
  return rowList(data.rules).flatMap((entry) => {
    const rule = isRow(entry.rule) ? entry.rule : null;
    const item = isRow(entry.item) ? entry.item : null;
    if (!rule || !item) return [];
    const title = str(rule.label) || "Evrak";
    const status = DOCUMENT_STATUS[str(item.status)] ?? "";
    if (str(rule.input_type) !== "file") {
      const value = attributeText(item.submitted_value, rule.input_type);
      return value === null ? [] : [{ id: `rule-${str(rule.id)}`, title, note: value, status, path: "", fileName: "" }];
    }
    const versions = rowList(entry.file_versions);
    if (versions.length === 0) {
      return str(item.file_path) || str(item.submitted_value) ? [{ id: `rule-${str(rule.id)}`, title, note: "Yüklendi", status, path: "", fileName: "" }] : [];
    }
    return versions.map((version) => ({
      id: `version-${str(version.id)}`,
      title,
      note: [`Sürüm ${str(version.version) || "1"}`, yes(version.is_current) ? "güncel" : "", dateText(version.created_at), personName(version.uploader)].filter(Boolean).join(" · "),
      status: yes(version.is_current) ? status : "",
      path: `portfolios/${portfolioId}/compliance-file-versions/${str(version.id)}/download`,
      fileName: `${title} v${str(version.version) || "1"}`,
    }));
  });
}

export function contractDocuments(payload: unknown, portfolioId: string): DetailDocument[] {
  const list = isRow(payload) ? rowList(payload.data) : [];
  return list.flatMap((row) => {
    const count = Math.max(Array.isArray(row.file_paths) ? row.file_paths.length : 0, amountOf(row.file_count) ?? 0);
    const version = str(row.version) || "1";
    const end = dateText(row.eids_expires_at);
    const note = [`Sürüm ${version}`, dateText(row.created_at), personName(row.uploader), end ? `EİDS bitiş ${end}` : ""].filter(Boolean).join(" · ");
    return Array.from({ length: count }, (_, index) => ({
      id: `contract-${str(row.id)}-${index}`,
      title: count > 1 ? `Yetki sözleşmesi (${index + 1}/${count})` : "Yetki sözleşmesi",
      note,
      status: yes(row.is_active) ? "Aktif" : "",
      path: `portfolios/${portfolioId}/contracts/${str(row.id)}/download?index=${index}`,
      fileName: `Yetki sözleşmesi v${version}${count > 1 ? `-${index + 1}` : ""}`,
    }));
  });
}

export const LISTING_PLATFORMS = [
  { platform: "sahibinden", label: "Sahibinden" },
  { platform: "hepsiemlak", label: "Hepsiemlak" },
  { platform: "emlakjet", label: "Emlakjet" },
  { platform: "zingat", label: "Zingat" },
] as const;

export type ExternalListing = { platform: string; label: string; number: string };

export function externalListings(row: DetailRow): ExternalListing[] {
  const stored = rowList(row.external_listings).map((item) => ({
    platform: str(item.platform) || "other",
    label: LISTING_PLATFORMS.find((entry) => entry.platform === str(item.platform))?.label ?? (str(item.label) || str(item.platform)),
    number: str(item.listing_number),
  }));
  if (stored.length > 0) return stored;
  const source = str(row.source_listing_id);
  return source ? [{ platform: "sahibinden", label: "Sahibinden", number: source }] : [];
}

/** Uç tüm listeyi değiştirir: formda olmayan platformlar da geri gönderilir. */
export function externalListingsBody(current: readonly ExternalListing[], numbers: Readonly<Record<string, string>>): { listings: { platform: string; label?: string; listing_number: string }[] } {
  const listings: { platform: string; label?: string; listing_number: string }[] = [];
  for (const { platform } of LISTING_PLATFORMS) {
    const number = (numbers[platform] ?? "").trim();
    if (number) listings.push({ platform, listing_number: number });
  }
  for (const item of current) {
    if (LISTING_PLATFORMS.some((entry) => entry.platform === item.platform) || item.number === "") continue;
    listings.push({ platform: item.platform, label: item.label, listing_number: item.number });
  }
  return { listings };
}

export const LOCKED_STATUSES: readonly string[] = ["pending_closing_approval", "closed"];

export function detailEditable(row: DetailRow | null, canWrite: boolean): boolean {
  return row !== null && canWrite && !LOCKED_STATUSES.includes(str(row.status));
}

export type EditValues = {
  title: string;
  price: string;
  currency: string;
  description: string;
  contactId: string;
  cityId: string;
  districtId: string;
  neighborhoodId: string;
  complexId: string;
  address: string;
  latitude: string;
  longitude: string;
};

export function editValues(row: DetailRow): EditValues {
  const pin = detailPin(row);
  const price = amountOf(row.price);
  return {
    title: str(row.title),
    price: price === null ? "" : String(price),
    currency: currencyCode(row.currency),
    description: typeof row.description === "string" ? row.description : "",
    contactId: str(row.contact_id),
    cityId: str(row.city_id),
    districtId: str(row.district_id),
    neighborhoodId: str(row.neighborhood_id),
    complexId: str(row.complex_id),
    address: str(row.address_detail),
    latitude: pin ? String(pin.latitude) : "",
    longitude: pin ? String(pin.longitude) : "",
  };
}

/** «4.250.000» ve «4250000,50» Türkçe yazımını sayıya çevirir. */
export function priceNumber(value: string): number | null {
  const compact = value.replace(/[\s₺$€£]/g, "");
  if (compact === "") return null;
  const normal = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(compact)
    ? compact.replace(/\./g, "").replace(",", ".")
    : compact.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normal)) return null;
  const number = Number(normal);
  return Number.isFinite(number) && number >= 1 ? number : null;
}

export type EditField = "title" | "price" | "contactId" | "cityId" | "districtId" | "neighborhoodId" | "latitude";

export function editIssues(values: EditValues, before: EditValues): { field: EditField; label: string }[] {
  const issues: { field: EditField; label: string }[] = [];
  if (values.title.trim() === "") issues.push({ field: "title", label: "Başlık" });
  if (priceNumber(values.price) === null) issues.push({ field: "price", label: "Fiyat" });
  if (before.contactId !== "" && values.contactId === "") issues.push({ field: "contactId", label: "Mülk sahibi" });
  const moved = values.cityId !== before.cityId || values.districtId !== before.districtId || values.neighborhoodId !== before.neighborhoodId;
  if (moved) {
    if (values.cityId === "") issues.push({ field: "cityId", label: "İl" });
    if (values.districtId === "") issues.push({ field: "districtId", label: "İlçe" });
    if (values.neighborhoodId === "") issues.push({ field: "neighborhoodId", label: "Mahalle" });
  }
  return issues;
}

/** Yalnız değişen alanlar gönderilir. */
export function editBody(values: EditValues, before: EditValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (values.title.trim() !== before.title) body.title = values.title.trim();
  const price = priceNumber(values.price);
  if (price !== null && price !== priceNumber(before.price)) body.price = price;
  if (values.currency !== before.currency) body.currency = values.currency;
  if (values.description.trim() !== before.description.trim()) body.description = values.description.trim() || null;
  if (values.contactId !== before.contactId && positiveId(values.contactId)) body.contact_id = positiveId(values.contactId);
  if (values.cityId !== before.cityId || values.districtId !== before.districtId || values.neighborhoodId !== before.neighborhoodId) {
    body.city_id = positiveId(values.cityId);
    body.district_id = positiveId(values.districtId);
    body.neighborhood_id = positiveId(values.neighborhoodId);
  }
  if (values.complexId !== before.complexId) body.complex_id = positiveId(values.complexId);
  if (values.address.trim() !== before.address) body.address_detail = values.address.trim() || null;
  if (values.latitude !== before.latitude || values.longitude !== before.longitude) {
    const pin = detailPin({ latitude: values.latitude, longitude: values.longitude });
    body.latitude = pin?.latitude ?? null;
    body.longitude = pin?.longitude ?? null;
  }
  return body;
}

export type DetailMedia = { id: string; kind: "image" | "video" | "document"; url: string; cover: boolean; source: DetailRow };

/** Sıra: sort_order, sonra order. Adresi olmayan satır listelenmez. */
export function detailMedia(rows: readonly DetailRow[]): DetailMedia[] {
  return rows
    .map((row, index) => ({ row, index, order: amountOf(row.sort_order) ?? amountOf(row.order) ?? index }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .flatMap(({ row, index }) => {
      const url = str(row.url) || str(row.original) || str(row.thumb) || str(row.path);
      if (url === "") return [];
      const type = str(row.type);
      const kind = type === "video" || type === "document" ? type : "image";
      return [{ id: str(row.id) || String(index), kind, url, cover: yes(row.is_showcase), source: row }];
    });
}

type CatalogueSpec = { label: string; value: string };

function catalogueDetails(row: DetailRow): { specs: CatalogueSpec[]; groups: { heading: string; items: string[] }[] } {
  const details = isRow(row.catalogue_details) ? row.catalogue_details : null;
  if (!details) return { specs: [], groups: [] };
  const specs = rowList(details.specs)
    .map((item) => ({ label: str(item.label).trim(), value: str(item.value).trim() }))
    .filter((item) => item.label !== "" && item.value !== "");
  const groups = rowList(details.featureGroups)
    .map((group) => ({
      heading: str(group.heading).trim(),
      items: (Array.isArray(group.items) ? group.items : []).map((item) => (isRow(item) ? str(item.label) || str(item.name) : str(item)).trim()).filter(Boolean),
    }))
    .filter((group) => group.heading !== "" && group.items.length > 0);
  return { specs, groups };
}

/**
 * Katalogdan aktarılan kayıtlarda özellikler attributes yerine catalogue_details içindedir.
 * Önce attributes okunur; katalog özellikleri, aynı adlı alan yoksa eklenir.
 */
export function detailHighlights(row: DetailRow): DetailFact[] {
  const fromAttributes = highlightFacts(row.attributes);
  const { specs, groups } = catalogueDetails(row);
  if (specs.length === 0 && groups.length === 0) return fromAttributes;
  const found = new Map(fromAttributes.map((item) => [item.id, item]));
  const consider = (label: string, value: string) => {
    const lower = label.toLocaleLowerCase("tr-TR");
    const hint = HIGHLIGHTS.find((item) => item.match(lower));
    if (!hint || found.has(hint.id) || value === "") return;
    found.set(hint.id, { id: hint.id, label, value: hint.unit && /^[\d.,]+$/.test(value) ? value + " " + hint.unit : value });
  };
  for (const spec of specs) consider(spec.label, spec.value);
  for (const group of groups) consider(group.heading, group.items.join(", "));
  return HIGHLIGHTS.flatMap((item) => found.get(item.id) ?? []);
}

export function detailAttributeGroups(row: DetailRow): DetailAttributeGroup[] {
  const groups = attributeGroups(row.attributes);
  const { specs, groups: featureGroups } = catalogueDetails(row);
  if (specs.length === 0 && featureGroups.length === 0) return groups;
  const seen = new Set(groups.flatMap((group) => [group.title, ...group.items.map((item) => item.label)]).map((label) => label.toLocaleLowerCase("tr-TR")));
  const extraSpecs = specs.filter((spec) => !seen.has(spec.label.toLocaleLowerCase("tr-TR")));
  const result = [...groups];
  if (extraSpecs.length > 0) {
    const general = result.find((group) => group.id === "general");
    const items = extraSpecs.map((spec, index) => ({ id: "catalogue-spec-" + index, label: spec.label, value: spec.value }));
    if (general) result[result.indexOf(general)] = { ...general, items: [...general.items, ...items] };
    else result.unshift({ id: "general", title: "Genel özellikler", items });
  }
  featureGroups.forEach((group, index) => {
    if (seen.has(group.heading.toLocaleLowerCase("tr-TR"))) return;
    result.push({ id: "catalogue-group-" + index, title: group.heading, items: group.items.map((item, i) => ({ id: "catalogue-group-" + index + "-" + i, label: item, value: "Evet" })) });
  });
  return result;
}

/**
 * Kapanış için zorunlu olup henüz yüklenmemiş ya da reddedilmiş evraklar.
 * completeness özeti kapanış evraklarını saymaz; kapanış formu bu kuralları compliance-requirements ucundan alır.
 */
export function missingClosingDocuments(payload: unknown): string[] {
  const data = isRow(payload) && isRow(payload.data) ? payload.data : isRow(payload) ? payload : null;
  const rules = data ? rowList(data.rules) : [];
  const labels: string[] = [];
  for (const entry of rules) {
    const rule = isRow(entry.rule) ? entry.rule : null;
    if (!rule || !yes(rule.is_required) || rule.is_active === false) continue;
    const item = isRow(entry.item) ? entry.item : null;
    const status = item ? str(item.status) : "";
    const submitted = item !== null && status !== "dropped" && (str(item.file_path) !== "" || str(item.submitted_value) !== "" || (Array.isArray(entry.file_versions) && entry.file_versions.length > 0));
    if (!submitted || status === "rejected") {
      const label = str(rule.label).trim();
      if (label !== "" && !labels.includes(label)) labels.push(label);
    }
  }
  return labels;
}
