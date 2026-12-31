export const PORTFOLIO_ACTIONS = ["activate", "close", "closing-review", "edit", "media"] as const;
export type PortfolioAction = (typeof PORTFOLIO_ACTIONS)[number];

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
const yes = (v: unknown): boolean => v === true || v === 1 || v === "1" || v === "true";

export function portfolioAction(parts: readonly string[]): PortfolioAction | null {
  if (parts[0] !== "portfolios" || !parts[1] || parts[1] === "new" || parts.length !== 3) return null;
  return (PORTFOLIO_ACTIONS as readonly string[]).includes(parts[2]) ? parts[2] as PortfolioAction : null;
}

export function portfolioActionPath(id: string, action?: PortfolioAction | null, query = ""): string {
  return "/portal/office/portfolios/" + encodeURIComponent(id) + (action ? "/" + action : "") + query;
}

export function canRequestPublication(p: Row, editable: boolean): boolean {
  const s = str(p.status);
  if (!editable || ["pending_activation_approval", "active", "closed", "pending_closing_approval"].includes(s)) return false;
  const closingRevision = s === "revisions_requested" && str(p.compliance_stage) !== "activate" && Boolean(p.pending_closing_payload);
  if (closingRevision) return false;
  return s === "prospect" || s === "incomplete_data" || s === "revisions_requested" || yes(p.is_draft);
}

/** GG.AA.YYYY -> YYYY-AA-GG. Geçersiz tarihte boş döner. */
export function turkishDateToIso(value: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value.trim());
  if (!m) return "";
  const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return y >= 1000 && dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
    ? m[3] + "-" + m[2] + "-" + m[1] : "";
}

export function isoToTurkishDate(value: unknown): string {
  const s = str(value);
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(s);
  return m ? m[3] + "." + m[2] + "." + m[1] : s;
}

export function maskTurkishDate(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return digits.slice(0, 2) + "." + digits.slice(2);
  return digits.slice(0, 2) + "." + digits.slice(2, 4) + "." + digits.slice(4);
}

export type RuleRow = { rule: Row; item: Row | null };

export function ruleRows(payload: unknown): RuleRow[] {
  const data = isRow(payload) && isRow(payload.data) ? payload.data : payload;
  if (!isRow(data) || !Array.isArray(data.rules)) return [];
  return data.rules.flatMap((r) => isRow(r) && isRow(r.rule) ? [{ rule: r.rule, item: isRow(r.item) ? r.item : null }] : []);
}

export function missingRuleLabels(payload: unknown, values: Record<number, string>, files: Record<number, File | null>, mode: "activate" | "close" = "close"): string[] {
  return ruleRows(payload).flatMap(({ rule, item }) => {
    if (rule.is_required !== true) return [];
    const id = Number(rule.id);
    const rejected = item?.status === "rejected";
    const value = values[mode === "activate" ? -id : id] ?? "";
    const savedValue = !rejected && str(item?.submitted_value) !== "";
    const savedFile = !rejected && (str(item?.file_path) !== "" || str(item?.submitted_value) !== "");
    const filled = str(rule.input_type) === "file" ? Boolean(files[id]) || savedFile : value.trim() !== "" || savedValue;
    return filled ? [] : [str(rule.label) || "Evrak"];
  });
}

export const MEDIA_ACCEPT = ".jpg,.jpeg,.png,.webp,.mp4,.pdf,image/jpeg,image/png,image/webp,video/mp4,application/pdf";
export const MEDIA_MAX_BYTES = 20 * 1024 * 1024;

export function mediaFileError(file: { name: string; size: number }): string | null {
  if (!/\.(jpe?g|png|webp|mp4|pdf)$/i.test(file.name)) return file.name + ": yalnız JPG, PNG, WEBP, MP4 veya PDF yüklenebilir.";
  if (file.size > MEDIA_MAX_BYTES) return file.name + ": dosya 20 MB sınırını aşıyor.";
  if (file.size === 0) return file.name + ": dosya boş.";
  return null;
}

export function moveMedia<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export type ReviewDecision = { status: "approved" | "rejected"; rejection_reason?: string };

export function reviewIssues(rows: readonly RuleRow[], decisions: Record<number, ReviewDecision>): string[] {
  return rows.flatMap(({ rule, item }) => {
    if (item?.status !== "pending") return [];
    const d = decisions[Number(rule.id)];
    const label = str(rule.label) || "Evrak";
    if (!d) return [label + " incelemesi"];
    if (d.status === "rejected" && (d.rejection_reason ?? "").trim().length < 3) return [label + " düzeltme nedeni"];
    return [];
  });
}
