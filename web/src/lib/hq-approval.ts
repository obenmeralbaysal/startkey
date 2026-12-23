export const HQ_REQUEST_TYPES = [
  "limit",
  "role_change",
  "person_add",
  "person_remove",
  "photo",
  "turnover_invoice",
  "review",
  "branch_change",
  "ttbs_change",
] as const;

export type HqRequestType = (typeof HQ_REQUEST_TYPES)[number];

export const HQ_STATUSES = ["pending", "approved", "rejected", "withdrawn"] as const;

export type HqRequestStatus = (typeof HQ_STATUSES)[number];

export type HqRequestPayload = Record<string, unknown>;

export type HqRequest = {
  id: number;
  type: HqRequestType;
  status: HqRequestStatus;
  office_id?: number | null;
  office_name?: string | null;
  note?: string | null;
  reject_reason?: string | null;
  payload?: HqRequestPayload;
  requested_by?: string | null;
  requested_by_id?: number | null;
  created_at?: string | null;
  target_user_id?: number | null;
  uploaded_on_behalf_of_office?: boolean;
  uploaded_by_hq?: boolean;
  uploaded_by?: number | null;
  uploaded_by_name?: string | null;
  uploaded_by_role?: string | null;
};

export type HqQuestion = {
  id: string;
  label: string;
  kind: "text" | "select" | "textarea";
  options?: string[];
  required?: boolean;
};

export const HQ_REQUESTS_PATH = "hq-requests";
export const HQ_DECISION_PATH = "admin/portal-limit-requests";

export function hqWithdrawPath(id: number | string): string {
  return `${HQ_REQUESTS_PATH}/${id}/withdraw`;
}

export function canWithdrawHqRequest(
  request: { status?: string; requested_by?: unknown },
  actor: { userId?: number | null; role?: string | null },
): boolean {
  if (normalizeHqStatus(request.status) !== "pending") return false;
  const role = String(actor.role ?? "");
  if (role === "owner" || role === "manager" || role === "office_manager" || role === "broker") return true;
  const requesterId = Number(
    (request as { requested_by_id?: unknown }).requested_by_id
      ?? (typeof request.requested_by === "number" || (typeof request.requested_by === "string" && /^\d+$/.test(request.requested_by))
        ? request.requested_by
        : NaN),
  );
  if (!Number.isInteger(requesterId) || requesterId <= 0 || actor.userId == null) return false;
  return requesterId === Number(actor.userId);
}

export function isHqRequestType(value: unknown): value is HqRequestType {
  return typeof value === "string" && (HQ_REQUEST_TYPES as readonly string[]).includes(value);
}

export function rejectReasonMissing(reason: string): boolean {
  return reason.trim() === "";
}

/** Reonix stores approval as `done`. StartKey UI uses `approved`. Limit rejects stay optional. */
export function decideBody(status: "approved" | "rejected", reason: string, type: HqRequestType = "role_change"): { status: "done" | "rejected"; reject_reason?: string } | null {
  if (status === "rejected" && rejectReasonMissing(reason) && type !== "limit") return null;
  if (status === "approved") {
    return reason.trim() ? { status: "done", reject_reason: undefined } : { status: "done" };
  }
  const body: { status: "rejected"; reject_reason?: string } = { status: "rejected" };
  if (reason.trim()) body.reject_reason = reason.trim();
  return body;
}

/** Owner cannot change or remove themselves. */
export function canActOnMemberRow(actorUserId: number, actorRole: string, memberUserId: number, memberRole?: string): boolean {
  if (actorUserId > 0 && memberUserId > 0 && actorUserId === memberUserId) return false;
  if ((actorRole === "owner" || actorRole === "broker") && (memberRole === "owner" || memberRole === "broker") && actorUserId === memberUserId) return false;
  return true;
}

export function canUploadTurnoverDirect(role?: string | null, isAdmin = false): boolean {
  if (isAdmin) return true;
  const slug = String(role ?? "");
  return slug === "franchise_admin" || slug === "franchise_staff" || slug === "admin" || slug === "super_admin" || slug === "is_admin";
}

export function hqRequestBody(type: HqRequestType, payload: HqRequestPayload, note = ""): { type: HqRequestType; payload: HqRequestPayload; note: string } {
  return { type, payload, note: note.trim() };
}

export function questionsFor(type: HqRequestType, actorRole: string): HqQuestion[] {
  const reason: HqQuestion = { id: "reason", label: "Gerekçe", kind: "textarea" };
  switch (type) {
    case "role_change":
      return [
        { id: "role_id", label: "Yeni rol", kind: "select" },
        reason,
      ];
    case "person_add":
      return [
        { id: "first_name", label: "Ad", kind: "text" },
        { id: "last_name", label: "Soyad", kind: "text" },
        { id: "email", label: "E-posta", kind: "text" },
        { id: "role_id", label: "Rol", kind: "select" },
        { id: "ttbs_no", label: "TTBS", kind: "text" },
        { id: "myk_no", label: "MYK", kind: "text" },
        reason,
      ];
    case "person_remove":
      return [
        { id: "handover", label: "Portföy / talep devri", kind: "textarea" },
        reason,
      ];
    case "photo":
      return [
        { id: "subject", label: "Kim", kind: "text" },
        actorRole === "franchise_admin" || actorRole === "is_admin" || actorRole === "admin"
          ? { id: "quality", label: "Kalite", kind: "select", options: ["Uygun", "Bulanık", "Yüz görünmüyor", "Filigran"] }
          : { id: "note", label: "Not", kind: "textarea" },
      ];
    case "turnover_invoice":
      return [
        { id: "advisor_id", label: "Danışman", kind: "select" },
        { id: "amount", label: "Tutar", kind: "text" },
        { id: "issued_on", label: "Tarih", kind: "text" },
        { id: "pdf", label: "PDF", kind: "text" },
      ];
    case "review":
      return [
        { id: "comment", label: "Yorum", kind: "textarea" },
        actorRole === "franchise_admin" || actorRole === "is_admin" || actorRole === "admin"
          ? { id: "publish", label: "Yayın", kind: "select", options: ["Yayınla", "Reddet"] }
          : reason,
      ];
    case "branch_change":
      return [
        { id: "action", label: "İşlem", kind: "select", options: ["create", "update", "delete", "assign"] },
        { id: "name", label: "Şube adı", kind: "text" },
        reason,
      ];
    case "ttbs_change":
      return [
        { id: "scope", label: "Kapsam", kind: "select", options: ["office", "member"] },
        { id: "ttbs_no", label: "TTBS", kind: "text" },
        reason,
      ];
    case "limit":
    default:
      return [
        { id: "resource", label: "Kaynak", kind: "select", options: ["portfolios", "users", "contacts", "branches"] },
        { id: "quantity", label: "Adet", kind: "text" },
        { id: "note", label: "Not", kind: "textarea" },
      ];
  }
}

export function requestTypeLabel(type: HqRequestType): string {
  switch (type) {
    case "role_change": return "Rol değişikliği";
    case "person_add": return "Kişi ekleme";
    case "person_remove": return "Kişi çıkarma";
    case "photo": return "Fotoğraf";
    case "turnover_invoice": return "Ciro faturası";
    case "review": return "Yorum";
    case "branch_change": return "Şube değişikliği";
    case "ttbs_change": return "TTBS değişikliği";
    case "limit": return "Limit";
  }
}

export function requestStatusLabel(status: HqRequestStatus): string {
  switch (status) {
    case "pending": return "Onay bekliyor";
    case "approved": return "Onaylandı";
    case "rejected": return "Reddedildi";
    case "withdrawn": return "Geri çekildi";
  }
}

export function normalizeHqStatus(value: unknown): HqRequestStatus {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "done" || raw === "approved" || raw === "accepted") return "approved";
  if (raw === "rejected" || raw === "denied") return "rejected";
  if (raw === "withdrawn" || raw === "cancelled" || raw === "canceled") return "withdrawn";
  return "pending";
}

export function parseHqRequest(value: unknown): HqRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = Number(row.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const rawType = row.type ?? row.resource;
  const type: HqRequestType = isHqRequestType(rawType) ? rawType : (rawType === "users" || rawType === "portfolios" || rawType === "contacts" || rawType === "branches" ? "limit" : "limit");
  const payload = row.payload && typeof row.payload === "object" && !Array.isArray(row.payload) ? row.payload as HqRequestPayload : {};
  const target = Number(row.target_user_id ?? payload.user_id ?? 0);
  return {
    id,
    type,
    status: normalizeHqStatus(row.status),
    office_id: typeof row.office_id === "number" ? row.office_id : null,
    office_name: typeof row.office_name === "string" ? row.office_name : null,
    note: typeof row.note === "string" ? row.note : null,
    reject_reason: typeof row.reject_reason === "string" ? row.reject_reason : null,
    payload,
    requested_by: row.requested_by == null || row.requested_by === "" ? null : String(row.requested_by),
    requested_by_id: Number.isInteger(Number(row.requested_by_id)) && Number(row.requested_by_id) > 0 ? Number(row.requested_by_id) : null,
    created_at: typeof row.created_at === "string" ? row.created_at : null,
    target_user_id: Number.isInteger(target) && target > 0 ? target : null,
    uploaded_on_behalf_of_office: (row.uploaded_on_behalf_of_office ?? payload.uploaded_on_behalf_of_office) === true,
    uploaded_by_hq: (row.uploaded_by_hq ?? payload.uploaded_by_hq) === true,
    uploaded_by: Number(row.uploaded_by ?? payload.uploaded_by) > 0 ? Number(row.uploaded_by ?? payload.uploaded_by) : null,
    uploaded_by_name: typeof (row.uploaded_by_name ?? payload.uploaded_by_name) === "string" ? String(row.uploaded_by_name ?? payload.uploaded_by_name) : null,
    uploaded_by_role: typeof (row.uploaded_by_role ?? payload.uploaded_by_role) === "string" ? String(row.uploaded_by_role ?? payload.uploaded_by_role) : null,
  };
}

export function parseHqRequests(payload: unknown): HqRequest[] {
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];
  return rows.flatMap((row) => {
    const item = parseHqRequest(row);
    return item ? [item] : [];
  });
}


export const HQ_PHOTO_MAX_FILES = 20;
export const HQ_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const HQ_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const HQ_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export type HqPhotoFile = {
  name: string;
  stored: string;
  size?: number;
  mime?: string;
};

export function hqPhotoPreviewPath(requestId: number, stored: string, admin = false): string {
  const safe = encodeURIComponent(stored);
  if (admin) return `${HQ_DECISION_PATH}/${requestId}/photos/${safe}`;
  return `${HQ_REQUESTS_PATH}/${requestId}/photos/${safe}`;
}

export function hqPhotoPreviewUrl(requestId: number, stored: string, admin = false): string {
  return `/api/v1/portal/office/${hqPhotoPreviewPath(requestId, stored, admin)}`;
}

export function photoFilesOf(payload?: HqRequestPayload | null): HqPhotoFile[] {
  const files = payload?.files;
  if (!Array.isArray(files)) return [];
  return files.flatMap((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return [];
    const stored = typeof (row as { stored?: unknown }).stored === "string" ? (row as { stored: string }).stored : "";
    if (!stored || stored.includes("..") || stored.includes("/") || stored.includes("\\")) return [];
    const name = typeof (row as { name?: unknown }).name === "string" ? (row as { name: string }).name : stored;
    const size = Number((row as { size?: unknown }).size);
    const mime = typeof (row as { mime?: unknown }).mime === "string" ? (row as { mime: string }).mime : undefined;
    return [{ name, stored, size: Number.isFinite(size) && size > 0 ? size : undefined, mime }];
  });
}

export function photoUploadError(files: readonly File[]): string | null {
  if (files.length === 0) return "Gönderilecek dosya seçin.";
  if (files.length > HQ_PHOTO_MAX_FILES) return "Bir talepte en fazla 20 görsel gönderilebilir.";
  for (const file of files) {
    if (file.size > HQ_PHOTO_MAX_BYTES) return "Her görsel en fazla 15 MB olabilir.";
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const mimeOk = HQ_PHOTO_EXTENSIONS.some((allowed) => file.type === `image/${allowed === "jpg" ? "jpeg" : allowed}`);
    const extOk = (HQ_PHOTO_EXTENSIONS as readonly string[]).includes(ext);
    if (!extOk && !mimeOk) return "Yalnız jpeg, png veya webp kabul edilir.";
    if (file.type.startsWith("video/")) return "Yalnız jpeg, png veya webp kabul edilir.";
  }
  return null;
}

export function pendingCounts(rows: readonly HqRequest[]): { total: number; byType: Record<HqRequestType, number> } {
  const byType = Object.fromEntries(HQ_REQUEST_TYPES.map((type) => [type, 0])) as Record<HqRequestType, number>;
  let total = 0;
  for (const row of rows) {
    if (row.status !== "pending") continue;
    total += 1;
    byType[row.type] += 1;
  }
  return { total, byType };
}

export function memberPendingRequest(rows: readonly HqRequest[], memberUserId: number, type?: HqRequestType): HqRequest | null {
  return rows.find((row) => row.status === "pending" && row.target_user_id === memberUserId && (type == null || row.type === type)) ?? null;
}
