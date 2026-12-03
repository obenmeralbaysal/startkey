export type DeskRole = {
  id: number;
  name: string;
  kind: "system" | "custom";
  scope_type: "network" | "office" | null;
  scope_id: number | null;
};

export type DeskPermission = { name: string; group_name: string; description: string };

export function isDeskRole(value: unknown): value is DeskRole {
  const record = asRecord(value);
  const id = Number(record.id);
  const kind = text(record.kind);
  return Number.isFinite(id) && id > 0 && text(record.name) !== "" && (kind === "system" || kind === "custom");
}

export function isDeskPermission(value: unknown): value is DeskPermission {
  const record = asRecord(value);
  return text(record.name) !== "";
}

export function groupPermissions(items: DeskPermission[]): Array<{ name: string; items: DeskPermission[] }> {
  const groups: Array<{ name: string; items: DeskPermission[] }> = [];
  for (const item of items) {
    const name = item.group_name || "Diğer";
    const group = groups.find((entry) => entry.name === name);
    if (group) group.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
