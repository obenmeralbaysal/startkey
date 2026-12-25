import {
  addDemandLocationsWithNotice,
  attributeFilled,
  hasRange,
  type DemandAttributeDef,
  type DemandAttributeValue,
  type DemandDraft,
  type DemandLocation,
} from "./demand-form.ts";

export type DemandStep = "contact" | "category" | "details" | "done";

export const TOLERANCE_OPTIONS = [
  { value: 0, label: "%0 · Katı" },
  { value: 5, label: "%5 · Sıkı" },
  { value: 10, label: "%10 · Önerilen" },
  { value: 15, label: "%15" },
  { value: 20, label: "%20 · Esnek" },
  { value: 30, label: "%30 · Çok esnek" },
];

export const DURATION_OPTIONS = [
  { value: 15, label: "15 gün" },
  { value: 30, label: "30 gün (Önerilen)" },
  { value: 60, label: "60 gün" },
  { value: 90, label: "90 gün" },
  { value: 180, label: "180 gün" },
];

/** A stored value outside the list stays selectable. */
export function withCurrent(options: { value: number; label: string }[], current: number | null, unit: (value: number) => string) {
  if (current == null || options.some((row) => row.value === current)) return options;
  return [...options, { value: current, label: unit(current) }].sort((a, b) => a.value - b.value);
}

/** The first step that still needs an answer. */
export function nextDemandStep(draft: DemandDraft, editing: boolean): DemandStep {
  if (!editing && draft.contact_id == null) return "contact";
  return draft.category_ids.length === 0 ? "category" : "details";
}

export type CategoryNode = { id: number; name: string; path: string; children: CategoryNode[] };

export function categoryTree(payload: unknown, prefix = ""): CategoryNode[] {
  const source = Array.isArray(payload) ? payload : isRecord(payload) && Array.isArray(payload.data) ? payload.data : [];
  return source.filter(isRecord).flatMap((row) => {
    const id = Number(row.id);
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!Number.isInteger(id) || id <= 0 || !name) return [];
    const path = prefix ? `${prefix} › ${name}` : name;
    const children = Array.isArray(row.children) ? row.children : row.all_children;
    return [{ id, name, path, children: categoryTree(children, path) }];
  });
}

/** Every level in tree order, for filters where a parent also covers the levels below it. */
export function flatCategories(tree: readonly CategoryNode[]): { id: string; path: string }[] {
  return tree.flatMap((node) => [{ id: String(node.id), path: node.path }, ...flatCategories(node.children)]);
}

export function findCategory(tree: readonly CategoryNode[], id: number): CategoryNode | null {
  for (const node of tree) {
    const found = node.id === id ? node : findCategory(node.children, id);
    if (found) return found;
  }
  return null;
}

/** Only the last level can be selected; search shows it with its full path. */
export function searchLeafCategories(tree: readonly CategoryNode[], query: string): CategoryNode[] {
  const words = query.trim().toLocaleLowerCase("tr-TR").split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const leaves = (nodes: readonly CategoryNode[]): CategoryNode[] =>
    nodes.flatMap((node) => (node.children.length > 0 ? leaves(node.children) : [node]));
  return leaves(tree).filter((node) => {
    const path = node.path.toLocaleLowerCase("tr-TR");
    return words.every((word) => path.includes(word));
  });
}

export function complexSelected(draft: Pick<DemandDraft, "locations">): boolean {
  return draft.locations.some((row) => row.complex_id != null);
}

/** A field that the selected complex answers by itself. */
export function boundValue(def: DemandAttributeDef, inComplex: boolean): "true" | "false" | null {
  if (!inComplex) return null;
  if (def.trigger === "BIND_TRUE_ON_COMPLEX_SELECTED") return "true";
  if (def.trigger === "BIND_FALSE_ON_COMPLEX_SELECTED") return "false";
  return null;
}

function isSquareMeter(def: DemandAttributeDef): boolean {
  return /m²|m2|metrekare/.test(`${def.label} ${def.name}`.toLocaleLowerCase("tr-TR"));
}

function parentAllows(def: DemandAttributeDef, defs: readonly DemandAttributeDef[], values: readonly DemandAttributeValue[]): boolean {
  if (def.parentId == null) return true;
  const parent = defs.find((row) => row.id === def.parentId);
  if (!parent || !parentAllows(parent, defs, values)) return false;
  const value = values.find((row) => row.definition_id === parent.id)?.value;
  if (Array.isArray(value)) return value.includes(def.showWhen);
  return value != null && value !== "" && plainBool(value) === plainBool(def.showWhen);
}

/** The m² range has its own fields, so an m² attribute is not asked twice. */
export function visibleDemandAttributes(
  defs: readonly DemandAttributeDef[],
  values: readonly DemandAttributeValue[],
  inComplex: boolean,
): DemandAttributeDef[] {
  return defs.filter((def) =>
    !isSquareMeter(def)
    && !(inComplex && def.trigger === "HIDE_ON_COMPLEX_SELECTED")
    && parentAllows(def, defs, values));
}

/** Fits the answers to the loaded fields: shape, answers set by the complex, and answers of hidden fields. */
export function fitDemandAttributes(
  defs: readonly DemandAttributeDef[],
  values: readonly DemandAttributeValue[],
  inComplex: boolean,
  keepUnknown = false,
): DemandAttributeValue[] {
  let next = values.flatMap((row) => {
    const def = defs.find((item) => item.id === row.definition_id);
    if (!def) return keepUnknown ? [row] : [];
    const fitted = fitValue(def, row);
    return attributeFilled(fitted) ? [fitted] : [];
  });
  for (const def of defs) {
    const bound = boundValue(def, inComplex);
    if (bound == null) continue;
    const old = next.find((row) => row.definition_id === def.id);
    if (old?.value === bound) continue;
    next = [
      ...next.filter((row) => row !== old),
      { definition_id: def.id, value: bound, min_value: null, max_value: null, is_deal_breaker: old?.is_deal_breaker ?? false },
    ];
  }
  const shown = new Set(visibleDemandAttributes(defs, next, inComplex).map((def) => def.id));
  next = next.filter((row) => {
    const def = defs.find((item) => item.id === row.definition_id);
    return !def || isSquareMeter(def) || shown.has(def.id);
  });
  return JSON.stringify(next) === JSON.stringify(values) ? values as DemandAttributeValue[] : next;
}

function fitValue(def: DemandAttributeDef, row: DemandAttributeValue): DemandAttributeValue {
  if (def.kind === "multi" && typeof row.value === "string" && row.value) return { ...row, value: [row.value] };
  if (def.kind === "range" && typeof row.value === "string" && row.min_value == null && row.max_value == null) {
    // One spoken number is an upper limit, as in Reonix.
    const number = row.value.trim() === "" ? NaN : Number(row.value);
    return { ...row, value: null, max_value: Number.isFinite(number) ? number : null };
  }
  if (def.kind === "bool" && row.value != null) {
    const plain = plainBool(String(row.value));
    return { ...row, value: plain === "true" || plain === "false" ? plain : null };
  }
  return row;
}

function plainBool(value: string): string {
  const plain = value.trim().toLocaleLowerCase("tr-TR");
  if (plain === "1" || plain === "evet") return "true";
  if (plain === "0" || plain === "hayır") return "false";
  return plain;
}

export type DemandProblem = {
  step: Exclude<DemandStep, "done">;
  /** data-field of the wrong field. */
  field: string;
  /** Name for the missing fields message; empty when the value is wrong, not missing. */
  label: string;
  message: string;
};

/** The same rules as Reonix: matching must not read an empty criterion as «fark etmez». */
export function demandProblems(
  draft: DemandDraft,
  defs: readonly DemandAttributeDef[],
  options: { editing: boolean; contactEmail?: string } = { editing: false },
): DemandProblem[] {
  const list: DemandProblem[] = [];
  const add = (step: DemandProblem["step"], field: string, label: string, message: string) => list.push({ step, field, label, message });
  if (!options.editing && draft.contact_id == null) add("contact", "contact", "Müşteri", "Müşteri seçin veya oluşturun.");
  if (draft.category_ids.length === 0) add("category", "category", "Kategori", "En az bir kategori seçin.");
  if (!options.editing && draft.is_pool && options.contactEmail === "") {
    add("details", "pool", "", "Havuz talebi için müşterinin e-posta adresi zorunludur.");
  }
  if (draft.type === "") add("details", "type", "İşlem türü", "Satılık veya kiralık seçin.");
  if (!(draft.min_price ?? 0) && !(draft.max_price ?? 0)) add("details", "price", "Fiyat", "Alt veya üst fiyat girin.");
  else if (reversed(draft.min_price, draft.max_price)) add("details", "price", "", "Max fiyat, min fiyattan küçük olamaz.");
  if (reversed(draft.min_size, draft.max_size)) add("details", "size", "", "Max m², min m²'den küçük olamaz.");
  if (!draft.locations.some((row) => row.city_id != null)) add("details", "location", "Konum", "En az bir lokasyon seçin.");
  for (const def of visibleDemandAttributes(defs, draft.attributes, complexSelected(draft))) {
    const row = draft.attributes.find((item) => item.definition_id === def.id);
    if (def.critical && !(row && attributeFilled(row))) add("details", `attribute-${def.id}`, def.label, `${def.label} zorunludur.`);
    else if (row && reversed(row.min_value, row.max_value)) {
      add("details", `attribute-${def.id}`, "", `${def.label}: en çok değeri en az değerinden küçük olamaz.`);
    }
  }
  return list;
}

function reversed(min: number | null, max: number | null): boolean {
  return min != null && max != null && max < min;
}

/** «Olmazsa olmaz» has no meaning on an empty range. */
export function withoutEmptyLocks(draft: DemandDraft): DemandDraft {
  return {
    ...draft,
    price_is_deal_breaker: draft.price_is_deal_breaker && hasRange(draft.min_price, draft.max_price),
    size_is_deal_breaker: draft.size_is_deal_breaker && hasRange(draft.min_size, draft.max_size),
  };
}

export type VoiceChoice = { label: string; id: number | null; location: DemandLocation };
export type VoiceQuestion = { field: "category" | "location" | "complex"; question: string; choices: VoiceChoice[] };

/** Speech that fits more than one category, place or complex; the user picks. The contact has its own window. */
export function voiceQuestions(resolved: unknown): VoiceQuestion[] {
  const source = isRecord(resolved) && Array.isArray(resolved.ambiguities) ? resolved.ambiguities.filter(isRecord) : [];
  return source.flatMap((row) => {
    const field = row.field;
    if (field !== "category" && field !== "location" && field !== "complex") return [];
    const choices = (Array.isArray(row.candidates) ? row.candidates : []).filter(isRecord).flatMap((item) => {
      const label = typeof item.label === "string" ? item.label.trim() : "";
      const id = positive(item.id);
      const location = {
        city_id: positive(item.city_id),
        district_id: positive(item.district_id),
        neighborhood_id: positive(item.neighborhood_id),
        complex_id: field === "complex" ? positive(item.complex_id) ?? id : positive(item.complex_id),
      };
      const usable = field === "category" ? id != null : location.city_id != null;
      return label && usable ? [{ label, id, location }] : [];
    });
    if (choices.length === 0) return [];
    const spoken = typeof row.spoken === "string" ? row.spoken.trim() : "";
    const asked = typeof row.question === "string" ? row.question.trim() : "";
    return [{ field, question: asked || `«${spoken}» için hangisi?`, choices }];
  });
}

export function applyVoiceChoice(draft: DemandDraft, field: VoiceQuestion["field"], choice: VoiceChoice): DemandDraft {
  if (field === "category") {
    if (choice.id == null || draft.category_ids.includes(choice.id)) return draft;
    return { ...draft, category_ids: [...draft.category_ids, choice.id] };
  }
  const place = choice.location;
  if (place.complex_id != null) return { ...draft, locations: placeComplex(draft.locations, place) };
  const added = addDemandLocationsWithNotice(
    draft.locations, place.city_id, place.district_id, place.neighborhood_id != null ? [place.neighborhood_id] : [], false,
  );
  return { ...draft, locations: added.locations };
}

/** The complex refines the row of its own neighborhood; without one it becomes a new row. */
export function placeComplex(rows: readonly DemandLocation[], place: DemandLocation): DemandLocation[] {
  if (rows.some((row) => row.complex_id === place.complex_id)) return [...rows];
  const index = rows.findIndex((row) => row.neighborhood_id === place.neighborhood_id && row.complex_id == null);
  return index < 0 ? [...rows, place] : rows.map((row, at) => (at === index ? place : row));
}

/** What the speech service could not use, in its own words. */
export function voiceNotes(resolved: unknown): string[] {
  if (!isRecord(resolved)) return [];
  const texts = (value: unknown) => (Array.isArray(value) ? value : []).flatMap((item) => {
    if (typeof item === "string") return item.trim() ? [item.trim()] : [];
    if (!isRecord(item)) return [];
    const found = [item.message, item.reason, item.label, item.spoken].find((part) => typeof part === "string" && part.trim() !== "");
    return typeof found === "string" ? [found.trim()] : [];
  });
  return [...new Set([...texts(resolved.warnings), ...texts(resolved.skipped)])];
}

/** Complex names arrive with a saved demand or with speech; there is no list to look them up in. */
export function complexNames(source: unknown): Record<number, string> {
  const names: Record<number, string> = {};
  const locations = isRecord(source) && Array.isArray(source.locations) ? source.locations.filter(isRecord) : [];
  for (const row of locations) {
    const id = positive(row.complex_id);
    const complex = isRecord(row.complex) ? row.complex.name : null;
    const name = typeof row.complex_name === "string" ? row.complex_name : complex;
    if (id != null && typeof name === "string" && name.trim()) names[id] = name.trim();
  }
  return names;
}

const GROUPED = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });

export function groupedNumber(value: number | null): string {
  return value == null ? "" : GROUPED.format(value);
}

export function parseGrouped(text: string): number | null {
  // Tutar kuruşsuz girilir; virgülden sonrası yok sayılır.
  const digits = text.split(",")[0].replace(/\D/g, "").slice(0, 13);
  return digits === "" ? null : Number(digits);
}

function positive(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isInteger(number) && number > 0 ? number : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
