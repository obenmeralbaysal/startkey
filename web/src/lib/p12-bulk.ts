export type BulkMode = "hq" | "office";

export type BulkScope = "network" | "offices";

export type BulkRoleOption = { id: string; label: string; roles: readonly string[] };

/** One option can stand for several Reonix role names; `roles` is what gets sent. */
export const BULK_ROLE_OPTIONS: readonly BulkRoleOption[] = [
  { id: "owner", label: "Ofis sahibi", roles: ["owner"] },
  { id: "manager", label: "Yönetici", roles: ["manager"] },
  { id: "office_manager", label: "Ofis yöneticisi", roles: ["office_manager"] },
  { id: "broker", label: "Broker", roles: ["broker"] },
  { id: "agent", label: "Danışman", roles: ["agent", "consultant", "advisor"] },
  { id: "franchise_admin", label: "Franchise yöneticisi", roles: ["franchise_admin"] },
  { id: "franchise_staff", label: "Franchise personeli", roles: ["franchise_staff"] },
];

/** True when any role name behind the option is selected, so older values still show. */
export function bulkRoleSelected(roleNames: readonly string[], option: BulkRoleOption): boolean {
  return option.roles.some((role) => roleNames.includes(role));
}

export function toggleBulkRole(roleNames: readonly string[], option: BulkRoleOption): string[] {
  const others = roleNames.filter((role) => !option.roles.includes(role));
  return bulkRoleSelected(roleNames, option) ? others : [...others, ...option.roles];
}

const OFFICE_SENDERS = new Set(["owner", "manager", "office_manager", "broker"]);

export type BulkDraft = {
  title: string;
  body: string;
  scope: BulkScope;
  officeIds: number[];
  roleNames: string[];
  sendAt: string;
  ownOfficeId: number | null;
};

export type BulkFilters = {
  only_mine: string;
  date_from: string;
  date_to: string;
};

export const BULK_FILTER_DEFAULTS: BulkFilters = {
  only_mine: "1",
  date_from: "",
  date_to: "",
};

export function canSendOfficeBulk(role: string): boolean {
  return OFFICE_SENDERS.has(role.trim().toLowerCase());
}

export type BulkBodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; message: string };

export function bulkPublishBody(mode: BulkMode, draft: BulkDraft, preview: boolean): BulkBodyResult {
  const title = draft.title.trim();
  const message = draft.body.trim();
  if (!preview) {
    if (!title) return { ok: false, message: "Başlık zorunludur." };
    if (!message) return { ok: false, message: "İçerik zorunludur." };
  }
  const roles = BULK_ROLE_OPTIONS.filter((option) => bulkRoleSelected(draft.roleNames, option)).flatMap((option) => option.roles);
  const target = targetFields(mode, draft);
  if (!target.ok) return target;
  const body: Record<string, unknown> = {
    scope: target.scope,
    ...(target.officeIds.length > 0 ? { office_ids: target.officeIds } : {}),
    ...(roles.length > 0 ? { role_names: roles } : {}),
  };
  if (!preview) {
    body.title = title;
    body.body = message;
    const sendAt = sendAtValue(draft.sendAt);
    if (draft.sendAt.trim() && !sendAt) return { ok: false, message: "Gönderim zamanı geçersiz." };
    if (sendAt) body.send_at = sendAt;
  }
  return { ok: true, body };
}

export function bulkListPath(mode: BulkMode, filters: BulkFilters): string {
  const params = new URLSearchParams();
  params.set("only_mine", mode === "office" || filters.only_mine !== "0" ? "1" : "0");
  if (filters.date_from.trim()) params.set("date_from", filters.date_from.trim());
  if (filters.date_to.trim()) params.set("date_to", filters.date_to.trim());
  return `bulk-notifications?${params.toString()}`;
}

export function bulkStatusLabel(status: string): string {
  if (status === "scheduled") return "Planlandı";
  if (status === "sent") return "Gönderildi";
  return status;
}

function targetFields(mode: BulkMode, draft: BulkDraft): { ok: true; scope: BulkScope; officeIds: number[] } | { ok: false; message: string } {
  if (mode === "office") {
    const officeId = positiveId(draft.ownOfficeId);
    if (officeId === null) return { ok: false, message: "Ofis seçilmedi." };
    return { ok: true, scope: "offices", officeIds: [officeId] };
  }
  if (draft.scope === "network") return { ok: true, scope: "network", officeIds: [] };
  const officeIds = uniqueIds(draft.officeIds);
  if (officeIds.length === 0) return { ok: false, message: "Ofis seçimi zorunludur." };
  return { ok: true, scope: "offices", officeIds };
}

function sendAtValue(local: string): string | null {
  const value = local.trim();
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function uniqueIds(values: number[]): number[] {
  const ids: number[] = [];
  for (const value of values) {
    const id = positiveId(value);
    if (id !== null && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

function positiveId(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const id = Math.floor(value);
  return id > 0 ? id : null;
}
