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
  kind: "text" | "number" | "range" | "choice" | "multi";
  options: string[];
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
  attributes: DemandAttributeValue[];
};

export const DEFAULT_DEMAND_DURATION_DAYS = 30;
export const DEFAULT_TOLERANCE_PERCENT = 10;

export function emptyLocation(): DemandLocation {
  return { city_id: null, district_id: null, neighborhood_id: null, complex_id: null };
}

export function emptyDemandDraft(matchNetwork = false): DemandDraft {
  return {
    contact_id: null,
    type: "",
    category_ids: [],
    locations: [],
    min_price: null,
    max_price: null,
    min_size: null,
    max_size: null,
    price_tolerance_percent: DEFAULT_TOLERANCE_PERCENT,
    m2_tolerance_percent: DEFAULT_TOLERANCE_PERCENT,
    price_is_deal_breaker: false,
    size_is_deal_breaker: false,
    duration_days: DEFAULT_DEMAND_DURATION_DAYS,
    purpose: "",
    roi_years: null,
    pets: "",
    max_building_age: null,
    notes: "",
    match_network: matchNetwork,
    attributes: [],
  };
}

/** StartKey never blocks submit; empty criteria match everything. */
export function demandFormBlocks(_draft: DemandDraft): string[] {
  return [];
}

export function demandAttributeSchemaPath(categoryId: number): string {
  return `categories/${categoryId}/attributes?context=demand`;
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
    });
  }
  return defs;
}

export function demandPayload(draft: DemandDraft): Record<string, unknown> {
  const body: Record<string, unknown> = { match_network: draft.match_network };
  if (draft.contact_id != null && draft.contact_id > 0) body.contact_id = draft.contact_id;
  if (draft.type === "sale" || draft.type === "rent") body.type = draft.type;
  if (draft.category_ids.length > 0) {
    body.category_ids = draft.category_ids;
    body.category_id = draft.category_ids[0];
  }
  const locations = draft.locations.map(compactLocation).filter((row) => row != null);
  if (locations.length > 0) body.locations = locations;
  assignNumber(body, "min_price", draft.min_price);
  assignNumber(body, "max_price", draft.max_price);
  assignNumber(body, "min_size", draft.min_size);
  assignNumber(body, "max_size", draft.max_size);
  assignInteger(body, "price_tolerance_percent", draft.price_tolerance_percent);
  assignInteger(body, "m2_tolerance_percent", draft.m2_tolerance_percent);
  if (draft.price_is_deal_breaker) body.price_is_deal_breaker = true;
  if (draft.size_is_deal_breaker) body.size_is_deal_breaker = true;
  assignInteger(body, "duration_days", draft.duration_days);
  if (draft.purpose === "yatirim" || draft.purpose === "kullanim") body.purpose = draft.purpose;
  if (draft.roi_years != null && draft.roi_years >= 1 && draft.roi_years <= 50) body.roi_years = Math.round(draft.roi_years);
  if (draft.pets === "farketmez" || draft.pets === "evet" || draft.pets === "hayir") body.pets = draft.pets;
  if (typeof draft.max_building_age === "number" && draft.max_building_age >= 1 && draft.max_building_age <= 10) {
    body.max_building_age = Math.round(draft.max_building_age);
  }
  if (draft.notes.trim()) body.notes = draft.notes.trim();
  const attributes = draft.attributes.filter(attributeFilled).map((row) => ({
    definition_id: row.definition_id,
    value: row.value,
    min_value: row.min_value,
    max_value: row.max_value,
    is_deal_breaker: row.is_deal_breaker,
  }));
  if (attributes.length > 0) body.attributes = attributes;
  return body;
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
  if (raw.includes("multi") || raw.includes("checkbox")) return "multi";
  if (raw.includes("range") || raw === "between" || row.is_range === true) return "range";
  if (raw.includes("select") || raw.includes("choice") || raw.includes("enum") || choiceOptions(row).length > 0) return "choice";
  if (raw.includes("int") || raw.includes("number") || raw.includes("numeric") || raw.includes("m2") || raw.includes("price")) return "number";
  return "text";
}

function choiceOptions(row: Record<string, unknown>): string[] {
  const source = row.options ?? row.choices ?? row.values ?? row.enum;
  if (!Array.isArray(source)) return [];
  return source.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [item];
    if (isRecord(item)) {
      const label = textOf(item, ["label", "name", "value", "title"]);
      return label ? [label] : [];
    }
    return [];
  });
}

function compactLocation(row: DemandLocation): Record<string, number> | null {
  const out: Record<string, number> = {};
  if (row.city_id && row.city_id > 0) out.city_id = row.city_id;
  if (row.district_id && row.district_id > 0) out.district_id = row.district_id;
  if (row.neighborhood_id && row.neighborhood_id > 0) out.neighborhood_id = row.neighborhood_id;
  if (row.complex_id && row.complex_id > 0) out.complex_id = row.complex_id;
  return Object.keys(out).length > 0 ? out : null;
}

function assignNumber(body: Record<string, unknown>, key: string, value: number | null): void {
  if (value != null && Number.isFinite(value)) body[key] = value;
}

function assignInteger(body: Record<string, unknown>, key: string, value: number | null): void {
  if (value != null && Number.isFinite(value)) body[key] = Math.round(value);
}

function attributeFilled(row: DemandAttributeValue): boolean {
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
        min_value: asNumber(row.min_value),
        max_value: asNumber(row.max_value),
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
        min_value: asNumber(raw.min_value),
        max_value: asNumber(raw.max_value),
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

export type OfficeDemandFilters = {
  purpose: string;
  roi_years: string;
  pets: string;
  max_building_age: string;
};

export const OFFICE_DEMAND_FILTER_DEFAULTS: OfficeDemandFilters = {
  purpose: "",
  roi_years: "",
  pets: "",
  max_building_age: "",
};

export function officeDemandQuery(values: OfficeDemandFilters): string {
  const params = new URLSearchParams();
  if (values.purpose === "yatirim" || values.purpose === "kullanim") params.set("purpose", values.purpose);
  if (values.pets === "farketmez" || values.pets === "evet" || values.pets === "hayir") params.set("pets", values.pets);
  const roi = Number(values.roi_years);
  if (values.roi_years.trim() !== "" && Number.isInteger(roi) && roi >= 1 && roi <= 50) params.set("roi_years", String(roi));
  if (values.max_building_age === "10+") params.set("max_building_age", "10+");
  const age = Number(values.max_building_age);
  if (values.max_building_age.trim() !== "" && Number.isInteger(age) && age >= 1 && age <= 10) params.set("max_building_age", String(age));
  const query = params.toString();
  return query ? `demands?${query}` : "demands";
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
