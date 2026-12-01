import { PORTAL_UX_COPY } from "../content/portal-ux.ts";

export const TTBS_REQUIRED = "TTBS yetki belge numarası zorunludur.";
export const DUPLICATE_EMAIL = "Bu e-posta ekipte zaten var.";
export const APPROVAL_SENT = "Onaya gönderildi";
export const LOGO_NOTE = "Logo ve marka rengini StartKey yönetimi belirler.";
export const BRANCH_NAME_FALLBACK = "—";

/** GET settings returns data.groups.office. GET/PUT settings/office is the flat office record. */
export const OFFICE_SETTINGS_GROUP = "office";
export const OFFICE_SETTINGS_PATH = "settings/office";

export const BULK_RATE_PATH = "commission-policy/changes";

/** Ekip bulk rate button and form. Owner only; every other role omits them. */
export function bulkRateVisible(role: string): boolean {
  return role === "owner";
}

/** Add-member form and row edit actions. Owner and office manager only; Yönetici stays read-only. */
export function teamWriteVisible(role: string): boolean {
  return role === "owner" || role === "office_manager";
}

export type OfficeProfileInput = {
  name: string;
  phone: string;
  address: string;
  sahibinden_store_url: string;
  ttbs_no: string;
};

export type OfficeRules = {
  require_owner_approval: boolean;
  requires_closing_verification: boolean;
  activation_docs_required: boolean;
  managers_can_view_earnings: boolean;
};

export type OfficeSettingsGroup = OfficeProfileInput & {
  rules: OfficeRules;
};

export type OfficeFieldError = {
  field: "name" | "address" | "ttbs_no";
  message: string;
};

export type OfficeFieldMessages = {
  name: string;
  address: string;
  ttbs: string;
};

export function officeFieldError(input: OfficeProfileInput, messages: OfficeFieldMessages): OfficeFieldError | null {
  if (!input.name.trim()) return { field: "name", message: messages.name };
  if (!input.address.trim()) return { field: "address", message: messages.address };
  if (!input.ttbs_no.trim()) return { field: "ttbs_no", message: messages.ttbs };
  return null;
}

export function officeSettingsBody(input: OfficeProfileInput, rules: OfficeRules): {
  name: string;
  phone: string;
  address: string;
  sahibinden_store_url: string;
  ttbs_no: string;
  rules: OfficeRules;
} {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    sahibinden_store_url: input.sahibinden_store_url.trim(),
    ttbs_no: input.ttbs_no.trim(),
    rules: {
      require_owner_approval: rules.require_owner_approval,
      requires_closing_verification: rules.requires_closing_verification,
      activation_docs_required: rules.activation_docs_required,
      managers_can_view_earnings: rules.managers_can_view_earnings,
    },
  };
}

export function officeSettingsOutcome(status: number): "saved" | "error" {
  if (status >= 200 && status < 300) return "saved";
  return "error";
}

export type OfficeSettingsView = {
  profile: OfficeProfileInput;
  rules: OfficeRules;
  logoUrl: string;
  brandColor: string;
};

export function readOfficeSettings(payload: unknown): OfficeSettingsView {
  const group = officeGroup(payload);
  return {
    profile: {
      name: stringAt(group, ["name", "office_name"]),
      phone: stringAt(group, ["phone", "telephone"]),
      address: stringAt(group, ["address"]),
      sahibinden_store_url: stringAt(group, ["sahibinden_store_url", "sahibinden_url", "store_url"]),
      ttbs_no: stringAt(group, ["ttbs_no", "ttbs", "authorization_no"]),
    },
    rules: {
      require_owner_approval: boolAt(group, ["require_owner_approval", "rules.require_owner_approval"]),
      requires_closing_verification: boolAt(group, ["requires_closing_verification", "rules.requires_closing_verification"]),
      activation_docs_required: valueAt(group, ["activation_docs_required", "rules.activation_docs_required"]) === false ||
        valueAt(group, ["activation_docs_required", "rules.activation_docs_required"]) === 0 ||
        valueAt(group, ["activation_docs_required", "rules.activation_docs_required"]) === "0" ||
        valueAt(group, ["activation_docs_required", "rules.activation_docs_required"]) === "false"
        ? false
        : true,
      managers_can_view_earnings: boolAt(group, ["managers_can_view_earnings", "rules.managers_can_view_earnings"]),
    },
    logoUrl: stringAt(group, ["logo_url", "logo", "brand_logo_url"]),
    brandColor: stringAt(group, ["brand_color", "brand_colour", "color"]),
  };
}

export function readMinMatchScore(payload: unknown): string {
  const root = unwrap(payload);
  const value = valueAt(root, ["min_match_score", "data.min_match_score"]);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && value.trim()) return value.trim();
  return "";
}

export function matchmakingScoreBody(score: number, current: unknown): { min_match_score: number; weights: unknown[] } {
  const root = unwrap(current);
  const weights = valueAt(root, ["weights", "data.weights"]);
  return {
    min_match_score: score,
    weights: Array.isArray(weights) ? weights : [],
  };
}

export function isSafeHex(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export type TeamMemberInput = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role_id: string;
  branch_id: string;
  ttbs_no: string;
  myk_no: string;
};

export type TeamField = "first_name" | "last_name" | "email" | "role_id";

export function teamFieldError(input: TeamMemberInput, required: string): { field: TeamField; message: string } | null {
  if (!input.first_name.trim()) return { field: "first_name", message: required };
  if (!input.last_name.trim()) return { field: "last_name", message: required };
  if (!input.email.trim()) return { field: "email", message: required };
  if (!input.role_id.trim()) return { field: "role_id", message: required };
  return null;
}

export function teamMemberBody(input: TeamMemberInput): {
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role_id: number;
  branch_id: number | null;
  ttbs_no: string;
  myk_no: string;
} {
  return {
    first_name: input.first_name.trim(),
    last_name: input.last_name.trim(),
    email: input.email.trim(),
    phone: input.phone.trim() || null,
    role_id: Number(input.role_id),
    ...licenceBody(input),
  };
}

export function teamLicenceBody(input: { branch_id: string; ttbs_no: string; myk_no: string }): {
  branch_id: number | null;
  ttbs_no: string;
  myk_no: string;
} {
  return licenceBody(input);
}

export function branchBody(name: string): { name: string } {
  return { name: name.trim() };
}

function licenceBody(input: { branch_id: string; ttbs_no: string; myk_no: string }): {
  branch_id: number | null;
  ttbs_no: string;
  myk_no: string;
} {
  const branch = input.branch_id.trim();
  const branchId = Number(branch);
  return {
    branch_id: branch && Number.isFinite(branchId) ? branchId : null,
    ttbs_no: input.ttbs_no.trim(),
    myk_no: input.myk_no.trim(),
  };
}

export function duplicateTeamEmail(members: readonly { email?: unknown }[], email: string): boolean {
  const needle = email.trim().toLowerCase();
  if (!needle) return false;
  return members.some((row) => String(row.email ?? "").trim().toLowerCase() === needle);
}

export type RoleOption = { id: string; slug: string; label: string };

export function roleOptions(payload: unknown, labels: Record<string, string>): RoleOption[] {
  return rows(payload).flatMap((row) => {
    const id = stringAt(row, ["id"]);
    if (!id) return [];
    const slug = stringAt(row, ["slug", "role_slug", "name"]).toLowerCase();
    return [{ id, slug, label: roleLabel(slug || stringAt(row, ["name", "title"]), labels) }];
  });
}

export function assignableRoles(options: readonly RoleOption[]): RoleOption[] {
  return options.filter((option) => option.slug !== "owner" && option.slug !== "broker");
}

export function roleLabel(value: string, labels: Record<string, string>): string {
  const key = value.trim().toLowerCase().replace(/\s+/g, "_");
  if (key === "broker") return labels.owner || value;
  if (labels[key]) return labels[key];
  return value.trim();
}

/** Role id on a team row: `role_id`, or a numeric `role`. A slug is not an id. */
export function memberRoleId(row: OfficeRecord): string {
  return numericId(row.role_id) || numericId(row.role);
}

export function memberRoleLabel(
  row: OfficeRecord,
  labels: Record<string, string>,
  roles?: readonly RoleOption[],
): string {
  const id = memberRoleId(row);
  if (id && roles) {
    const match = roles.find((role) => role.id === id);
    if (match) {
      const fromSlug = match.slug ? labels[match.slug] : "";
      if (fromSlug) return fromSlug;
      const label = match.label.trim();
      if (label && label !== BRANCH_NAME_FALLBACK) return label;
    }
  }
  for (const value of roleCandidates(row)) {
    const slug = roleSlugFromText(value);
    if (slug && labels[slug]) return labels[slug];
  }
  return BRANCH_NAME_FALLBACK;
}

/** Branch id on a team row: `branch_id`, numeric `branch`, or `branch.id`. */
export function memberBranchId(row: OfficeRecord): string {
  const direct = row.branch_id;
  if (typeof direct === "number" && Number.isFinite(direct)) return String(direct);
  if (typeof direct === "string" && /^\d+$/.test(direct.trim())) return direct.trim();
  const branch = row.branch;
  if (typeof branch === "number" && Number.isFinite(branch)) return String(branch);
  if (typeof branch === "string" && /^\d+$/.test(branch.trim())) return branch.trim();
  if (isRecord(branch)) return stringAt(branch, ["id", "branch_id"]);
  return "";
}

export function branchOptionId(row: OfficeRecord): string {
  return stringAt(row, ["id", "branch_id"]);
}

/** Visible branch name. A bare id is not a name. */
export function branchOptionLabel(row: OfficeRecord): string {
  const name = stringAt(row, ["name", "title", "branch_name", "label"]);
  if (!name || name === branchOptionId(row) || /^\d+$/.test(name)) return BRANCH_NAME_FALLBACK;
  return name;
}

/** Name from the GET branches list. Missing matches stay "—", never the id. */
export function memberBranchLabel(row: OfficeRecord, branches: readonly OfficeRecord[]): string {
  const id = memberBranchId(row);
  if (id) {
    const match = branches.find((branch) => branchOptionId(branch) === id);
    if (match) {
      const name = branchOptionLabel(match);
      if (name !== BRANCH_NAME_FALLBACK) return name;
    }
  }
  const named = stringAt(row, ["branch_name"]);
  if (named && !/^\d+$/.test(named)) return named;
  const branch = row.branch;
  if (isRecord(branch)) {
    const name = branchOptionLabel(branch);
    if (name !== BRANCH_NAME_FALLBACK) return name;
  }
  if (typeof branch === "string" && branch.trim() && !/^\d+$/.test(branch.trim())) return branch.trim();
  return BRANCH_NAME_FALLBACK;
}

export function branchRecords(payload: unknown): OfficeRecord[] {
  const list = rows(payload);
  if (list.length > 0) return list;
  if (!isRecord(payload)) return [];
  const root = unwrap(payload);
  for (const key of ["branches", "items"]) {
    if (Array.isArray(root[key])) return root[key].filter(isRecord);
  }
  return [];
}

const ROLE_FIELDS = ["role", "role_slug", "role_name"] as const;

function roleCandidates(row: OfficeRecord): string[] {
  const found: string[] = [];
  for (const key of ROLE_FIELDS) pushRoleText(found, row[key]);
  return found;
}

function pushRoleText(found: string[], value: unknown): void {
  if (typeof value === "string") {
    const text = value.trim();
    if (text && !/^\d+$/.test(text)) found.push(text);
    return;
  }
  if (!isRecord(value)) return;
  for (const key of ["slug", "role_slug", "role", "name", "role_name", "title"]) {
    pushRoleText(found, value[key]);
  }
}

function numericId(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return value.trim();
  return "";
}

function roleSlugFromText(value: string): string | null {
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!key || /^\d+$/.test(key)) return null;
  if (key === "broker") return "owner";
  const locales = [PORTAL_UX_COPY.tr.roles, PORTAL_UX_COPY.en.roles, PORTAL_UX_COPY.de.roles];
  for (const roles of locales) {
    if (key in roles) return key;
  }
  const folded = value.trim().toLocaleLowerCase("tr");
  for (const roles of locales) {
    for (const [slug, label] of Object.entries(roles)) {
      if (label.trim().toLocaleLowerCase("tr") === folded) return slug;
    }
  }
  return null;
}

/**
 * Bulk rate ready to submit. Empty and whitespace are invalid and are not coerced to 0.
 * Non-numeric values and numbers outside 0–100 are invalid.
 */
export function bulkRateValue(rate: string): number | null {
  const trimmed = rate.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

export function bulkRateBody(userIds: readonly number[], rate: number): { user_ids: number[]; rate_percentage: number } {
  return {
    user_ids: [...userIds],
    rate_percentage: rate,
  };
}

export function bulkRateSent(payload: unknown): boolean {
  return bulkRateStatus(payload) === "pending_approval";
}

function bulkRateStatus(payload: unknown): string {
  if (isRecord(payload) && typeof payload.status === "string") return payload.status;
  const root = unwrap(payload);
  if (typeof root.status === "string") return root.status;
  const nested = isRecord(root.data) ? root.data.status : undefined;
  return typeof nested === "string" ? nested : "";
}

export function displayCell(value: unknown): string {
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  const mapped: Record<string, string> = {
    active: "Aktif",
    pending: "Onay bekliyor",
    pending_approval: "Onay bekliyor",
    closed: "Kapatıldı",
    revision_requested: "Düzeltme istendi",
    draft: "Taslak",
    sale: "Satılık",
    rent: "Kiralık",
  };
  const key = text.toLowerCase();
  if (mapped[key]) return mapped[key];
  if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(key)) return "";
  return text;
}

type OfficeRecord = Record<string, unknown>;

function isRecord(value: unknown): value is OfficeRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rows(payload: unknown): OfficeRecord[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  if (Array.isArray(payload.data)) return payload.data.filter(isRecord);
  if (isRecord(payload.data) && Array.isArray(payload.data.data)) return payload.data.data.filter(isRecord);
  return [];
}

function officeGroup(payload: unknown): OfficeRecord {
  const root = unwrap(payload);
  const grouped = record(valueAt(root, ["groups.office", "data.groups.office", "office", "data.office"]));
  if (grouped) return grouped;
  const list = rows(root.data ?? root);
  const found = list.find((row) => stringAt(row, ["group", "key", "name"]) === OFFICE_SETTINGS_GROUP);
  return found ?? root;
}

function unwrap(payload: unknown): OfficeRecord {
  if (!isRecord(payload)) return {};
  return isRecord(payload.data) ? payload.data : payload;
}

function record(value: unknown): OfficeRecord | null {
  return isRecord(value) ? value : null;
}

function stringAt(source: OfficeRecord, paths: string[]): string {
  const value = valueAt(source, paths);
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function boolAt(source: OfficeRecord, paths: string[]): boolean {
  const value = valueAt(source, paths);
  return value === true || value === 1 || value === "1" || value === "true";
}

function valueAt(source: OfficeRecord, paths: string[]): unknown {
  for (const path of paths) {
    const value = path.split(".").reduce<unknown>((current, key) => {
      if (!isRecord(current)) return undefined;
      return current[key];
    }, source);
    if (value != null && value !== "") return value;
  }
  return undefined;
}
