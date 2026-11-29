/** Per-row team guards. No network calls. */

/** Team row from `GET team`. Identity is `user_id`, then `id`. */
export type TeamMemberRef = Record<string, unknown>;

export type RoleRef = {
  id: string;
  slug: string;
  label?: string;
};

const OWNER_SLUGS = new Set(["owner", "broker"]);

export function memberUserId(row: TeamMemberRef): number {
  const value = Number(row.user_id ?? row.id);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function isSelf(row: TeamMemberRef, currentUserId: number): boolean {
  const id = memberUserId(row);
  return currentUserId > 0 && id === currentUserId;
}

export function isOwnerMember(row: TeamMemberRef, roles: readonly RoleRef[] = []): boolean {
  const explicit = explicitSlug(row);
  if (explicit) return OWNER_SLUGS.has(explicit);
  const roleId = numericId(row.role_id) || numericId(row.role);
  if (roleId) {
    const match = roles.find((role) => role.id === roleId);
    if (match && OWNER_SLUGS.has(normalizeSlug(match.slug))) return true;
  }
  for (const label of labelCandidates(row)) {
    if (isOwnerLabel(label)) return true;
    const match = roles.find((role) => role.label && fold(role.label) === fold(label));
    if (match && OWNER_SLUGS.has(normalizeSlug(match.slug))) return true;
  }
  return false;
}

/** True when this row is an owner and the team has no other owner. */
export function isLastOwner(
  row: TeamMemberRef,
  members: readonly TeamMemberRef[],
  roles: readonly RoleRef[] = [],
): boolean {
  if (!isOwnerMember(row, roles)) return false;
  return members.filter((member) => isOwnerMember(member, roles)).length === 1;
}

/** Logged-in user cannot remove themselves. The only owner cannot be removed. */
export function canRemoveMember(
  row: TeamMemberRef,
  members: readonly TeamMemberRef[],
  currentUserId: number,
  roles: readonly RoleRef[] = [],
): boolean {
  if (isSelf(row, currentUserId)) return false;
  if (isLastOwner(row, members, roles)) return false;
  return true;
}

/** Owner cannot change their own role. Every other row keeps the select. */
export function canChangeRole(
  row: TeamMemberRef,
  currentUserId: number,
  roles: readonly RoleRef[] = [],
): boolean {
  return !(isSelf(row, currentUserId) && isOwnerMember(row, roles));
}

export function roleChangeNeedsConfirm(previousRoleId: string, nextRoleId: string): boolean {
  return nextRoleId !== "" && nextRoleId !== previousRoleId;
}

export type RoleConfirm = {
  previousRoleId: string;
  nextRoleId: string;
};

/** Null means the select did not change, so no confirm and no request. */
export function openRoleConfirm(previousRoleId: string, nextRoleId: string): RoleConfirm | null {
  if (!roleChangeNeedsConfirm(previousRoleId, nextRoleId)) return null;
  return { previousRoleId, nextRoleId };
}

export function roleAfterCancel(pending: RoleConfirm): string {
  return pending.previousRoleId;
}

export function roleAfterConfirm(pending: RoleConfirm): string {
  return pending.nextRoleId;
}

export function memberDisplayName(row: TeamMemberRef): string {
  const first = typeof row.first_name === "string" ? row.first_name.trim() : "";
  const last = typeof row.last_name === "string" ? row.last_name.trim() : "";
  const person = `${first} ${last}`.trim();
  if (person) return person;
  return typeof row.name === "string" ? row.name.trim() : "";
}

export function fillSlots(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (match, key: string) => values[key] ?? match);
}

function explicitSlug(row: TeamMemberRef): string | null {
  const candidates = [row.role_slug, row.role_name, nestedSlug(row.role), row.role];
  for (const candidate of candidates) {
    const text = typeof candidate === "string" ? candidate.trim() : "";
    if (!text || /^\d+$/.test(text)) continue;
    const slug = normalizeSlug(text);
    if (OWNER_SLUGS.has(slug) || slug === "manager" || slug === "office_manager" || slug === "agent") return slug;
  }
  return null;
}

function nestedSlug(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;
  return record.slug ?? record.role_slug ?? record.role ?? record.name ?? record.role_name ?? "";
}

function labelCandidates(row: TeamMemberRef): string[] {
  const found: string[] = [];
  for (const value of [row.role_name, row.role_slug, row.role, nestedSlug(row.role)]) {
    if (typeof value === "string" && value.trim() && !/^\d+$/.test(value.trim())) found.push(value.trim());
  }
  return found;
}

function isOwnerLabel(value: string): boolean {
  const key = fold(value);
  return key === "owner" || key === "broker" || key === "ofis sahibi" || key === "office owner" || key === "büroinhaber";
}

function normalizeSlug(value: string): string {
  const key = fold(value).replace(/[\s-]+/g, "_");
  return key === "broker" ? "owner" : key;
}

function fold(value: string): string {
  return value.trim().toLocaleLowerCase("tr");
}

function numericId(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return String(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return value.trim();
  return "";
}
