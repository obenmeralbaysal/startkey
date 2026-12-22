export type OfficeOption = { id: number; name: string };

/** Accepts a plain list or a wrapped payload whose data or offices key holds the list. */
export function officeRows(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["data", "offices"]) {
      if (key in record) return officeRows(record[key]);
    }
  }
  return [];
}

export function readOffices(value: unknown): OfficeOption[] {
  value = officeRows(value);
  if (!Array.isArray(value)) return [];
  const offices: OfficeOption[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = Number(record.id);
    const rawName = typeof record.name === "string" && record.name.trim() !== "" ? record.name : typeof record.office_name === "string" ? record.office_name : "";
    const name = rawName.trim() || (Number.isFinite(id) && id > 0 ? "Ofis " + id : "");
    if (!Number.isFinite(id) || id < 1 || name === "") continue;
    offices.push({ id, name });
  }
  return offices;
}

export type RoleOption = { value: string; label: string };

export const SYSTEM_ROLES: RoleOption[] = [
  { value: "owner", label: "Broker" },
  { value: "agent", label: "Danışman" },
  { value: "office_manager", label: "Ofis yöneticisi" },
  { value: "manager", label: "Yönetici" },
];

export function readRoles(value: unknown): RoleOption[] {
  const custom: RoleOption[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const id = Number(record.id);
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (!Number.isFinite(id) || id < 1 || name === "") continue;
      // System roles come back with their English code; they are already listed in Turkish.
      const system = SYSTEM_ROLES.find((role) => role.value === name.toLowerCase() || role.label.toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"));
      if (system || custom.some((role) => role.value === name)) continue;
      custom.push({ value: name, label: name });
    }
  }
  return [...SYSTEM_ROLES, ...custom];
}
