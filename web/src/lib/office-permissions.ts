export type PermissionChoice = "default" | "open" | "closed";

export type OfficePermissionRole = {
  roleId: number;
  roleName: string;
  roleLabel: string;
  defaultAllowed: boolean;
  override: boolean | null;
  effective: boolean;
  locked: boolean;
};

export type OfficePermission = {
  key: string;
  label: string;
  description: string;
  roles: OfficePermissionRole[];
};

export type OfficePermissionSettings = {
  canManage: boolean;
  readOnly: boolean;
  permissions: OfficePermission[];
};

export function permissionChoice(override: boolean | null): PermissionChoice {
  if (override === true) return "open";
  if (override === false) return "closed";
  return "default";
}

export function permissionAllowed(choice: PermissionChoice): boolean | null {
  if (choice === "open") return true;
  if (choice === "closed") return false;
  return null;
}

export function permissionRowWritable(canManage: boolean, locked: boolean): boolean {
  return canManage && !locked;
}

export function permissionOverrideBody(key: string, roleId: number, choice: PermissionChoice): { key: string; role_id: number; allowed: boolean | null } {
  return { key, role_id: roleId, allowed: permissionAllowed(choice) };
}

export function readOfficePermissionSettings(payload: unknown): OfficePermissionSettings {
  const root = unwrap(payload);
  const canManage = root?.can_manage === true;
  const listed = Array.isArray(root?.permissions) ? root.permissions : [];
  return {
    canManage,
    readOnly: !canManage,
    permissions: listed.flatMap((item) => {
      const permission = parsePermission(item);
      return permission ? [permission] : [];
    }),
  };
}

function unwrap(payload: unknown): Record<string, unknown> | null {
  const root = asRecord(payload);
  if (!root) return null;
  const data = asRecord(root.data);
  if (data && (typeof data.can_manage === "boolean" || Array.isArray(data.permissions))) return data;
  return root;
}

function parsePermission(value: unknown): OfficePermission | null {
  const row = asRecord(value);
  if (!row || typeof row.key !== "string" || row.key === "") return null;
  const listed = Array.isArray(row.roles) ? row.roles : [];
  return {
    key: row.key,
    label: typeof row.label === "string" ? row.label : row.key,
    description: typeof row.description === "string" ? row.description : "",
    roles: listed.flatMap((item) => {
      const role = parseRole(item);
      return role ? [role] : [];
    }),
  };
}

function parseRole(value: unknown): OfficePermissionRole | null {
  const row = asRecord(value);
  if (!row || typeof row.role_id !== "number" || !Number.isInteger(row.role_id)) return null;
  const roleName = typeof row.role_name === "string" ? row.role_name : "";
  const roleLabel = typeof row.role_label === "string" && row.role_label !== "" ? row.role_label : roleName;
  const defaultAllowed = row.default === true;
  const override = row.override === true || row.override === false ? row.override : null;
  const effective = typeof row.effective === "boolean" ? row.effective : (override ?? defaultAllowed);
  return {
    roleId: row.role_id,
    roleName,
    roleLabel,
    defaultAllowed,
    override,
    effective,
    locked: row.locked === true,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
