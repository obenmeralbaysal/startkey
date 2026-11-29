export const PORTFOLIO_TABS = ["all", "active", "pending", "waiting", "draft", "revision", "closed"] as const;

export const TAB_COUNT_PLACEHOLDER = "…";

export type PortfolioTab = (typeof PORTFOLIO_TABS)[number];

export type PortfolioScope = "mine" | "all";

export type PortfolioSort = "" | "price_asc" | "price_desc";

export type PortfolioRow = Record<string, unknown>;

/** Proxy paths. Approve is on the office proxy today. The other two are not a confirmed Reonix contract. */
export const PORTFOLIO_LIST_API = {
  list: "GET portfolios",
  approve: "POST portfolios/{id}/approve",
  revision: "POST portfolios/{id}/revision-request",
} as const;

/**
 * Reonix contracts the portal does not treat as available.
 * Scope is still sent. Status is filtered here. Revision is posted to the stub path.
 */
export const MISSING_PORTFOLIO_ENDPOINTS = [
  "GET portfolios?status=&scope=mine|all — status filter and scope=mine|all are not confirmed. The screen filters status locally and still sends scope.",
  "POST portfolios/{id}/revision-request — mandatory note, status revision_requested, in-app notification to the consultant. portfolios/{id}/reject exists and does not carry that contract.",
] as const;

const APPROVE_ROLES = new Set(["owner", "manager", "office_manager"]);

const ACTIVE = new Set(["active", "aktif", "published", "live", "yayinda", "yayında"]);
const PENDING = new Set(["pending", "pending_approval", "awaiting_approval", "onay_bekliyor", "onay_bekleyen"]);
const WAITING = new Set(["incomplete_data", "eksik_veri", "awaiting_sahibinden", "activation_errors", "awaiting_eids", "eids", "eids_pending"]);
const DRAFT = new Set(["prospect", "taslak", "draft"]);
const REVISION = new Set(["revision", "revision_requested", "changes_requested", "duzeltme", "düzeltme", "duzeltme_istenen", "düzeltme_istenen", "duzeltme_istendi", "düzeltme_istendi"]);
const CLOSED = new Set(["closed", "kapatildi", "kapatıldı", "inactive", "kapali", "kapalı"]);
const ALL_COUNT_KEYS = new Set(["all", "total", "tumu", "tümü"]);

const WAIT_LABELS: Record<string, string> = {
  incomplete_data: "Eksik veri",
  eksik_veri: "Eksik veri",
  awaiting_sahibinden: "Sahibinden",
  sahibinden: "Sahibinden",
  activation_errors: "Eksik veri",
  awaiting_eids: "EİDS",
  eids: "EİDS",
  eids_pending: "EİDS",
};

export function canApprovePortfolios(role: string): boolean {
  return APPROVE_ROLES.has(role);
}

/** Consultants see Tümü only when the office membership flag is on. */
export function canSeeAllPortfolios(role: string, office: { can_view_all_portfolios?: boolean } | undefined): boolean {
  if (canApprovePortfolios(role)) return true;
  return role === "agent" && office?.can_view_all_portfolios === true;
}

export function showApprovalActions(role: string, tab: PortfolioTab): boolean {
  return canApprovePortfolios(role) && tab === "pending";
}

export function portfolioListPath(scope: PortfolioScope, page = 1): string {
  const params = new URLSearchParams({ scope });
  if (Number.isInteger(page) && page > 1) params.set("page", String(page));
  return `portfolios?${params.toString()}`;
}

export function isPortfolioTab(value: string | null | undefined): value is PortfolioTab {
  return value != null && (PORTFOLIO_TABS as readonly string[]).includes(value);
}

export function approvePortfolioPath(id: string): string {
  return `portfolios/${encodeURIComponent(id)}/approve`;
}

export function revisionPortfolioPath(id: string): string {
  return `portfolios/${encodeURIComponent(id)}/revision-request`;
}

export function revisionNoteMissing(note: string): boolean {
  return note.trim() === "";
}

export function revisionPortfolioBody(note: string): { note: string } | null {
  const trimmed = note.trim();
  if (!trimmed) return null;
  return { note: trimmed };
}

export function portfolioTab(status: unknown): PortfolioTab | null {
  const value = normalizeStatus(status);
  if (ACTIVE.has(value)) return "active";
  if (PENDING.has(value)) return "pending";
  if (WAITING.has(value)) return "waiting";
  if (DRAFT.has(value)) return "draft";
  if (REVISION.has(value)) return "revision";
  if (CLOSED.has(value)) return "closed";
  return null;
}

export function hasActivationWait(row: PortfolioRow): boolean {
  return activationItems(row).length > 0;
}

/** Waiting wins when the row still has activation errors, even if status says otherwise. */
export function rowTab(row: PortfolioRow): PortfolioTab | null {
  if (hasActivationWait(row)) return "waiting";
  return portfolioTab(row.status ?? row.state);
}

export function waitingBadge(row: PortfolioRow): string {
  const labels: string[] = [];
  const status = normalizeStatus(row.status ?? row.state);
  const statusLabel = WAIT_LABELS[status];
  if (statusLabel) labels.push(statusLabel);
  for (const item of activationItems(row)) {
    const label = activationLabel(item);
    if (label && !labels.includes(label)) labels.push(label);
  }
  if (portfolioMediaMissing(row)) {
    if (labels.length === 0) labels.push("İşlem bekleyen");
    if (!labels.includes("fotoğraf bekleniyor")) labels.push("fotoğraf bekleniyor");
  }
  return labels.join(" · ");
}

/** True only when the payload clearly says there are no photos; unknown media is left alone. */
export function portfolioMediaMissing(row: PortfolioRow): boolean {
  const countKeys = ["media_count", "photos_count", "photo_count", "image_count", "images_count"];
  for (const key of countKeys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value <= 0;
  }
  for (const key of ["has_media", "has_photos", "has_images"]) {
    if (row[key] === false) return true;
    if (row[key] === true) return false;
  }
  for (const key of ["media", "photos", "images", "files", "gallery"]) {
    if (Array.isArray(row[key])) return row[key].length === 0;
  }
  return false;
}

export function figuresWithListCounts<T extends { active: number; pending: number }>(figures: T, payload: unknown): T {
  const counts = countsFromStatusMeta(payload);
  if (!counts) return figures;
  return { ...figures, active: counts.active, pending: counts.pending };
}

export function portfolioOwnerId(row: PortfolioRow): string | null {
  for (const key of ["user_id", "agent_id", "consultant_id", "owner_id", "created_by"]) {
    const id = numericId(row[key]);
    if (id) return id;
  }
  for (const key of ["agent", "consultant", "user"]) {
    const nested = row[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const id = numericId((nested as PortfolioRow).id);
      if (id) return id;
    }
  }
  return null;
}

export function keepOwnPortfolios(rows: readonly PortfolioRow[], userId: number | null, onlyOwn: boolean): PortfolioRow[] {
  if (!onlyOwn || userId == null || userId <= 0) return [...rows];
  const mine = String(userId);
  return rows.filter((row) => {
    const owner = portfolioOwnerId(row);
    return owner == null || owner === mine;
  });
}

export function tabCounts(rows: readonly PortfolioRow[]): Record<PortfolioTab, number> {
  const counts: Record<PortfolioTab, number> = { all: rows.length, active: 0, pending: 0, waiting: 0, draft: 0, revision: 0, closed: 0 };
  for (const row of rows) {
    const tab = rowTab(row);
    if (tab && tab !== "all") counts[tab] += 1;
  }
  return counts;
}

export function tabCountLabel(count: number | null | undefined): string {
  return count == null ? TAB_COUNT_PLACEHOLDER : String(count);
}

export type PortfolioPager = {
  page: number;
  lastPage: number;
  total: number | null;
  prev: number | null;
  next: number | null;
};

/** Badge counts from `meta.status_counts` for the whole set. Null when the API did not send them. */
export function countsFromStatusMeta(payload: unknown): Record<PortfolioTab, number> | null {
  const counts = findStatusCounts(payload);
  if (!counts) return null;
  const result: Record<PortfolioTab, number> = { all: 0, active: 0, pending: 0, waiting: 0, draft: 0, revision: 0, closed: 0 };
  let explicitAll: number | null = null;
  let sum = 0;
  for (const [key, value] of Object.entries(counts)) {
    const number = countValue(value);
    if (number == null) continue;
    const normalized = normalizeStatus(key);
    if (ALL_COUNT_KEYS.has(normalized)) {
      explicitAll = number;
      continue;
    }
    sum += number;
    const tab = portfolioTab(key);
    if (tab && tab !== "all") result[tab] += number;
  }
  result.all = explicitAll ?? sum;
  return result;
}

export function readPortfolioPager(payload: unknown, requestedPage = 1): PortfolioPager {
  const meta = findMeta(payload);
  const asked = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const page = countValue(meta ? firstOf(meta, ["current_page", "page"]) : null) ?? asked;
  const last = countValue(meta ? firstOf(meta, ["last_page", "lastPage", "total_pages"]) : null) ?? page;
  const total = countValue(meta ? firstOf(meta, ["total"]) : null);
  const lastPage = Math.max(1, last, page);
  const current = Math.min(Math.max(1, page), lastPage);
  return {
    page: current,
    lastPage,
    total,
    prev: current > 1 ? current - 1 : null,
    next: current < lastPage ? current + 1 : null,
  };
}

export function portfolioPageLabel(page: number, lastPage: number): string {
  return `${page} / ${lastPage}`;
}

export type PortfolioPrimaryKind = "approve" | "sahibinden" | "publish" | "showcase";

export function portfolioPrimaryKind(row: PortfolioRow, canApprove: boolean): PortfolioPrimaryKind {
  const tab = rowTab(row);
  if (tab === "pending" && canApprove) return "approve";
  if (tab === "draft" || tab === "waiting") return "sahibinden";
  if (tab === "active") return "showcase";
  return "publish";
}

export function portfolioTitle(row: PortfolioRow): string {
  const title = text(row.title) || text(row.name);
  return title || (row.id == null ? "" : String(row.id));
}

export function portfolioCode(row: PortfolioRow): string {
  const code = text(row.listing_no) || text(row.code) || text(row.no) || text(row.portfolio_no);
  if (code) return code.startsWith("#") ? code : `#${code}`;
  return row.id == null ? "" : `#${row.id}`;
}

export function portfolioPlace(row: PortfolioRow): string {
  return text(row.neighborhood_name) || text(row.neighborhood) || text(row.district_name) || text(row.district) || text(row.location) || "";
}

export function portfolioCategory(row: PortfolioRow): string {
  return text(row.category_name) || text(row.category) || text(row.type_name) || "";
}

export function portfolioConsultant(row: PortfolioRow): string {
  const named = text(row.agent_name) || text(row.consultant_name) || text(row.user_name);
  if (named) return named;
  for (const key of ["agent", "consultant", "user"]) {
    const nested = row[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const person = nested as PortfolioRow;
      const joined = `${text(person.first_name)} ${text(person.last_name)}`.trim();
      if (joined) return joined;
      if (text(person.name)) return text(person.name);
    }
  }
  return "";
}

export function portfolioRent(row: PortfolioRow): boolean {
  const kind = `${text(row.listing_type)} ${text(row.deal_type)} ${text(row.type)}`.toLocaleLowerCase("tr-TR");
  return kind.includes("rent") || kind.includes("kira");
}

export function portfolioPrice(row: PortfolioRow): number | null {
  const value = row.price ?? row.amount;
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value.replace(/[^\d.-]/g, "")) : Number.NaN;
  return Number.isFinite(number) ? number : null;
}

export function filterPortfolios(
  rows: readonly PortfolioRow[],
  input: { tab: PortfolioTab; q: string; category: string; consultant: string; sort: PortfolioSort },
): PortfolioRow[] {
  const q = input.q.trim().toLocaleLowerCase("tr-TR");
  const matched = rows.filter((row) => {
    if (input.tab !== "all" && rowTab(row) !== input.tab) return false;
    if (input.category && portfolioCategory(row) !== input.category) return false;
    if (input.consultant && portfolioConsultant(row) !== input.consultant) return false;
    if (!q) return true;
    const haystack = `${portfolioTitle(row)} ${portfolioCode(row)} ${portfolioPlace(row)}`.toLocaleLowerCase("tr-TR");
    return haystack.includes(q);
  });
  if (!input.sort) return matched;
  return matched
    .map((row, index) => ({ row, index }))
    .sort((left, right) => comparePrice(left.row, right.row, input.sort) || left.index - right.index)
    .map((entry) => entry.row);
}

export function optionValues(rows: readonly PortfolioRow[], pick: (row: PortfolioRow) => string): string[] {
  const values = new Set<string>();
  for (const row of rows) {
    const value = pick(row).trim();
    if (value) values.add(value);
  }
  return [...values].sort((left, right) => left.localeCompare(right, "tr"));
}

export function withPortfolioStatus(rows: readonly PortfolioRow[], id: string, status: string): PortfolioRow[] {
  return rows.map((row) => (String(row.id) === id ? { ...row, status } : row));
}

export function portfolioSwatch(id: string): string {
  const palette = ["#8ea0c8", "#c4b39a", "#9bb89a", "#a9b0c4", "#c4a98a"];
  let hash = 0;
  for (const char of id) hash = (hash + char.charCodeAt(0)) % palette.length;
  return palette[hash] ?? palette[0];
}

function normalizeStatus(status: unknown): string {
  return String(status ?? "").trim().toLocaleLowerCase("tr-TR").replace(/[\s-]+/g, "_");
}

function activationItems(row: PortfolioRow): unknown[] {
  const value = row.activation_errors ?? row.activationErrors;
  if (Array.isArray(value)) return value.filter((item) => item != null && item !== "");
  if (typeof value === "string" && value.trim()) return [value];
  if (value && typeof value === "object" && Object.keys(value).length > 0) return [value];
  return [];
}

function activationLabel(item: unknown): string {
  if (typeof item === "string") return WAIT_LABELS[normalizeStatus(item)] || item.trim();
  if (!isRecord(item)) return "";
  const code = normalizeStatus(item.code ?? item.kind ?? item.type ?? item.key);
  if (WAIT_LABELS[code]) return WAIT_LABELS[code];
  const message = text(item.label) || text(item.message) || text(item.name);
  return message;
}

function findMeta(payload: unknown): Record<string, unknown> | null {
  if (!isRecord(payload)) return null;
  if (isRecord(payload.meta)) return payload.meta;
  if (isRecord(payload.data) && isRecord(payload.data.meta)) return payload.data.meta;
  if ("current_page" in payload || "last_page" in payload || "status_counts" in payload) return payload;
  return null;
}

function findStatusCounts(payload: unknown): Record<string, unknown> | null {
  const meta = findMeta(payload);
  if (meta && isRecord(meta.status_counts)) return meta.status_counts;
  if (isRecord(payload) && isRecord(payload.status_counts)) return payload.status_counts;
  return null;
}

function firstOf(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (key in record) return record[key];
  }
  return null;
}

function countValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function comparePrice(left: PortfolioRow, right: PortfolioRow, sort: PortfolioSort): number {
  const a = portfolioPrice(left);
  const b = portfolioPrice(right);
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return sort === "price_asc" ? a - b : b - a;
}

function numericId(value: unknown): string | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return String(value);
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return String(Number(value));
  return null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
