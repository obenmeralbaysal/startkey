export type AttributeRow = Record<string, unknown>;

export type AttributeInputKind = "select" | "multiselect" | "checkbox" | "number" | "date" | "text";

export type AttributeFilter = {
  type: string;
  officeId: number | null;
  values: Readonly<Record<number, string>>;
};

export type AttributeWrite = {
  definition_id: number;
  value: string;
};

export function isRequiredAtActive(definition: AttributeRow, type: string): boolean {
  const sale = Array.isArray(definition.required_stages_sale) ? definition.required_stages_sale.map(String) : [];
  const rent = Array.isArray(definition.required_stages_rent) ? definition.required_stages_rent.map(String) : [];
  if (sale.length > 0 || rent.length > 0) {
    return (type === "rent" ? rent : sale).includes("active");
  }
  const stages = Array.isArray(definition.required_stages) ? definition.required_stages.map(String) : [];
  if (stages.length > 0) {
    return stages.includes("active");
  }
  return definition.is_required === true;
}

export function choiceList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String).filter((item) => item !== "");
  }
  if (typeof value !== "string" || value === "") {
    return [];
  }
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map(String);
      }
    } catch {
      return [];
    }
  }
  return value.split(";").map((item) => item.trim()).filter((item) => item !== "");
}

export function inputKind(definition: AttributeRow): AttributeInputKind {
  const inputType = String(definition.input_type ?? definition.type ?? "text");
  if (inputType === "select" && choiceList(definition.options).length > 0) {
    return "select";
  }
  if (inputType === "multiselect" && choiceList(definition.options).length > 0) {
    return "multiselect";
  }
  if (inputType === "boolean" || inputType === "checkbox") {
    return "checkbox";
  }
  if (inputType === "number") {
    return "number";
  }
  if (inputType === "date") {
    return "date";
  }
  return "text";
}

export function toIsoDate(value: string): string {
  const trimmed = value.trim();
  const dmy = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (iso) {
    return iso[1];
  }
  return "";
}

export function displayAttributeValue(kind: AttributeInputKind, value: string): string {
  if (kind !== "date") {
    return value;
  }
  return toIsoDate(value);
}

function scopeOf(definition: AttributeRow): string {
  const scope = definition.scope;
  if (scope == null || scope === "") {
    return "property";
  }
  return String(scope);
}

/** Evet/Hayır alanı «1», Reonix koşulu «true» yazabilir; ikisi aynı sayılır. */
function sameCondition(value: string, expected: unknown): boolean {
  const plain = (item: string) => (item === "true" ? "1" : item === "false" ? "0" : item);
  return plain(value) === plain(String(expected ?? ""));
}

function visibleWhenParent(definition: AttributeRow, values: Readonly<Record<number, string>>): boolean {
  if (!definition.parent_id) {
    return true;
  }
  const parentValue = values[Number(definition.parent_id)] ?? "";
  return parentValue !== "" && sameCondition(parentValue, definition.show_when_value);
}

export function optionalAttributeDefinitions(definitions: AttributeRow[], filter: AttributeFilter): AttributeRow[] {
  const hideLegacyTakas = definitions.some((definition) => String(definition.name ?? "") === "takas_kabul");
  return definitions
    .filter((definition) => {
      if (hideLegacyTakas && String(definition.name ?? "") === "takas") {
        return false;
      }
      const owner = definition.office_id;
      const listingType = definition.listing_type;
      if (scopeOf(definition) === "complex") {
        return false;
      }
      if (owner != null && owner !== "" && Number(owner) !== filter.officeId) {
        return false;
      }
      if (listingType != null && listingType !== "" && listingType !== filter.type) {
        return false;
      }
      if (isRequiredAtActive(definition, filter.type)) {
        return false;
      }
      return visibleWhenParent(definition, filter.values);
    })
    .sort((left, right) => {
      const order = Number(left.sort_order ?? 0) - Number(right.sort_order ?? 0);
      if (order !== 0) {
        return order;
      }
      return Number(left.id) - Number(right.id);
    });
}

function storedPairs(attributes: unknown): Array<[number, string]> {
  if (!Array.isArray(attributes)) {
    return [];
  }
  const pairs: Array<[number, string]> = [];
  for (const attribute of attributes) {
    if (typeof attribute !== "object" || attribute === null || Array.isArray(attribute)) {
      continue;
    }
    const row = attribute as AttributeRow;
    const id = Number(row.definition_id);
    if (!Number.isFinite(id) || row.value == null) {
      continue;
    }
    pairs.push([id, String(row.value)]);
  }
  return pairs;
}

export function prefillAttributeValues(
  definitions: AttributeRow[],
  attributes: unknown,
  current: Readonly<Record<number, string>>,
): Record<number, string> {
  const next: Record<number, string> = { ...current };
  const byId = new Map(definitions.map((definition) => [Number(definition.id), definition]));
  for (const [id, raw] of storedPairs(attributes)) {
    if (Object.prototype.hasOwnProperty.call(next, id)) {
      continue;
    }
    const definition = byId.get(id);
    const value = definition ? displayAttributeValue(inputKind(definition), raw) : raw;
    if (value === "") {
      continue;
    }
    next[id] = value;
  }
  return next;
}

function parentConditionMet(definition: AttributeRow, values: Readonly<Record<number, string>>, byId: Map<number, AttributeRow>): boolean {
  if (!definition.parent_id) {
    return true;
  }
  const parentId = Number(definition.parent_id);
  const parent = byId.get(parentId);
  const parentValue = values[parentId] ?? "";
  if (parentValue === "" || !sameCondition(parentValue, definition.show_when_value)) {
    return false;
  }
  if (parent && !parentConditionMet(parent, values, byId)) {
    return false;
  }
  return true;
}

function storedValue(definition: AttributeRow, values: Readonly<Record<number, string>>): string {
  const kind = inputKind(definition);
  const raw = values[Number(definition.id)] ?? "";
  return kind === "date" ? toIsoDate(raw) : raw;
}

export function attributePayload(definitions: AttributeRow[], values: Readonly<Record<number, string>>): AttributeWrite[] {
  const byId = new Map(definitions.map((definition) => [Number(definition.id), definition]));
  const emitted: AttributeWrite[] = [];
  const seen = new Set<number>();

  function emit(definition: AttributeRow) {
    const definitionId = Number(definition.id);
    if (seen.has(definitionId) || !parentConditionMet(definition, values, byId)) {
      return;
    }
    const value = storedValue(definition, values);
    if (value === "") {
      return;
    }
    if (definition.parent_id) {
      const parent = byId.get(Number(definition.parent_id));
      if (parent) emit(parent);
    }
    if (seen.has(definitionId)) {
      return;
    }
    seen.add(definitionId);
    emitted.push({ definition_id: definitionId, value });
  }

  for (const definition of definitions) emit(definition);
  return emitted;
}

export function changedAttributePayload(
  definitions: AttributeRow[],
  values: Readonly<Record<number, string>>,
  previousStored: Readonly<Record<number, string>>,
): AttributeWrite[] {
  const byId = new Map(definitions.map((definition) => [Number(definition.id), definition]));
  const emitted: AttributeWrite[] = [];

  for (const definition of definitions) {
    if (!parentConditionMet(definition, values, byId)) {
      continue;
    }
    const definitionId = Number(definition.id);
    const value = storedValue(definition, values);
    const previous = storedValue(definition, { [definitionId]: previousStored[definitionId] ?? "" });
    if (value === previous) {
      continue;
    }
    emitted.push({ definition_id: definitionId, value });
  }

  return emitted;
}
