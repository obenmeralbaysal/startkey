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
      if (scope != null && scope !== "" && scope !== "property") return false;
      const owner = definition.office_id;
      if (owner != null && owner !== "" && officeId != null && Number(owner) !== officeId) return false;
      const listingType = definition.listing_type;
      if (listingType != null && listingType !== "" && listingType !== type) return false;
      const id = Number(definition.id);
      return requiredIds.has(id) || definition.is_room_count === true || definition.is_building_age === true;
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

export type DraftInputKind = "select" | "boolean" | "number" | "date" | "text";

export function draftInputKind(definition: DraftDefinition): DraftInputKind {
  const inputType = String(definition.input_type ?? definition.type ?? "text");
  if (inputType === "select" && draftChoices(definition.options).length > 0) return "select";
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
