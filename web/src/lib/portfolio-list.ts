export const PORTFOLIO_TABS = ["all", "active", "pending", "waiting", "draft", "revision", "closed"] as const;

export const TAB_COUNT_PLACEHOLDER = "…";

export type PortfolioTab = (typeof PORTFOLIO_TABS)[number];

export type PortfolioScope = "mine" | "all";

/** The empty value is the server's own order, newest first. */
export const PORTFOLIO_SORTS = ["", "created_asc", "price_desc", "price_asc", "title_asc", "title_desc"] as const;

export type PortfolioSort = (typeof PORTFOLIO_SORTS)[number];

export const PORTFOLIO_VIEWS = ["list", "board", "map"] as const;

export type PortfolioView = (typeof PORTFOLIO_VIEWS)[number];

export type PortfolioDeal = "" | "sale" | "rent";

/** Attribute id → one exact value, or a list where any value matches. */
export type PortfolioAttributes = Readonly<Record<string, string | readonly string[]>>;

export type PortfolioRow = Record<string, unknown>;

export const PORTFOLIO_PAGE_SIZE = 20;

/** Reonix statuses behind each tab. The list and its tab count ask the API for the same statuses. */
export const PORTFOLIO_TAB_STATUS: Record<PortfolioTab, readonly string[]> = {
  all: [],
  active: ["active"],
  pending: ["pending_activation_approval", "pending_closing_approval"],
  waiting: ["incomplete_data"],
  draft: ["prospect", "draft"],
  revision: ["revisions_requested"],
  closed: ["closed"],
};

/** Tabs whose count needs its own request. Tümü and Kapatıldı come from `meta.status_counts`. */
const COUNTED_TABS: readonly PortfolioTab[] = ["active", "pending", "waiting", "draft", "revision"];

export type PortfolioFilters = {
  scope: PortfolioScope;
  q: string;
  category: string;
  consultant: string;
  type: PortfolioDeal;
  priceMin: string;
  priceMax: string;
  attrs: PortfolioAttributes;
};

export const EMPTY_FILTERS: Omit<PortfolioFilters, "scope"> = { q: "", category: "", consultant: "", type: "", priceMin: "", priceMax: "", attrs: {} };

export type PortfolioListState = PortfolioFilters & {
  tab: PortfolioTab;
  view: PortfolioView;
  sort: PortfolioSort;
  page: number;
};

const APPROVE_ROLES = new Set(["owner", "manager", "office_manager"]);

const ACTIVE = new Set(["active", "aktif", "published", "live", "yayinda", "yayında"]);
const PENDING = new Set(["pending", "pending_approval", "awaiting_approval", "onay_bekliyor", "onay_bekleyen", "pending_activation_approval", "pending_closing_approval"]);
const WAITING = new Set(["incomplete_data", "eksik_veri", "awaiting_sahibinden", "activation_errors", "awaiting_eids", "eids", "eids_pending"]);
const DRAFT = new Set(["prospect", "taslak", "draft"]);
const REVISION = new Set(["revision", "revision_requested", "revisions_requested", "changes_requested", "duzeltme", "düzeltme", "duzeltme_istenen", "düzeltme_istenen", "duzeltme_istendi", "düzeltme_istendi"]);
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

/** Approve and send back work only on listings that wait for the publish approval; a closing is reviewed on its own page. */
export function showApprovalActions(role: string, row: PortfolioRow): boolean {
  return canApprovePortfolios(role) && awaitsPublishApproval(row);
}

function awaitsPublishApproval(row: PortfolioRow): boolean {
  const status = normalizeStatus(row.status ?? row.state);
  return PENDING.has(status) && status !== "pending_closing_approval";
}

export function portfolioListPath(scope: PortfolioScope, page = 1): string {
  const params = new URLSearchParams({ scope });
  if (Number.isInteger(page) && page > 1) params.set("page", String(page));
  return `portfolios?${params.toString()}`;
}

function filterParams(filters: PortfolioFilters, userId: number | null): URLSearchParams {
  const params = new URLSearchParams({ scope: filters.scope });
  const own = filters.scope === "mine" && userId != null && userId > 0 ? String(userId) : "";
  const consultant = numericId(filters.consultant) ?? "";
  if (own || consultant) params.set("created_by", own || consultant);
  const q = filters.q.trim();
  if (q) params.set("search", q);
  const category = numericId(filters.category);
  if (category) params.set("category_id", category);
  if (filters.type) params.set("type", filters.type);
  const min = priceValue(filters.priceMin);
  const max = priceValue(filters.priceMax);
  if (min) params.set("price_min", min);
  if (max) params.set("price_max", max);
  for (const [id, value] of Object.entries(filters.attrs)) {
    if (!numericId(id)) continue;
    if (typeof value === "string") {
      if (value) params.set(`attr[${id}]`, value);
    } else {
      for (const item of value) params.append(`attr[${id}][]`, item);
    }
  }
  return params;
}

function priceValue(value: string | null): string {
  return value != null && /^\d{1,13}$/.test(value) && Number(value) > 0 ? value : "";
}

function applySort(params: URLSearchParams, sort: PortfolioSort): void {
  if (!sort) return;
  const [field, direction] = sort.split("_");
  params.set("sort_by", field === "created" ? "created_at" : field);
  params.set("sort_dir", direction);
}

/** Filters that sit in the filter panel. Scope, stage, and view have their own controls. */
export function activeFilterCount(filters: PortfolioFilters): number {
  return [filters.q.trim(), filters.category, filters.consultant, filters.type, filters.priceMin, filters.priceMax].filter(Boolean).length
    + Object.values(filters.attrs).filter((value) => value.length > 0).length;
}

export type PortfolioStage = "prospect" | "active" | "closed";

export const PORTFOLIO_STAGES: readonly PortfolioStage[] = ["prospect", "active", "closed"];

/** Returned listings go back to Potansiyel or stay in Aktif, so both columns ask for them; portfolioStage() picks the column. */
const STAGE_STATUS: Record<PortfolioStage, readonly string[]> = {
  prospect: ["prospect", "draft", "incomplete_data", "pending_activation_approval", "revisions_requested"],
  active: ["active", "pending_closing_approval", "revisions_requested"],
  closed: ["closed"],
};

export function portfolioBoardPath(filters: PortfolioFilters, sort: PortfolioSort, userId: number | null, stage: PortfolioStage, page: number): string {
  const params = filterParams(filters, userId);
  params.set("status", STAGE_STATUS[stage].join(","));
  applySort(params, sort);
  params.set("page", String(page));
  params.set("limit", String(PORTFOLIO_PAGE_SIZE));
  return `portfolios?${params.toString()}`;
}

export const PORTFOLIO_MAP_LIMIT = 500;

/** The map leaves closed listings out of Tümü unless the viewer asks for them. */
export function portfolioMapPath(state: PortfolioListState, userId: number | null, withClosed = false): string {
  const params = filterParams(state, userId);
  const open = [...new Set([...STAGE_STATUS.prospect, ...STAGE_STATUS.active])];
  const statuses = state.tab === "all" && !withClosed ? open : PORTFOLIO_TAB_STATUS[state.tab];
  if (statuses.length > 0) params.set("status", statuses.join(","));
  params.set("limit", String(PORTFOLIO_MAP_LIMIT));
  return `portfolios/map?${params.toString()}`;
}

/** Totals per stage for the board headings, as the office API groups them. */
export function stageCounts(payload: unknown): Partial<Record<PortfolioStage, number>> {
  const counts = findStatusCounts(payload) ?? {};
  const result: Partial<Record<PortfolioStage, number>> = {};
  for (const stage of PORTFOLIO_STAGES) {
    const value = countValue(counts[stage]);
    if (value != null) result[stage] = value;
  }
  return result;
}

/** One page of the list. Tab, search, filters, and sorting all run on the server. */
export function portfolioPagePath(state: PortfolioListState, userId: number | null): string {
  const params = filterParams(state, userId);
  const statuses = PORTFOLIO_TAB_STATUS[state.tab];
  if (statuses.length > 0) params.set("status", statuses.join(","));
  applySort(params, state.sort);
  params.set("page", String(state.page > 1 ? state.page : 1));
  params.set("limit", String(PORTFOLIO_PAGE_SIZE));
  return `portfolios?${params.toString()}`;
}

/** One-row requests with the same filters; only their total is used. */
export function portfolioCountPaths(filters: PortfolioFilters, userId: number | null): { tab: PortfolioTab; path: string }[] {
  return COUNTED_TABS.map((tab) => {
    const params = filterParams(filters, userId);
    params.set("status", PORTFOLIO_TAB_STATUS[tab].join(","));
    params.set("limit", "1");
    return { tab, path: `portfolios?${params.toString()}` };
  });
}

/** Published listings whose renewed permission document waits for approval stay Aktif and are also in Onay bekleyen. */
export function awaitsRenewalApproval(row: PortfolioRow): boolean {
  return row.awaiting_activation_approval === true && portfolioTab(row.status ?? row.state) !== "pending";
}

/** Tab counts from the one-row answers. A tab whose request failed stays out and shows the placeholder. */
export function portfolioCounts(answers: readonly { tab: PortfolioTab; payload: unknown }[]): Partial<Record<PortfolioTab, number>> {
  const result: Partial<Record<PortfolioTab, number>> = {};
  for (const { tab, payload } of answers) {
    const total = readPortfolioPager(payload).total;
    if (total != null) result[tab] = total;
    const whole = countsFromStatusMeta(payload);
    if (whole) {
      result.all = whole.all;
      result.closed = whole.closed;
    }
  }
  return result;
}

const STATE_KEYS = ["list", "scope", "q", "category", "consultant", "sort", "page", "type", "min", "max", "view"] as const;

const ATTR_ONE = "attr.";
const ATTR_ANY = "attrs.";

function readAttributes(params: URLSearchParams): PortfolioAttributes {
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    if (key.startsWith(ATTR_ONE)) {
      const id = numericId(key.slice(ATTR_ONE.length));
      const value = params.get(key);
      if (id && value) result[id] = value;
    } else if (key.startsWith(ATTR_ANY)) {
      const id = numericId(key.slice(ATTR_ANY.length));
      const values = params.getAll(key).filter(Boolean);
      if (id && values.length > 0) result[id] = values;
    }
  }
  return result;
}

/**
 * List state from the address, so a deep link, a refresh, and the back button open the same page.
 * A link that names only a tab (dashboard cards) opens the whole office for roles that can see it.
 */
export function readListState(search: string, seeAll: boolean): PortfolioListState {
  const params = new URLSearchParams(search);
  const list = params.get("list");
  const tab = isPortfolioTab(list) ? list : "all";
  const scope = params.get("scope") ?? (list ? "all" : "mine");
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  const type = params.get("type");
  return {
    tab,
    scope: seeAll && scope === "all" ? "all" : "mine",
    q: params.get("q") ?? "",
    category: numericId(params.get("category")) ?? "",
    consultant: numericId(params.get("consultant")) ?? "",
    type: type === "sale" || type === "rent" ? type : "",
    priceMin: priceValue(params.get("min")),
    priceMax: priceValue(params.get("max")),
    attrs: readAttributes(params),
    sort: PORTFOLIO_SORTS.find((item) => item === sort) ?? "",
    view: PORTFOLIO_VIEWS.find((item) => item === params.get("view")) ?? "list",
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The current query string with the list state written in. Other parameters stay as they are. */
export function writeListState(search: string, state: PortfolioListState): string {
  const params = clearListState(search);
  if (state.tab !== "all" || state.scope === "all") {
    params.set("list", state.tab);
    params.set("scope", state.scope);
  }
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.category) params.set("category", state.category);
  if (state.consultant) params.set("consultant", state.consultant);
  if (state.type) params.set("type", state.type);
  if (priceValue(state.priceMin)) params.set("min", state.priceMin);
  if (priceValue(state.priceMax)) params.set("max", state.priceMax);
  for (const [id, value] of Object.entries(state.attrs)) {
    if (typeof value === "string") {
      if (value) params.set(ATTR_ONE + id, value);
    } else {
      for (const item of value) params.append(ATTR_ANY + id, item);
    }
  }
  if (state.sort) params.set("sort", state.sort);
  if (state.view !== "list") params.set("view", state.view);
  if (state.page > 1) params.set("page", String(state.page));
  return params.toString();
}

export function clearListState(search: string): URLSearchParams {
  const params = new URLSearchParams(search);
  for (const key of STATE_KEYS) params.delete(key);
  for (const key of [...params.keys()]) {
    if (key.startsWith(ATTR_ONE) || key.startsWith(ATTR_ANY)) params.delete(key);
  }
  return params;
}

export function isPortfolioTab(value: string | null | undefined): value is PortfolioTab {
  return value != null && (PORTFOLIO_TABS as readonly string[]).includes(value);
}

export function approvePortfolioPath(id: string): string {
  return `portfolios/${encodeURIComponent(id)}/approve`;
}

/** Reonix sends the listing back to the consultant with this call; the status becomes revisions_requested. */
export function revisionPortfolioPath(id: string): string {
  return `portfolios/${encodeURIComponent(id)}/reject`;
}

export const REVISION_NOTE_MIN = 5;

export function revisionNoteMissing(note: string): boolean {
  return note.trim().length < REVISION_NOTE_MIN;
}

export function revisionPortfolioBody(note: string): { rejection_reason: string } | null {
  if (revisionNoteMissing(note)) return null;
  return { rejection_reason: note.trim() };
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
  // Reonix groups approvals under other stages, so its counts carry no pending figure to copy.
  const keys = Object.keys(findStatusCounts(payload) ?? {});
  const pending = keys.some((key) => portfolioTab(key) === "pending") ? counts.pending : figures.pending;
  return { ...figures, active: counts.active, pending };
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
  const meta = findPagination(payload) ?? findMeta(payload);
  const asked = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const page = countValue(meta ? firstOf(meta, ["current_page", "page"]) : null) ?? asked;
  const last = countValue(meta ? firstOf(meta, ["last_page", "lastPage", "total_pages"]) : null) ?? page;
  const total = countValue(meta ? firstOf(meta, ["total", "total_items"]) : null);
  const lastPage = Math.max(1, last);
  const current = Math.min(Math.max(1, page), lastPage);
  return {
    page: current,
    lastPage,
    total,
    prev: current > 1 ? current - 1 : null,
    next: current < lastPage ? current + 1 : null,
  };
}

/** First and last record number on the page. Null when the total is unknown or zero. */
export function listRange(pager: PortfolioPager, pageSize: number): { from: number; to: number; total: number } | null {
  if (!pager.total) return null;
  const from = (pager.page - 1) * pageSize + 1;
  return { from, to: Math.min(pager.total, pager.page * pageSize), total: pager.total };
}

export function portfolioPageLabel(page: number, lastPage: number): string {
  return `${page} / ${lastPage}`;
}

export type PortfolioPrimaryKind = "approve" | "sahibinden" | "publish" | "showcase";

export function portfolioPrimaryKind(row: PortfolioRow, canApprove: boolean): PortfolioPrimaryKind {
  const tab = rowTab(row);
  if (tab === "pending" && canApprove && awaitsPublishApproval(row)) return "approve";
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

export function portfolioConsultant(row: PortfolioRow): string {
  const named = text(row.agent_name) || text(row.consultant_name) || text(row.user_name);
  if (named) return named;
  for (const key of ["agent", "consultant", "user", "creator"]) {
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

/** Reonix lists send `pagination` next to `meta`. */
function findPagination(payload: unknown): Record<string, unknown> | null {
  if (!isRecord(payload)) return null;
  if (isRecord(payload.pagination)) return payload.pagination;
  if (isRecord(payload.data) && isRecord(payload.data.pagination)) return payload.data.pagination;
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

function numericId(value: unknown): string | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return String(value);
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return String(Number(value));
  return null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
