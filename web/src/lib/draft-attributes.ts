/** Draft-stage attribute fields for the detailed manual portfolio form (#3166). */

export type DraftDefinition = Record<string, unknown>;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function draftRequiredAttributeIds(payload: unknown): Set<number> {
  const root = record(payload);
  const data = root && record(root.data) ? record(root.data) : root;
  const list = data && Array.isArray(data.attributes) ? data.attributes : [];
  const ids = new Set<number>();
  for (const item of list) {
    const row = record(item);
    if (!row) continue;
    const stages = Array.isArray(row.stages) ? row.stages.map(String) : [];
    const id = Number(row.attribute_definition_id);
    if (stages.includes("draft") && Number.isInteger(id) && id > 0) ids.add(id);
  }
  return ids;
}

export function draftAttributeDefinitions(
  definitions: DraftDefinition[],
  requiredIds: ReadonlySet<number>,
  type: string,
  officeId: number | null,
): DraftDefinition[] {
  return definitions
    .filter((definition) => {
      const scope = definition.scope;
      if (scope === "complex") return false;
      const owner = definition.office_id;
      if (owner != null && owner !== "" && officeId != null && Number(owner) !== officeId) return false;
      const listingType = definition.listing_type;
      if (listingType != null && listingType !== "" && listingType !== type) return false;
      const id = Number(definition.id);
      return requiredIds.has(id) || (definition.inherited !== true && (definition.is_room_count === true || definition.is_building_age === true));
    })
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || Number(a.id) - Number(b.id));
}

/** Evet/Hayır alanı «1», Reonix koşulu «true» yazabilir; ikisi aynı sayılır. */
function sameCondition(value: string, expected: unknown): boolean {
  const plain = (item: string) => (item === "true" ? "1" : item === "false" ? "0" : item);
  return plain(value) === plain(String(expected ?? ""));
}

/** The rest of the category's attributes: shown on the manual form, never required there. */
export function draftOptionalDefinitions(
  definitions: DraftDefinition[],
  required: readonly DraftDefinition[],
  type: string,
  officeId: number | null,
  values: Readonly<Record<number, string>>,
): DraftDefinition[] {
  const requiredIds = new Set(required.map((definition) => Number(definition.id)));
  const byId = new Map(definitions.map((definition) => [Number(definition.id), definition]));
  const swapped = definitions.some((definition) => definition.name === "takas_kabul");
  const open = (definition: DraftDefinition, depth = 0): boolean => {
    if (!definition.parent_id) return true;
    const parentId = Number(definition.parent_id);
    const value = values[parentId] ?? "";
    if (depth > 8 || value === "" || !sameCondition(value, definition.show_when_value)) return false;
    const parent = byId.get(parentId);
    return parent ? open(parent, depth + 1) : true;
  };
  return definitions
    .filter((definition) => {
      if (requiredIds.has(Number(definition.id)) || definition.scope === "complex") return false;
      if (swapped && definition.name === "takas") return false;
      const owner = definition.office_id;
      if (owner != null && owner !== "" && officeId != null && Number(owner) !== officeId) return false;
      const listingType = definition.listing_type;
      if (listingType != null && listingType !== "" && listingType !== type) return false;
      return open(definition);
    })
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || Number(a.id) - Number(b.id));
}

export function draftChoices(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter((item) => item !== "");
  if (typeof value !== "string" || value === "") return [];
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return [];
    }
  }
  return value.split(";").map((item) => item.trim()).filter((item) => item !== "");
}

/**
 * Kategori değişince değerleri yeni kategoriye taşır. Aynı özellik (no ya da ad) ve aynı alan türü korunur;
 * yeni kategoride olmayan özellik ve listede olmayan seçenek silinir.
 */
export function carryAttributeValues(from: DraftDefinition[], to: DraftDefinition[], values: Readonly<Record<number, string>>): Record<number, string> {
  const byName = new Map(from.map((definition) => [String(definition.name ?? "").trim(), definition]));
  byName.delete("");
  const next: Record<number, string> = {};
  for (const definition of to) {
    const id = Number(definition.id);
    const source = byName.get(String(definition.name ?? "").trim());
    if (source && draftInputKind(source) !== draftInputKind(definition)) continue;
    const value = values[id] ?? (source ? values[Number(source.id)] : undefined) ?? "";
    if (value === "") continue;
    const kind = draftInputKind(definition);
    if (kind === "select" && !draftChoices(definition.options).includes(value)) continue;
    if (kind === "multiselect") {
      const options = draftChoices(definition.options);
      const kept = draftChoices(value).filter((choice) => options.includes(choice));
      if (kept.length > 0) next[id] = JSON.stringify(kept);
      continue;
    }
    next[id] = value;
  }
  return next;
}

/** Kayıtlı taslağı güncellerken artık olmayan özellikler null gider ve silinir. */
export function replacedAttributes(saved: readonly string[], attributes: Readonly<Record<string, string>>): Record<string, string | null> {
  return { ...Object.fromEntries(saved.map((id) => [id, null])), ...attributes };
}

export type DraftInputKind = "select" | "multiselect" | "boolean" | "number" | "date" | "text";

export function draftInputKind(definition: DraftDefinition): DraftInputKind {
  const inputType = String(definition.input_type ?? definition.type ?? "text");
  if (inputType === "select" && draftChoices(definition.options).length > 0) return "select";
  if (inputType === "multiselect" && draftChoices(definition.options).length > 0) return "multiselect";
  if (inputType === "boolean" || inputType === "checkbox") return "boolean";
  if (inputType === "number") return "number";
  if (inputType === "date") return "date";
  return "text";
}

export function missingDraftAttributes(definitions: DraftDefinition[], values: Readonly<Record<number, string>>): DraftDefinition[] {
  return definitions.filter((definition) => (values[Number(definition.id)] ?? "").trim() === "");
}

export function draftAttributeBody(definitions: DraftDefinition[], values: Readonly<Record<number, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const definition of definitions) {
    const id = Number(definition.id);
    const value = (values[id] ?? "").trim();
    if (value !== "") out[String(id)] = value;
  }
  return out;
}

/** Turkish list of missing draft attributes, e.g. "Metrekare (Brüt), Oda Sayısı zorunludur." */
export function missingDraftMessage(missing: DraftDefinition[]): string {
  const labels = missing.map((definition) => String(definition.label ?? definition.name ?? "Alan"));
  return labels.length === 0 ? "" : `${labels.join(", ")} zorunludur.`;
}
