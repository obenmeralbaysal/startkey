export type DemandType = "" | "sale" | "rent";
export type DemandPurpose = "" | "yatirim" | "kullanim";
export type DemandPets = "" | "farketmez" | "evet" | "hayir";

export type DemandLocation = {
  city_id: number | null;
  district_id: number | null;
  neighborhood_id: number | null;
  complex_id: number | null;
};

export type DemandAttributeDef = {
  id: number;
  label: string;
  /** Number fields are ranges and choice fields are multi-select in a demand, as in Reonix. */
  kind: "text" | "range" | "multi" | "bool";
  options: string[];
  name: string;
  order: number;
  parentId: number | null;
  showWhen: string;
  trigger: string;
  /** Room count and building age: matching needs them. */
  critical: boolean;
};

export type DemandAttributeValue = {
  definition_id: number;
  value: string | string[] | null;
  min_value: number | null;
  max_value: number | null;
  is_deal_breaker: boolean;
};

export type DemandDraft = {
  contact_id: number | null;
  type: DemandType;
  category_ids: number[];
  locations: DemandLocation[];
  min_price: number | null;
  max_price: number | null;
  min_size: number | null;
  max_size: number | null;
  price_tolerance_percent: number | null;
  m2_tolerance_percent: number | null;
  price_is_deal_breaker: boolean;
  size_is_deal_breaker: boolean;
  duration_days: number | null;
  purpose: DemandPurpose;
  roi_years: number | null;
  pets: DemandPets;
  max_building_age: number | "10+" | null;
  notes: string;
  match_network: boolean;
  /** Office pool: saved without an advisor. */
  is_pool: boolean;
  attributes: DemandAttributeValue[];
};

export const DEFAULT_DEMAND_DURATION_DAYS = 30;
export const DEFAULT_TOLERANCE_PERCENT = 10;

export function emptyLocation(): DemandLocation {
  return { city_id: null, district_id: null, neighborhood_id: null, complex_id: null };
}

export function demandLocationKey(row: DemandLocation): string {
  return [row.city_id ?? 0, row.district_id ?? 0, row.neighborhood_id ?? 0, row.complex_id ?? 0].join(":");
}

/** One row per selected neighborhood. An empty selection stores the city or district row.
 * Resolves district vs. neighborhood conflicts: whole-district replaces individual neighborhoods
 * of the same district, and adding specific neighborhoods replaces a whole-district row for that district. */
export function appendDemandLocations(
  existing: readonly DemandLocation[],
  cityId: number | null,
  districtId: number | null,
  neighborhoodIds: readonly number[],
): DemandLocation[] {
  const city = positiveId(cityId);
  const district = positiveId(districtId);
  const neighborhoods = uniquePositive(neighborhoodIds);
  if (neighborhoodIds.length > 0 && neighborhoods.length === 0) return [...existing];
  if (neighborhoods.length > 0) {
    const base = district != null
      ? existing.filter((row) => !(row.district_id === district && row.neighborhood_id == null))
      : existing;
    const rows = neighborhoods.map((neighborhoodId) => locationRow(city, district, neighborhoodId));
    return mergeLocations(base, rows);
  }
  if (district != null) {
    const base = existing.filter((row) => !(row.district_id === district && row.neighborhood_id != null));
    return mergeLocations(base, [locationRow(city, district, null)]);
  }
  if (city != null) {
    return mergeLocations(existing, [locationRow(city, null, null)]);
  }
  return [...existing];
}

/** District-wide row: city + district, neighborhood_id null. Removes individual neighborhoods of the same district. */
export function appendWholeDistrict(
  existing: readonly DemandLocation[],
  cityId: number | null,
  districtId: number | null,
): DemandLocation[] {
  if (positiveId(districtId) == null) return [...existing];
  return appendDemandLocations(existing, cityId, districtId, []);
}

export function addDemandLocationsWithNotice(
  existing: readonly DemandLocation[],
  cityId: number | null,
  districtId: number | null,
  neighborhoodIds: readonly number[],
  wholeDistrict: boolean,
): { locations: DemandLocation[]; notice: string } {
  const district = positiveId(districtId);
  const neighborhoods = uniquePositive(neighborhoodIds);
  const addingWhole = wholeDistrict || (district != null && neighborhoods.length === 0);
  if (addingWhole && district != null) {
    const hadNeighborhoods = existing.some((row) => row.district_id === district && row.neighborhood_id != null);
    const locations = appendWholeDistrict(existing, cityId, districtId);
    return {
      locations,
      notice: hadNeighborhoods ? "Bu ilçedeki tekil mahalleler kaldırılarak «tüm ilçe» eklendi." : "",
    };
  }
  if (!addingWhole && district != null && neighborhoods.length > 0) {
    const hadWhole = existing.some((row) => row.district_id === district && row.neighborhood_id == null);
    const locations = appendDemandLocations(existing, cityId, districtId, neighborhoods);
    return {
      locations,
      notice: hadWhole ? "Bu ilçenin «tüm ilçe» seçimi kaldırılarak seçilen mahalleler eklendi." : "",
    };
  }
  const locations = wholeDistrict
    ? appendWholeDistrict(existing, cityId, districtId)
    : appendDemandLocations(existing, cityId, districtId, neighborhoodIds);
  return { locations, notice: "" };
}

export function removeDemandLocation(existing: readonly DemandLocation[], index: number): DemandLocation[] {
  if (!Number.isInteger(index) || index < 0 || index >= existing.length) return [...existing];
  return existing.filter((_, itemIndex) => itemIndex !== index);
}

export function formatDemandLocationLabel(parts: {
  city: string;
  district: string;
  neighborhood: string;
  wholeDistrict: boolean;
}): string {
  const text = [parts.city, parts.district, parts.neighborhood].map((part) => part.trim()).filter(Boolean).join(" / ");
  if (!parts.wholeDistrict) return text;
  return text ? `${text} (tüm ilçe)` : "(tüm ilçe)";
}

export function emptyDemandDraft(matchNetwork = false): DemandDraft {
  return {
    contact_id: null,
    type: "sale",
    category_ids: [],
    locations: [],
    min_price: null,
    max_price: null,
    min_size: null,
    max_size: null,
    price_tolerance_percent: DEFAULT_TOLERANCE_PERCENT,
    // null: the price tolerance also applies to m².
    m2_tolerance_percent: null,
    price_is_deal_breaker: false,
    size_is_deal_breaker: false,
    duration_days: DEFAULT_DEMAND_DURATION_DAYS,
    purpose: "",
    roi_years: null,
    pets: "",
    max_building_age: null,
    notes: "",
    match_network: matchNetwork,
    is_pool: false,
    attributes: [],
  };
}

export function demandAttributeSchemaPath(categoryId: number, type: DemandType = ""): string {
  return `categories/${categoryId}/attributes?context=demand${type ? `&type=${type}` : ""}`;
}

export function toggleCategoryId(ids: readonly number[], id: number): number[] {
  if (!Number.isInteger(id) || id <= 0) return [...ids];
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export function parseDemandAttributes(payload: unknown): DemandAttributeDef[] {
  const rows = attributeRows(payload);
  const defs: DemandAttributeDef[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    const id = asId(row.id ?? row.definition_id);
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    defs.push({
      id,
      label: textOf(row, ["label", "name", "title"]) || String(id),
      kind: attributeKind(row),
      options: choiceOptions(row),
      name: textOf(row, ["name"]),
      order: asNumber(row.demand_sort_order) ?? asNumber(row.sort_order) ?? 0,
      parentId: asId(row.parent_id),
      showWhen: row.show_when_value == null ? "" : String(row.show_when_value),
      trigger: textOf(row, ["system_trigger"]),
      critical: isTrue(row.is_room_count) || isTrue(row.is_building_age),
    });
  }
  return defs.sort((a, b) => a.order - b.order || a.id - b.id);
}

/** An update sends empty fields as null, so a cleared field is also cleared on the server. */
export function demandPayload(draft: DemandDraft, mode: "create" | "update" = "create"): Record<string, unknown> {
  const update = mode === "update";
  const body: Record<string, unknown> = { match_network: draft.match_network };
  const put = (key: string, value: unknown) => {
    if (value != null) body[key] = value;
    else if (update) body[key] = null;
  };
  if (draft.contact_id != null && draft.contact_id > 0) body.contact_id = draft.contact_id;
  if (draft.type === "sale" || draft.type === "rent") body.type = draft.type;
  if (draft.category_ids.length > 0) {
    body.category_ids = draft.category_ids;
    body.category_id = draft.category_ids[0];
  }
  const locations = draft.locations.map(compactLocation).filter((row) => row != null);
  if (locations.length > 0) body.locations = locations;
  put("min_price", finite(draft.min_price));
  put("max_price", finite(draft.max_price));
  put("min_size", rounded(draft.min_size));
  put("max_size", rounded(draft.max_size));
  body.price_tolerance_percent = rounded(draft.price_tolerance_percent) ?? DEFAULT_TOLERANCE_PERCENT;
  body.m2_tolerance_percent = rounded(draft.m2_tolerance_percent);
  body.price_is_deal_breaker = draft.price_is_deal_breaker && hasRange(draft.min_price, draft.max_price);
  body.size_is_deal_breaker = draft.size_is_deal_breaker && hasRange(draft.min_size, draft.max_size);
  if (!update) {
    if (draft.duration_days != null) body.duration_days = Math.round(draft.duration_days);
    if (draft.is_pool) {
      body.is_pool = true;
      body.assigned_to = null;
    }
  }
  put("purpose", draft.purpose || null);
  put("roi_years", draft.roi_years != null && draft.roi_years >= 1 && draft.roi_years <= 50 ? Math.round(draft.roi_years) : null);
  put("pets", draft.pets || null);
  put("max_building_age", typeof draft.max_building_age === "number" && draft.max_building_age >= 1 && draft.max_building_age <= 10
    ? Math.round(draft.max_building_age)
    : null);
  put("notes", draft.notes.trim() || null);
  const attributes = draft.attributes.filter(attributeFilled).map((row) => ({
    definition_id: row.definition_id,
    value: row.value,
    min_value: row.min_value,
    max_value: row.max_value,
    is_deal_breaker: row.is_deal_breaker,
  }));
  if (attributes.length > 0 || update) body.attributes = attributes;
  return body;
}

export function hasRange(min: number | null, max: number | null): boolean {
  return min != null || max != null;
}

function finite(value: number | null): number | null {
  return value != null && Number.isFinite(value) ? value : null;
}

function rounded(value: number | null): number | null {
  const number = finite(value);
  return number == null ? null : Math.round(number);
}

function isTrue(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

/** A saved demand as a form draft. */
export function demandDraftFromRecord(record: Record<string, unknown>): DemandDraft {
  const base = emptyDemandDraft(isTrue(record.match_network));
  const stored = Array.isArray(record.demand_attributes) ? record.demand_attributes : record.demandAttributes;
  const categories = Array.isArray(record.categories) ? record.categories.filter(isRecord).map((row) => row.id) : [];
  const draft = applyDemandVoiceDraft(base, {
    ...record,
    category_ids: Array.isArray(record.category_ids) && record.category_ids.length > 0 ? record.category_ids : categories,
    attributes: Array.isArray(stored)
      ? stored.filter(isRecord).map((row) => ({
          definition_id: row.definition_id ?? row.attribute_definition_id,
          value: storedValue(row.value),
          min_value: row.min_value,
          max_value: row.max_value,
          is_deal_breaker: isTrue(row.is_deal_breaker),
        }))
      : record.attributes,
  });
  return {
    ...draft,
    price_tolerance_percent: asNumber(record.price_tolerance_percent) ?? DEFAULT_TOLERANCE_PERCENT,
    m2_tolerance_percent: asNumber(record.m2_tolerance_percent),
    price_is_deal_breaker: isTrue(record.price_is_deal_breaker),
    size_is_deal_breaker: isTrue(record.size_is_deal_breaker),
  };
}

/** Multi-select answers are stored as JSON text. */
function storedValue(value: unknown): unknown {
  if (typeof value !== "string" || !value.trim().startsWith("[")) return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : value;
  } catch {
    return value;
  }
}

const IDEMPOTENCY_KEY_MAX = 64;
export const DEMAND_SAVE_HOLD_MS = 3000;
const DEMAND_MAYBE_SAVED = " Talep kaydedilmiş olabilir, listeyi kontrol edin.";

export type DemandSaveFailure = {
  status: number;
  network: boolean;
  json: boolean;
  /** Sunucu/proxy mesajı; proxy Reonix'e ulaşamayınca 422 ile kendi genel mesajını döner. */
  message?: string;
};

const PROXY_UNAVAILABLE = [
  "işlem şu anda tamamlanamadı",
  "the request could not be completed",
  "der vorgang konnte nicht abgeschlossen werden",
];

function isProxyUnavailable(failure: DemandSaveFailure): boolean {
  const text = (failure.message ?? "").toLocaleLowerCase("tr-TR");
  return PROXY_UNAVAILABLE.some((needle) => text.includes(needle));
}

/** JSON body field. The office proxy forwards the body and does not forward request headers. */
export function withIdempotencyKey(body: Record<string, unknown>, key: string): Record<string, unknown> {
  const idempotencyKey = key.trim().slice(0, IDEMPOTENCY_KEY_MAX);
  if (!idempotencyKey) return { ...body };
  return { ...body, idempotency_key: idempotencyKey };
}

export function createIdempotencyKey(read: () => string = readCryptoUuid): string {
  try {
    const value = read();
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, IDEMPOTENCY_KEY_MAX);
  } catch {
    // randomUUID is missing or failed; the fallback stays within the same 64-character limit.
  }
  return fallbackIdempotencyKey();
}

/** 422 validation opens the button immediately. Transport and server failures hold the submit lock. */
export function demandSaveIsValidation(failure: DemandSaveFailure): boolean {
  return !failure.network && failure.json && failure.status === 422 && !isProxyUnavailable(failure);
}

export function demandSaveIsUncertain(failure: DemandSaveFailure): boolean {
  if (demandSaveIsValidation(failure)) return false;
  if (failure.status === 422 && isProxyUnavailable(failure)) return true;
  if (failure.network || !failure.json) return true;
  if (failure.status === 0 || failure.status === 408 || failure.status === 429 || failure.status >= 500) return true;
  if (failure.status >= 400 && failure.status < 500) return false;
  return true;
}

export function demandSaveHoldMs(failure: DemandSaveFailure): number {
  return demandSaveIsUncertain(failure) ? DEMAND_SAVE_HOLD_MS : 0;
}

export function shouldRotateIdempotencyKey(failure: DemandSaveFailure): boolean {
  return demandSaveIsValidation(failure);
}

export function demandSaveFailureMessage(serverMessage: string, uncertain: boolean): string {
  const base = serverMessage.trim() || "Talep kaydedilemedi.";
  return uncertain ? `${base}${DEMAND_MAYBE_SAVED}` : base;
}

export function applyDemandVoiceDraft(draft: DemandDraft, resolved: unknown): DemandDraft {
  if (!isRecord(resolved)) return draft;
  const next: DemandDraft = { ...draft, locations: [...draft.locations], category_ids: [...draft.category_ids], attributes: [...draft.attributes] };
  const contactId = asId(resolved.contact_id);
  if (contactId != null) next.contact_id = contactId;
  const type = resolved.type ?? resolved.portfolio_type;
  if (type === "rent" || type === "sale") next.type = type;
  const categories = categoryIdsFrom(resolved);
  if (categories.length > 0) next.category_ids = categories;
  const locations = locationsFrom(resolved);
  if (locations.length > 0) next.locations = locations;
  const minPrice = asNumber(resolved.min_price);
  const maxPrice = asNumber(resolved.max_price);
  if (minPrice != null) next.min_price = minPrice;
  if (maxPrice != null) next.max_price = maxPrice;
  const minSize = asNumber(resolved.min_size ?? resolved.min_m2);
  const maxSize = asNumber(resolved.max_size ?? resolved.max_m2);
  if (minSize != null) next.min_size = minSize;
  if (maxSize != null) next.max_size = maxSize;
  const duration = asNumber(resolved.duration_days);
  if (duration != null) next.duration_days = Math.round(duration);
  if (resolved.purpose === "yatirim" || resolved.purpose === "kullanim") next.purpose = resolved.purpose;
  const roi = asNumber(resolved.roi_years);
  if (roi != null) next.roi_years = Math.round(roi);
  if (resolved.pets === "farketmez" || resolved.pets === "evet" || resolved.pets === "hayir") next.pets = resolved.pets;
  if (resolved.max_building_age === "10+") next.max_building_age = "10+";
  else if (resolved.max_building_age === null) next.max_building_age = null;
  else {
    const age = asNumber(resolved.max_building_age);
    if (age != null) next.max_building_age = Math.round(age);
  }
  if (typeof resolved.notes === "string" && resolved.notes.trim()) next.notes = resolved.notes;
  if (typeof resolved.match_network === "boolean") next.match_network = resolved.match_network;
  const attributes = attributesFrom(resolved.attributes);
  if (attributes.length > 0) next.attributes = attributes;
  return next;
}

function attributeRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  for (const key of ["data", "attributes", "definitions", "items"]) {
    const value = payload[key];
    if (Array.isArray(value)) return value.filter(isRecord);
    if (isRecord(value) && Array.isArray(value.data)) return value.data.filter(isRecord);
  }
  return [];
}

function attributeKind(row: Record<string, unknown>): DemandAttributeDef["kind"] {
  const raw = String(row.input_type ?? row.type ?? row.kind ?? "").toLocaleLowerCase("tr-TR");
  if (raw.includes("bool")) return "bool";
  if (raw.includes("multi") || raw.includes("checkbox") || raw.includes("select") || raw.includes("choice") || raw.includes("enum")) return "multi";
  if (choiceOptions(row).length > 0) return "multi";
  if (/range|between|int|number|numeric|decimal|m2|price/.test(raw) || row.is_range === true) return "range";
  return "text";
}

function choiceOptions(row: Record<string, unknown>): string[] {
  const source = storedValue(row.options ?? row.choices ?? row.values ?? row.enum);
  if (!Array.isArray(source)) return [];
  const options = source.flatMap((item) => {
    if (typeof item === "number") return [String(item)];
    if (typeof item === "string" && item.trim()) return [item];
    if (isRecord(item)) {
      const label = textOf(item, ["label", "name", "value", "title"]);
      return label ? [label] : [];
    }
    return [];
  });
  return [...new Set(options)];
}

function locationRow(cityId: number | null, districtId: number | null, neighborhoodId: number | null): DemandLocation {
  return { city_id: cityId, district_id: districtId, neighborhood_id: neighborhoodId, complex_id: null };
}

function mergeLocations(existing: readonly DemandLocation[], rows: DemandLocation[]): DemandLocation[] {
  if (rows.length === 0) return [...existing];
  const seen = new Set(existing.map(demandLocationKey));
  const next = [...existing];
  let added = false;
  for (const row of rows) {
    const key = demandLocationKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(row);
    added = true;
  }
  return added ? next : [...existing];
}

function uniquePositive(values: readonly number[]): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const value of values) {
    if (!Number.isInteger(value) || value <= 0 || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function positiveId(value: number | null): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function readCryptoUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.randomUUID !== "function") {
    throw new Error("missing");
  }
  return cryptoApi.randomUUID();
}

function fallbackIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function compactLocation(row: DemandLocation): Record<string, number> | null {
  const out: Record<string, number> = {};
  if (row.city_id && row.city_id > 0) out.city_id = row.city_id;
  if (row.district_id && row.district_id > 0) out.district_id = row.district_id;
  if (row.neighborhood_id && row.neighborhood_id > 0) out.neighborhood_id = row.neighborhood_id;
  if (row.complex_id && row.complex_id > 0) out.complex_id = row.complex_id;
  return Object.keys(out).length > 0 ? out : null;
}

export function attributeFilled(row: DemandAttributeValue): boolean {
  if (row.min_value != null || row.max_value != null) return true;
  if (Array.isArray(row.value)) return row.value.length > 0;
  return typeof row.value === "string" ? row.value.trim() !== "" : row.value != null;
}

function categoryIdsFrom(resolved: Record<string, unknown>): number[] {
  const ids: number[] = [];
  const seen = new Set<number>();
  const push = (value: unknown) => {
    const id = asId(value);
    if (id != null && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  if (Array.isArray(resolved.category_ids)) resolved.category_ids.forEach(push);
  push(resolved.category_id);
  return ids;
}

function locationsFrom(resolved: Record<string, unknown>): DemandLocation[] {
  if (Array.isArray(resolved.locations)) {
    return resolved.locations.filter(isRecord).map((row) => ({
      city_id: asId(row.city_id),
      district_id: asId(row.district_id),
      neighborhood_id: asId(row.neighborhood_id),
      complex_id: asId(row.complex_id),
    })).filter((row) => row.city_id != null || row.district_id != null || row.neighborhood_id != null || row.complex_id != null);
  }
  const single: DemandLocation = {
    city_id: asId(resolved.city_id),
    district_id: asId(resolved.district_id),
    neighborhood_id: asId(resolved.neighborhood_id),
    complex_id: asId(resolved.complex_id),
  };
  return single.city_id || single.district_id || single.neighborhood_id || single.complex_id ? [single] : [];
}

function attributesFrom(value: unknown): DemandAttributeValue[] {
  if (Array.isArray(value)) {
    return value.filter(isRecord).flatMap((row) => {
      const definitionId = asId(row.definition_id ?? row.id);
      if (definitionId == null) return [];
      return [{
        definition_id: definitionId,
        value: Array.isArray(row.value) ? row.value.map(String) : (row.value == null ? null : String(row.value)),
        min_value: asNumber(row.min_value ?? row.min),
        max_value: asNumber(row.max_value ?? row.max),
        is_deal_breaker: row.is_deal_breaker === true,
      }];
    });
  }
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([key, raw]) => {
    const definitionId = asId(key);
    if (definitionId == null) return [];
    if (isRecord(raw)) {
      return [{
        definition_id: definitionId,
        value: Array.isArray(raw.value) ? raw.value.map(String) : (raw.value == null ? null : String(raw.value)),
        min_value: asNumber(raw.min_value ?? raw.min),
        max_value: asNumber(raw.max_value ?? raw.max),
        is_deal_breaker: raw.is_deal_breaker === true,
      }];
    }
    if (Array.isArray(raw)) return [{ definition_id: definitionId, value: raw.map(String), min_value: null, max_value: null, is_deal_breaker: false }];
    if (raw == null || raw === "") return [];
    return [{ definition_id: definitionId, value: String(raw), min_value: null, max_value: null, is_deal_breaker: false }];
  });
}

function asId(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : typeof value === "number" ? value : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function textOf(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export const DEMAND_PAGE_SIZE = 20;

export type OfficeDemandFilters = {
  search: string;
  status: string;
  purpose: string;
  roi_years: string;
  pets: string;
  max_building_age: string;
};

export const OFFICE_DEMAND_FILTER_DEFAULTS: OfficeDemandFilters = {
  search: "",
  status: "",
  purpose: "",
  roi_years: "",
  pets: "",
  max_building_age: "",
};

export function officeDemandQuery(values: OfficeDemandFilters): string {
  const params = new URLSearchParams();
  if (values.search.trim()) params.set("search", values.search.trim());
  if (values.status === "active" || values.status === "closed" || values.status === "expired") params.set("status", values.status);
  if (values.purpose === "yatirim" || values.purpose === "kullanim") params.set("purpose", values.purpose);
  if (values.pets === "farketmez" || values.pets === "evet" || values.pets === "hayir") params.set("pets", values.pets);
  const roi = Number(values.roi_years);
  if (values.roi_years.trim() !== "" && Number.isInteger(roi) && roi >= 1 && roi <= 50) params.set("roi_years", String(roi));
  const age = Number(values.max_building_age);
  if (values.max_building_age.trim() !== "" && Number.isInteger(age) && age >= 1 && age <= 10) params.set("max_building_age", String(age));
  const query = params.toString();
  return query ? `demands?${query}` : "demands";
}

/** One page of a filtered demand list. */
export function officeDemandPagePath(base: string, page: number): string {
  return `${base}${base.includes("?") ? "&" : "?"}page=${page > 1 ? page : 1}&limit=${DEMAND_PAGE_SIZE}`;
}

export function demandChoiceLabel(kind: "purpose" | "pets" | "age", value: unknown): string {
  if (kind === "purpose") {
    if (value === "yatirim") return "Yatırım";
    if (value === "kullanim") return "Kullanım";
  }
  if (kind === "pets") {
    if (value === "farketmez") return "Farketmez";
    if (value === "evet") return "Evet";
    if (value === "hayir") return "Hayır";
  }
  if (kind === "age") {
    const age = typeof value === "number" ? value : Number(value);
    if (Number.isInteger(age) && age >= 1 && age <= 10) return String(age);
  }
  return "—";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

export type DemandListRowView = {
  id: string;
  title: string;
  note: string;
  contact: string;
  location: string;
  budget: string;
  date: string;
  statusLabel: string;
};

export type DemandDetailView = {
  id: string;
  statusLabel: string;
  typeLabel: string;
  categories: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  consultantName: string;
  locations: string[];
  budget: string;
  size: string;
  purpose: string;
  roiYears: string;
  pets: string;
  maxBuildingAge: string;
  createdAt: string;
  expiresAt: string;
  notes: string;
  attributes: Array<{ label: string; value: string }>;
};

const DEMAND_STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  closed: "Kapalı",
  passive: "Pasif",
  pending_closing_approval: "Kapanış Onayı Bekliyor",
  expired: "Süresi Doldu",
  cancelled: "İptal",
};

export function demandStatusLabel(status: unknown): string {
  const key = typeof status === "string" ? status.trim().toLowerCase() : "";
  if (!key) return "—";
  return DEMAND_STATUS_LABELS[key] ?? key;
}

export function demandTypeLabel(type: unknown): string {
  if (type === "sale") return "Satılık";
  if (type === "rent") return "Kiralık";
  return "";
}

function cleanStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatPerson(value: unknown): string {
  if (!isRecord(value)) return "";
  const full = `${cleanStr(value.first_name)} ${cleanStr(value.last_name)}`.trim();
  return full || cleanStr(value.name);
}

function formatCategoryNames(row: Record<string, unknown>): string {
  const names: string[] = [];
  if (Array.isArray(row.categories)) {
    for (const item of row.categories) {
      if (isRecord(item)) {
        const name = cleanStr(item.name) || cleanStr(item.label);
        if (name && !names.includes(name)) names.push(name);
      }
    }
  }
  if (names.length === 0 && isRecord(row.category)) {
    const name = cleanStr(row.category.name) || cleanStr(row.category.label);
    if (name) names.push(name);
  }
  if (names.length === 0) {
    const fallback = cleanStr(row.property_type);
    if (fallback) names.push(fallback);
  }
  return names.join(", ");
}

function formatDemandLocationEntries(row: Record<string, unknown>): string[] {
  const entries: string[] = [];
  if (Array.isArray(row.locations)) {
    for (const loc of row.locations) {
      if (!isRecord(loc)) continue;
      const city = cleanStr(loc.city_name) || (isRecord(loc.city) ? cleanStr(loc.city.name) : "");
      const district = cleanStr(loc.district_name) || (isRecord(loc.district) ? cleanStr(loc.district.name) : "");
      const neighborhood = cleanStr(loc.neighborhood_name) || (isRecord(loc.neighborhood) ? cleanStr(loc.neighborhood.name) : "");
      const wholeDistrict = loc.district_id != null && loc.neighborhood_id == null;
      const label = formatDemandLocationLabel({ city, district, neighborhood, wholeDistrict });
      if (label && !entries.includes(label)) entries.push(label);
    }
  }
  if (entries.length === 0) {
    const city = cleanStr(row.province) || cleanStr(row.city_name);
    const district = cleanStr(row.district_name);
    const fallback = [city, district].filter(Boolean).join(" / ");
    if (fallback) entries.push(fallback);
  }
  return entries;
}

function formatMoneyAmount(value: unknown, currency = "TRY"): string {
  const num = asNumber(value);
  if (num == null) return "";
  const formatted = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(num);
  return currency === "TRY" ? `${formatted} TL` : `${formatted} ${currency}`;
}

function formatRange(min: unknown, max: unknown, fmt: (v: unknown) => string): string {
  const a = fmt(min);
  const b = fmt(max);
  if (a && b) return `${a} – ${b}`;
  if (a) return `En az ${a}`;
  if (b) return `En fazla ${b}`;
  return "";
}

function attributeText(value: unknown): string {
  const stored = storedValue(value);
  if (Array.isArray(stored)) return stored.map(String).join(", ");
  const plain = String(stored).trim();
  return plain === "true" ? "Evet" : plain === "false" ? "Hayır" : plain;
}

function formatTrDate(value: unknown): string {
  const raw = cleanStr(value);
  if (!raw) return "—";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDemandListRow(row: Record<string, unknown>): DemandListRowView {
  const id = row.id != null ? String(row.id) : "";
  const typeText = demandTypeLabel(row.type);
  const categories = formatCategoryNames(row);
  const titleParts = [id ? `#${id}` : "", typeText, categories].filter(Boolean);
  const note = cleanStr(row.notes);
  const contact = cleanStr(row.contact_name) || formatPerson(row.contact) || "—";
  const locations = formatDemandLocationEntries(row);
  const location = locations.length === 0
    ? "—"
    : locations.length === 1
      ? locations[0]
      : `${locations[0]} (+${locations.length - 1})`;
  const currency = cleanStr(row.currency) || "TRY";
  const budget = formatRange(row.min_price, row.max_price, (v) => formatMoneyAmount(v, currency)) || "—";
  const statusLabel = cleanStr(row.status_label) || demandStatusLabel(row.status);

  return {
    id,
    title: titleParts.join(" · ") || (id ? `Talep #${id}` : "Talep"),
    note: note.length > 80 ? `${note.slice(0, 77)}…` : note,
    contact,
    location,
    budget,
    date: formatTrDate(row.created_at),
    statusLabel,
  };
}

export function formatDemandDetail(row: Record<string, unknown>): DemandDetailView {
  const id = row.id != null ? String(row.id) : "";
  const contactObj = isRecord(row.contact) ? row.contact : null;
  const assignedObj = isRecord(row.assigned_to) ? row.assigned_to : (isRecord(row.assignedTo) ? row.assignedTo : null);
  const currency = cleanStr(row.currency) || "TRY";
  const budget = formatRange(row.min_price, row.max_price, (v) => formatMoneyAmount(v, currency)) || "—";
  const size = formatRange(row.min_size, row.max_size, (v) => {
    const n = asNumber(v);
    return n == null ? "" : `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n)} m²`;
  }) || "—";

  const purpose = cleanStr(row.purpose_label) || demandChoiceLabel("purpose", row.purpose);
  const pets = cleanStr(row.pets_label) || demandChoiceLabel("pets", row.pets);
  const maxBuildingAge = cleanStr(row.max_building_age_label)
    || (row.max_building_age == null || row.max_building_age === "" ? "—" : demandChoiceLabel("age", row.max_building_age));

  const rawAttrs = Array.isArray(row.demand_attributes)
    ? row.demand_attributes
    : (Array.isArray(row.demandAttributes) ? row.demandAttributes : []);
  const attributes: Array<{ label: string; value: string }> = [];
  for (const attr of rawAttrs) {
    if (!isRecord(attr)) continue;
    const def = isRecord(attr.definition) ? attr.definition : null;
    const label = cleanStr(attr.label) || cleanStr(attr.name) || (def ? cleanStr(def.label) || cleanStr(def.name) : "");
    if (!label) continue;
    const val = attr.value != null && String(attr.value).trim() !== ""
      ? attributeText(attr.value)
      : formatRange(attr.min_value, attr.max_value, (v) => (v == null || v === "" ? "" : String(v)));
    if (val) attributes.push({ label, value: val });
  }

  return {
    id,
    statusLabel: cleanStr(row.status_label) || demandStatusLabel(row.status),
    typeLabel: demandTypeLabel(row.type) || "—",
    categories: formatCategoryNames(row) || "—",
    contactId: contactObj && contactObj.id != null ? String(contactObj.id) : "",
    contactName: cleanStr(row.contact_name) || formatPerson(contactObj) || "—",
    contactPhone: contactObj ? cleanStr(contactObj.phone) : "",
    contactEmail: contactObj ? cleanStr(contactObj.email) : "",
    consultantName: cleanStr(row.consultant_name) || formatPerson(assignedObj) || "—",
    locations: formatDemandLocationEntries(row),
    budget,
    size,
    purpose,
    roiYears: row.roi_years == null || row.roi_years === "" ? "—" : `${row.roi_years} yıl`,
    pets,
    maxBuildingAge,
    createdAt: formatTrDate(row.created_at),
    expiresAt: row.expires_at ? formatTrDate(row.expires_at) : "—",
    notes: cleanStr(row.notes),
    attributes,
  };
}
