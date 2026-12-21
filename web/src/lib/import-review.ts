/** HQ «İnceleme bekleyenler» kural açıklaması (kriter 25). */
export const IMPORT_REVIEW_RULE_NOTE = "İnceleme, hiç girilmemiş zorunlu kontrolleri yapılmış sayar; olumsuz veya süresi dolmuş kontrolleri etkilemez.";

export type ImportReviewFilter = "pending" | "reviewed" | "all";

export type ImportReviewKind = "all" | "imported" | "exempt" | "declared_exempt";

export type ImportReviewCounts = { pending: number; reviewed: number };

export type ImportReviewRow = {
  id: number;
  title: string;
  officeName: string;
  importKey: string;
  batchId: string;
  kindLabel: string;
  listedLabel: string;
  decisionLabel: string;
  reasonLabels: string[];
  reviewLabel: string;
  checkLabels: string[];
};

export function importReviewListQuery(input: {
  page: number;
  perPage: number;
  q: string;
  officeId: string;
  review: ImportReviewFilter;
  kind: ImportReviewKind;
}): string {
  const params = new URLSearchParams();
  params.set("page", String(input.page));
  params.set("per_page", String(input.perPage));
  params.set("review", input.review);
  params.set("kind", input.kind);
  const q = input.q.trim();
  if (q !== "") params.set("q", q);
  if (input.officeId !== "") params.set("office_id", input.officeId);
  return params.toString();
}

export function importReviewKindLabel(value: unknown): string {
  const code = text(value);
  if (code === "imported") return "İçe aktarılan";
  if (code === "exempt") return "Eski muaf kayıt";
  if (code === "declared_exempt") return "Muafiyet beyanı";
  return "—";
}

export function mapImportReviewRows(rows: unknown[]): ImportReviewRow[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = positiveId(record.id);
    if (id === null) return [];
    const office = asRecord(record.office);
    return [{
      id,
      title: text(record.title) || "—",
      officeName: text(office.name) || "—",
      importKey: text(record.catalogue_import_key) || "—",
      batchId: idText(record.catalogue_import_batch_id),
      kindLabel: importReviewKindLabel(record.kind),
      listedLabel: listedStateLabel(record),
      decisionLabel: publishDecisionLabel(record.publish_decision),
      reasonLabels: reasonLabels(record.publish_reasons),
      reviewLabel: reviewStateLabel(record),
      checkLabels: requiredCheckLabels(record.required_checks),
    }];
  });
}

export function readImportReviewCounts(value: unknown): ImportReviewCounts | null {
  const record = asRecord(value);
  if (!("pending" in record) && !("reviewed" in record)) return null;
  return {
    pending: countOf(record.pending),
    reviewed: countOf(record.reviewed),
  };
}

export function importReviewBatchMessage(data: unknown): string | null {
  const row = asRecord(data);
  const known = ["reviewed", "publishable", "still_pending", "blocked", "skipped"];
  if (!known.some((key) => key in row)) return null;
  const skipped = Array.isArray(row.skipped) ? row.skipped.length : countOf(row.skipped);
  const body = `İncelenen ${countOf(row.reviewed)}, yayınlanabilir ${countOf(row.publishable)}, hâlâ bekleyen ${countOf(row.still_pending)}, engelli ${countOf(row.blocked)}, atlanan ${skipped}.`;
  return row.dry_run === true ? `Önizleme: ${body}` : body;
}

export function listedStateLabel(record: Record<string, unknown>): string {
  const listed = record.is_listed === true ? "Listede" : "Listede değil";
  if (!Object.prototype.hasOwnProperty.call(record, "publicly_listed")) return listed;
  const open = record.publicly_listed === true ? "Herkese açık" : "Herkese açık değil";
  return `${listed} · ${open}`;
}

export function publishDecisionLabel(value: unknown): string {
  const code = text(value);
  if (code === "pending") return "Bekleyen";
  if (code === "publishable") return "Yayınlanabilir";
  if (code === "blocked") return "Engelli";
  return code === "" ? "—" : code;
}

function reviewStateLabel(record: Record<string, unknown>): string {
  const state = text(record.review_status) || text(record.review);
  if (state !== "reviewed") return "Bekleyen";
  return record.review_stale === true ? "İncelenen · güncel değil" : "İncelenen";
}

function reasonLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const record = asRecord(item);
    const label = text(record.label) || text(record.code);
    return label === "" ? [] : [label];
  });
}

function idText(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  const parsed = text(value);
  return parsed === "" ? "—" : parsed;
}

function positiveId(value: unknown): number | null {
  const id = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

function countOf(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.trunc(value));
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.max(0, Math.trunc(parsed));
  }
  return 0;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** «İstisna belgesi: girilmemiş» gibi kısa kontrol durumları (Reonix required_checks). */
export function requiredCheckLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const record = asRecord(item);
    const label = text(record.label) || text(record.type);
    const status = text(record.status_label) || text(record.result);
    return label ? [status ? label + ": " + status : label] : [];
  });
}

/** Tekil inceleme sonrası bildirim: satırdaki karar ve nedenleri söyler. */
export function importReviewOneMessage(data: unknown): string {
  const record = asRecord(data);
  const decision = text(record.publish_decision);
  if (!decision) return "İnceleme kaydedildi.";
  const reasons = reasonLabels(record.publish_reasons);
  return "İnceleme kaydedildi. Karar: " + publishDecisionLabel(decision) + (reasons.length ? " — " + reasons.join(" ") : "");
}
