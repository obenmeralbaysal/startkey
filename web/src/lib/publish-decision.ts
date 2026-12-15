/** Display helpers for an upstream publish decision. They do not decide it. */

export const DECISION_LABELS = {
  publishable: "Yayımlanabilir",
  pending: "Bekliyor",
  blocked: "Engelli",
} as const;

export type PublishDecisionCode = keyof typeof DECISION_LABELS;

export const REASON_LABELS: Record<string, string> = {
  portfolio_not_active: "Portföy aktif değil.",
  portfolio_draft: "Portföy taslak.",
  portfolio_suspended: "Portföy askıda.",
  catalogue_held: "Portföy siteden kaldırılmış.",
  listing_authorization_lapsed: "EİDS yetki süresi dolmuş.",
  special_category_unconfirmed: "Özel kategori kuralı henüz onaylı değil.",
  special_category_confirmation_ignored: "Kaydedilen özel kategori onayı bu sürümde yayını açmaz.",
  special_kooperatif: "Kooperatif hissesi.",
  special_association_foundation: "Dernek veya vakıf.",
  special_public_union: "Kamu veya sendika.",
  special_daily_rent: "Günlük kiralık.",
  special_transfer_rent: "Devren kiralık.",
  special_kktc: "KKTC.",
  special_usufruct: "İntifa.",
  special_estate: "Miras.",
  special_yurt_disi: "Yurt dışı tapu.",
  special_tahsis: "Tahsis.",
  special_tapusuz: "Tapusuz kayıt.",
  catalogue_import_unreviewed: "İçe aktarılan katalog kaydı incelenmedi.",
  legacy_exemption_unreviewed: "Eski genel muafiyet incelenmedi.",
  path_unresolved: "Yayın yolu belirlenemedi.",
  evaluation_office_missing: "Değerlendirme ofisi yok; başka ofisin kontrolü sayılmaz.",
  standard_owner_permission_negative: "Malik izni olumsuz.",
  standard_owner_permission_not_done: "Malik izni yok.",
  standard_owner_permission_review_pending: "Malik izni incelemede.",
  standard_owner_permission_expired: "Malik izninin süresi dolmuş.",
  standard_owner_permission_technical_error: "Malik izni kontrolünde teknik hata.",
  ownership_representation_negative: "Mülkiyet veya temsil kontrolü olumsuz.",
  ownership_representation_not_done: "Mülkiyet veya temsil kontrolü yok.",
  ownership_representation_review_pending: "Mülkiyet veya temsil kontrolü incelemede.",
  ownership_representation_expired: "Mülkiyet veya temsil kontrolünün süresi dolmuş.",
  ownership_representation_technical_error: "Mülkiyet veya temsil kontrolünde teknik hata.",
  foreign_owner_status_negative: "Yabancı malik kontrolü olumsuz.",
  foreign_owner_status_not_done: "Yabancı malik kontrolü yok.",
  foreign_owner_status_review_pending: "Yabancı malik kontrolü incelemede.",
  foreign_owner_status_expired: "Yabancı malik kontrolünün süresi dolmuş.",
  foreign_owner_status_technical_error: "Yabancı malik kontrolünde teknik hata.",
  business_authority_negative: "İşletme yetki belgesi olumsuz.",
  business_authority_not_done: "İşletme yetki belgesi yok.",
  business_authority_review_pending: "İşletme yetki belgesi incelemede.",
  business_authority_expired: "İşletme yetki belgesinin süresi dolmuş.",
  business_authority_technical_error: "İşletme yetki belgesinde teknik hata.",
  exemption_document_negative: "İstisna belgesi olumsuz.",
  exemption_document_not_done: "İstisna belgesi yok.",
  exemption_document_review_pending: "İstisna belgesi incelemede.",
  exemption_document_expired: "İstisna belgesinin süresi dolmuş.",
  exemption_document_technical_error: "İstisna belgesinde teknik hata.",
};

export const FACT_KEYS = [
  "deed_status",
  "owner_type",
  "owner_country",
  "special_transaction",
  "lister_owner_relation",
  "region",
  "parcel_number",
  "exemption_reason",
] as const;

export type FactKey = (typeof FACT_KEYS)[number];

export type FactBody = Partial<Record<FactKey, string | null>>;

const SPECIAL_DEED = new Set(["kooperatif_hissesi", "tahsis", "yurt_disi", "tapusuz"]);
const SPECIAL_OWNER = new Set(["association_foundation", "public_union", "estate"]);
const SPECIAL_TRANSACTION = new Set(["daily_rent", "transfer_rent", "usufruct"]);

const CHECK_TYPES = new Set([
  "standard_owner_permission",
  "ownership_representation",
  "foreign_owner_status",
  "business_authority",
  "exemption_document",
]);

const CHECK_RESULTS = new Set(["not_done", "success", "negative", "review_pending", "expired", "technical_error"]);

const CHECK_SOURCES = new Set(["office_document", "local_review"]);

export type PublishDecisionView = {
  decision: PublishDecisionCode;
  label: string;
  reasons: string[];
  badge: "Muaf" | "EİDS onaylı" | null;
};

export function decisionLabel(decision: unknown): string | null {
  if (decision === "publishable" || decision === "pending" || decision === "blocked") {
    return DECISION_LABELS[decision];
  }
  return null;
}

export function publishBadgeLabel(value: unknown): "Muaf" | "EİDS onaylı" | null {
  if (value === "exempt") return "Muaf";
  if (value === "eids_approved") return "EİDS onaylı";
  return null;
}

export function reasonText(reason: unknown): string | null {
  if (typeof reason === "string") {
    return REASON_LABELS[reason] ?? null;
  }
  if (!reason || typeof reason !== "object" || Array.isArray(reason)) return null;
  const row = reason as { code?: unknown; label?: unknown };
  if (typeof row.label === "string" && row.label.trim() !== "") return row.label.trim();
  if (typeof row.code === "string") return REASON_LABELS[row.code] ?? null;
  return null;
}

export function reasonLines(reasons: unknown): string[] {
  if (!Array.isArray(reasons)) return [];
  const lines: string[] = [];
  for (const reason of reasons) {
    const text = reasonText(reason);
    if (text && !lines.includes(text)) lines.push(text);
  }
  return lines;
}

export function readPublishDecision(row: Record<string, unknown> | null | undefined): PublishDecisionView | null {
  const raw = row?.publish_decision;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const label = decisionLabel(record.decision);
  if (!label || (record.decision !== "publishable" && record.decision !== "pending" && record.decision !== "blocked")) {
    return null;
  }
  return {
    decision: record.decision,
    label,
    reasons: reasonLines(record.reasons),
    badge: publishBadgeLabel(record.badge),
  };
}

/** A missing decision is left to the upstream publish call. A known non-publishable decision disables the button. */
export function publishActionEnabled(decision: PublishDecisionCode | null): boolean {
  return decision === null || decision === "publishable";
}

const SHOWCASE_WAITING = "Yayın kararı bekliyor.";

/** Multi-use showcase stays closed until the decision is loaded and publishable. */
export function showcaseLinkEnabled(decision: PublishDecisionCode | null): boolean {
  return decision === "publishable";
}

/** Closed Vitrin uses one title for pending, blocked, and a decision that has not loaded. */
export function showcaseLinkReason(decision: PublishDecisionCode | null): string | null {
  if (decision === "publishable") return null;
  return SHOWCASE_WAITING;
}

export type ShowcaseLinkState = {
  kind: "sunum" | "vitrin";
  enabled: boolean;
  title: string | null;
};

/** A non-draft prospect keeps the internal presentation link open. Every other portfolio uses Vitrin. */
export function portfolioShowcaseLinkState(
  portfolio: { status?: unknown; is_draft?: unknown } | null | undefined,
  decision: PublishDecisionCode | null,
): ShowcaseLinkState {
  const draft = portfolio?.is_draft === true || portfolio?.is_draft === 1;
  if (portfolio?.status === "prospect" && !draft) {
    return { kind: "sunum", enabled: true, title: null };
  }
  if (showcaseLinkEnabled(decision)) {
    return { kind: "vitrin", enabled: true, title: null };
  }
  return { kind: "vitrin", enabled: false, title: showcaseLinkReason(decision) };
}

export function showcaseDecisionFromPayload(payload: unknown): PublishDecisionCode | null {
  const root = asRecord(payload);
  if (!root) return null;
  const data = asRecord(root.data);
  const source = data ?? root;
  const nested = asRecord(source.publish_decision);
  const decision = (nested ?? source).decision;
  if (decision === "publishable" || decision === "pending" || decision === "blocked") return decision;
  return null;
}

export const PUBLISH_INFO_DENIED = "Bu ofiste yayın bilgilerini düzenleme yetkiniz yok.";

/** An explicit false closes the form. An explicit true opens it. A missing flag keeps the role default. */
export function publishInfoFormEnabled(canEdit: unknown, role: string): boolean {
  if (canEdit === false) return false;
  if (canEdit === true) return true;
  return canEditPublishFacts(role);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function exemptListBadge(row: Record<string, unknown>): "Muaf" | null {
  const nested = row.publish_decision;
  const badge = nested && typeof nested === "object" && !Array.isArray(nested)
    ? (nested as Record<string, unknown>).badge
    : row.publish_badge;
  return publishBadgeLabel(badge) === "Muaf" ? "Muaf" : null;
}

export function canEditPublishFacts(role: string): boolean {
  return role === "owner" || role === "manager";
}

export function selectionStaysPending(input: { deed_status?: string; owner_type?: string; special_transaction?: string; region?: string }): boolean {
  return SPECIAL_DEED.has(input.deed_status ?? "")
    || SPECIAL_OWNER.has(input.owner_type ?? "")
    || SPECIAL_TRANSACTION.has(input.special_transaction ?? "")
    || input.region === "kktc";
}

export function publishFactsBody(input: Record<string, unknown>): FactBody {
  const body: FactBody = {};
  for (const key of FACT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const raw = input[key];
    if (raw == null || raw === "") {
      body[key] = null;
      continue;
    }
    if (typeof raw !== "string") continue;
    const value = key === "owner_country" ? raw.trim().toUpperCase() : raw.trim();
    if (value === "") {
      body[key] = null;
      continue;
    }
    if (key === "owner_country" && !/^[A-Z]{2}$/.test(value)) continue;
    body[key] = value;
  }
  return body;
}

export function prefillFacts(facts: Record<string, unknown> | null): Record<FactKey, string> {
  const out = {} as Record<FactKey, string>;
  for (const key of FACT_KEYS) {
    const value = facts?.[key];
    out[key] = typeof value === "string" ? value : "";
  }
  return out;
}

export type PublishCheckBody = {
  check_type: string;
  result: string;
  evidence_source: "office_document" | "local_review";
  valid_until?: string;
};

export function publishCheckBody(input: Record<string, unknown>): PublishCheckBody | null {
  const checkType = input.check_type;
  const result = input.result;
  const source = input.evidence_source;
  if (typeof checkType !== "string" || !CHECK_TYPES.has(checkType)) return null;
  if (typeof result !== "string" || !CHECK_RESULTS.has(result)) return null;
  if (source !== "office_document" && source !== "local_review") return null;
  if (checkType === "standard_owner_permission" && result === "success") return null;
  const body: PublishCheckBody = { check_type: checkType, result, evidence_source: source };
  if (typeof input.valid_until === "string" && input.valid_until.trim() !== "") {
    body.valid_until = input.valid_until.trim();
  }
  return body;
}
