/** REOS P8 portal publication matrix. Status text is the accessible name; icons differ by shape. */

export const INTEGRATION_EXPORT_REPORT = "entegrasyon-takip";

export const DRY_RUN_NOTICE = "Test modu: portallara gerçek gönderim yapılmaz.";

export const ACCOUNT_PENDING = "Hesap bilgisi bekleniyor";

export const LINK_WAITING = "Bağlı değil";

export const LINK_CONNECTED = "Bağlı";

export const PAGE_SIZE = 20;

export const PUBLICATION_STATUSES = ["not_sent", "queued", "sending", "sent", "failed"] as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export type StatusIcon = "check" | "alert" | "tray" | "more" | "swap";

export type IntegrationAudience = "hq" | "advisor" | "office";

export type IntegrationFilters = {
  property_type: string;
  transaction_type: string;
  search: string;
  office_id: string;
  scope: string;
  intranet_no: string;
  complex: string;
  city_id: string;
  district_id: string;
  neighborhood_id: string;
  status: string;
};

export type PortalChannel = {
  key: string;
  label: string;
  enabled: boolean;
  connected: boolean;
  dryRun: boolean;
};

export type HistoryEvent = {
  fromStatus: string;
  toStatus: string;
  fromLabel: string;
  toLabel: string;
  message: string;
  attemptCount: number;
  at: string;
};

export type PortalCell = {
  key: string;
  label: string;
  status: string;
  statusLabel: string;
  errorMessage: string;
  attemptCount: number;
  lastAttemptAt: string;
  nextRetryAt: string;
  sentAt: string;
  history: HistoryEvent[];
};

export type MatrixPortfolio = {
  id: string;
  intranetNo: string;
  title: string;
  portfolioType: string;
  transactionType: string;
  officeId: string;
  officeName: string;
  city: string;
  district: string;
  neighborhood: string;
  complexName: string;
};

export type MatrixRow = {
  portfolio: MatrixPortfolio;
  portals: PortalCell[];
};

export type MatrixPage = {
  rows: MatrixRow[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
};

export type QueueOutcome = {
  portal: string;
  queued: boolean;
  reason: string;
  already: boolean;
};

export type ExportColumn = { key: string; label: string; type: "text" };

const STATUS_LABEL: Record<PublicationStatus, string> = {
  not_sent: "Gönderilmedi",
  queued: "Gönderim Aşamasında",
  sending: "Gönderim Aşamasında",
  sent: "Gönderildi",
  failed: "Hata",
};

const STATUS_ICON: Record<PublicationStatus, StatusIcon> = {
  not_sent: "tray",
  queued: "more",
  sending: "swap",
  sent: "check",
  failed: "alert",
};

export const STATUS_FILTERS: readonly { value: PublicationStatus; label: string }[] = [
  { value: "not_sent", label: STATUS_LABEL.not_sent },
  { value: "queued", label: STATUS_LABEL.queued },
  { value: "sending", label: STATUS_LABEL.sending },
  { value: "sent", label: STATUS_LABEL.sent },
  { value: "failed", label: STATUS_LABEL.failed },
];

export const LISTING_OPTIONS = [
  { value: "mine", label: "Benim Portföylerim" },
  { value: "office", label: "Ofisimdeki Portföyler" },
] as const;

export function emptyIntegrationFilters(scope = ""): IntegrationFilters {
  return {
    property_type: "",
    transaction_type: "",
    search: "",
    office_id: "",
    scope,
    intranet_no: "",
    complex: "",
    city_id: "",
    district_id: "",
    neighborhood_id: "",
    status: "",
  };
}

export function integrationAudience(role: string | null | undefined): IntegrationAudience {
  const key = (role ?? "").trim().toLowerCase();
  if (key === "agent" || key === "consultant" || key === "advisor") return "advisor";
  if (key === "franchise_admin" || key === "franchise_staff" || key === "superadmin" || key === "admin" || key === "hq") return "hq";
  return "office";
}

export function defaultScope(audience: IntegrationAudience): "" | "mine" | "office" {
  if (audience === "advisor") return "mine";
  if (audience === "office") return "office";
  return "";
}

export function showOfficeFilter(audience: IntegrationAudience): boolean {
  return audience === "hq";
}

export function isPublicationStatus(value: string): value is PublicationStatus {
  return (PUBLICATION_STATUSES as readonly string[]).includes(value);
}

export function statusLabel(status: string): string {
  return isPublicationStatus(status) ? STATUS_LABEL[status] : "Gönderilmedi";
}

export function statusIcon(status: string): StatusIcon {
  return isPublicationStatus(status) ? STATUS_ICON[status] : "tray";
}

export function showRetry(status: string, canWrite: boolean): boolean {
  return canWrite && status === "failed";
}

export function showPublish(canWrite: boolean): boolean {
  return canWrite;
}

/** Notice stays unless every loaded channel explicitly reports dry-run off. */
export function isDryRun(channels: readonly { dryRun: boolean }[]): boolean {
  return channels.length === 0 || channels.some((channel) => channel.dryRun);
}

export function accountLinkText(connected: boolean): typeof LINK_CONNECTED | typeof LINK_WAITING {
  return connected ? LINK_CONNECTED : LINK_WAITING;
}

export function defaultPortalSelection(channels: readonly { key: string; enabled: boolean }[]): string[] {
  const enabled = channels.filter((channel) => channel.enabled).map((channel) => channel.key);
  return enabled.length > 0 ? enabled : channels.map((channel) => channel.key);
}

export function queueOutcomeText(outcome: { queued: boolean; reason?: string; already?: boolean }): string {
  if (outcome.queued && outcome.already) return "Gönderim aşamasında";
  if (outcome.queued) return "Gönderim aşamasına alındı";
  const reason = outcome.reason?.trim() ?? "";
  return reason || "Gönderilemedi";
}

export function publicationListPath(filters: IntegrationFilters, page: number, officeFilter: boolean): string {
  const params = new URLSearchParams();
  const set = (key: string, value: string) => {
    const trimmed = value.trim();
    if (trimmed) params.set(key, trimmed);
  };
  set("property_type", filters.property_type);
  set("transaction_type", filters.transaction_type);
  set("search", filters.search);
  if (officeFilter) set("office_id", filters.office_id);
  set("scope", filters.scope);
  set("intranet_no", filters.intranet_no);
  const complex = filters.complex.trim();
  if (complex) params.set(/^\d+$/.test(complex) ? "complex_id" : "complex", complex);
  set("city_id", filters.city_id);
  set("district_id", filters.district_id);
  set("neighborhood_id", filters.neighborhood_id);
  set("status", filters.status);
  params.set("page", String(Math.max(1, page)));
  params.set("limit", String(PAGE_SIZE));
  return `portal-publications?${params.toString()}`;
}

export function publicationDetailPath(portfolioId: string): string {
  return `portal-publications/${encodeURIComponent(portfolioId)}`;
}

export function publicationQueuePath(portfolioId: string): string {
  return `portfolios/${encodeURIComponent(portfolioId)}/portal-publications`;
}

export function publicationRetryPath(portfolioId: string, portal: string): string {
  return `portal-publications/${encodeURIComponent(portfolioId)}/${encodeURIComponent(portal)}/retry`;
}

export function orderCells(cells: readonly PortalCell[], channels: readonly { key: string; label: string }[]): PortalCell[] {
  if (channels.length === 0) return [...cells];
  const byKey = new Map(cells.map((cell) => [cell.key, cell]));
  return channels.map((channel) => byKey.get(channel.key) ?? emptyCell(channel.key, channel.label));
}

export function parseChannels(payload: unknown): PortalChannel[] {
  return listOf(payload).flatMap((item) => {
    const row = asRecord(item);
    if (!row) return [];
    const key = str(row.key);
    if (!key) return [];
    return [{
      key,
      label: str(row.label) || key,
      enabled: bool(row.enabled),
      connected: bool(row.connected),
      dryRun: bool(row.dry_run),
    }];
  });
}

export function parseMatrix(payload: unknown): MatrixPage {
  const root = asRecord(payload);
  const page = asRecord(root?.pagination);
  const rows = listOf(payload).flatMap((item) => {
    const parsed = parseRow(item);
    return parsed ? [parsed] : [];
  });
  const current = positive(page?.current_page, 1);
  const perPage = positive(page?.per_page, PAGE_SIZE);
  const total = positive(page?.total_items, rows.length);
  const totalPages = positive(page?.total_pages, Math.max(1, Math.ceil(total / perPage)));
  return { rows, page: current, perPage, total, totalPages };
}

export function parseDetail(payload: unknown): MatrixRow | null {
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  return data ? parseRow(data) : null;
}

export function parseQueueOutcomes(payload: unknown): QueueOutcome[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  const portals = data?.portals;
  const items = Array.isArray(portals) ? portals : [];
  return items.flatMap((item) => {
    const row = asRecord(item);
    if (!row) return [];
    const portal = str(row.portal);
    if (!portal) return [];
    return [{
      portal,
      queued: bool(row.queued),
      reason: str(row.reason),
      already: bool(row.already),
    }];
  });
}

export function historyText(event: HistoryEvent): string {
  const to = event.toLabel || statusLabel(event.toStatus);
  const from = event.fromLabel || (event.fromStatus ? statusLabel(event.fromStatus) : "");
  const move = from ? `${from} → ${to}` : to;
  return event.message ? `${move} — ${event.message}` : move;
}

export function integrationExport(rows: readonly MatrixRow[], channels: readonly { key: string; label: string }[]): {
  columns: ExportColumn[];
  rows: Record<string, string>[];
} {
  const columns: ExportColumn[] = [
    { key: "title", label: "Portföy", type: "text" },
    { key: "intranet_no", label: "İntranet No", type: "text" },
    { key: "office", label: "Ofis", type: "text" },
    ...channels.map((channel) => ({ key: channel.key, label: channel.label, type: "text" as const })),
  ];
  return {
    columns,
    rows: rows.map((row) => {
      const cells = orderCells(row.portals, channels);
      const record: Record<string, string> = {
        title: row.portfolio.title,
        intranet_no: row.portfolio.intranetNo,
        office: row.portfolio.officeName,
      };
      for (const cell of cells) record[cell.key] = cell.statusLabel || statusLabel(cell.status);
      return record;
    }),
  };
}

function parseRow(value: unknown): MatrixRow | null {
  const row = asRecord(value);
  if (!row) return null;
  const portfolio = asRecord(row.portfolio);
  if (!portfolio) return null;
  const id = str(portfolio.id);
  if (!id) return null;
  const portals = asRecord(row.portals);
  const cells = portals
    ? Object.entries(portals).flatMap(([key, cell]) => {
      const parsed = parseCell(key, cell);
      return parsed ? [parsed] : [];
    })
    : [];
  return {
    portfolio: {
      id,
      intranetNo: str(portfolio.intranet_no) || id,
      title: str(portfolio.title) || id,
      portfolioType: str(portfolio.portfolio_type),
      transactionType: str(portfolio.transaction_type),
      officeId: str(portfolio.office_id),
      officeName: str(portfolio.office_name),
      city: str(portfolio.city),
      district: str(portfolio.district),
      neighborhood: str(portfolio.neighborhood),
      complexName: str(portfolio.complex),
    },
    portals: cells,
  };
}

function parseCell(key: string, value: unknown): PortalCell | null {
  const row = asRecord(value);
  if (!row) return null;
  const status = str(row.status) || "not_sent";
  const history = Array.isArray(row.history)
    ? row.history.flatMap((item) => {
      const event = asRecord(item);
      if (!event) return [];
      return [{
        fromStatus: str(event.from_status),
        toStatus: str(event.to_status),
        fromLabel: str(event.from_label),
        toLabel: str(event.to_label),
        message: str(event.message),
        attemptCount: positive(event.attempt_count, 0),
        at: str(event.at),
      }];
    })
    : [];
  return {
    key: str(row.key) || key,
    label: str(row.label) || key,
    status,
    statusLabel: str(row.status_label) || statusLabel(status),
    errorMessage: str(row.error_message),
    attemptCount: positive(row.attempt_count, 0),
    lastAttemptAt: str(row.last_attempt_at),
    nextRetryAt: str(row.next_retry_at),
    sentAt: str(row.sent_at),
    history,
  };
}

function emptyCell(key: string, label: string): PortalCell {
  return {
    key,
    label,
    status: "not_sent",
    statusLabel: statusLabel("not_sent"),
    errorMessage: "",
    attemptCount: 0,
    lastAttemptAt: "",
    nextRetryAt: "",
    sentAt: "",
    history: [],
  };
}

function listOf(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  if (!root) return [];
  if (Array.isArray(root.data)) return root.data;
  return [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Record<string, unknown>;
  return null;
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function bool(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

function positive(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}
