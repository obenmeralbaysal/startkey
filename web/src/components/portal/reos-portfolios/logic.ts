import { exportFileName, type XlsxColumn, type XlsxSheet } from "../../../lib/xlsx.ts";
import { eidsExportFields } from "./eids-fields.ts";

export const PORTFOLIO_QUERY_KEYS = [
  "q",
  "id",
  "category_root",
  "transaction_type",
  "category_id",
  "status",
  "uavt_code",
  "owner_contact_id",
  "city_id",
  "district_id",
  "neighborhood_id",
  "street",
  "site_name",
  "floor",
  "building_age_min",
  "building_age_max",
  "rooms",
  "area_min",
  "area_max",
  "price_min",
  "price_max",
  "currency",
  "installment",
  "swap",
  "luxury",
  "has_tenant",
  "office_id",
  "user_id",
  "eids_authorized",
  "eids_state",
  "eids_expiring",
  "eids_expires_before",
  "eids_expires_after",
  "contract_type",
  "wet_signed",
  "stale",
  "auto_passived",
  "sort",
  "page",
  "per_page",
  "export",
] as const;

export const MAP_QUERY_KEYS = [...PORTFOLIO_QUERY_KEYS, "limit"] as const;

export const CONTRACT_QUERY_KEYS = [
  "tab",
  "contract_type",
  "wet_signed",
  "office_id",
  "user_id",
  "q",
  "starts_from",
  "ends_to",
  "active_only",
  "page",
  "per_page",
  "export",
] as const;

export const CONTRACT_TABS = [
  { id: "owner_sale", label: "Mülk Sahibi Satılık", party: "owner", transaction_type: "sale" },
  { id: "owner_rent", label: "Mülk Sahibi Kiralık", party: "owner", transaction_type: "rent" },
  { id: "sale", label: "Satılık Sözleşmeler", party: "customer", transaction_type: "sale" },
  { id: "rent", label: "Kiralık Sözleşmeler", party: "customer", transaction_type: "rent" },
] as const;

export type ContractTabId = (typeof CONTRACT_TABS)[number]["id"];

export const STATUS_CHIPS = [
  { status: "active", label: "Aktif", count: "active" },
  { status: "pending_publish", label: "Yayın Onayı Bekliyor", count: "pending_publish" },
  { status: "pending_close", label: "Kapama Onayı Bekliyor", count: "pending_close" },
  { status: "draft", label: "Taslak-Envanter", count: "draft" },
  { status: "passive", label: "Pasif", count: "passive" },
] as const;

/** Display labels for the contract status keys. Reonix stores the key. */
export const STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  pending_publish: "Yayın Onayı Bekliyor",
  pending_close: "Kapama Onayı Bekliyor",
  draft: "Taslak/Envanter",
  passive: "Pasif",
  archived: "Arşiv",
  rejected: "Reddedildi",
  closed: "Kapandı",
};

export const SCREEN_TABS = [
  { id: "liste", label: "Detaylı Liste" },
  { id: "harita", label: "Harita Görünümü" },
  { id: "sozlesmeler", label: "Sözleşmeler" },
  { id: "guncel-olmayanlar", label: "Güncel Olmayanlar" },
  { id: "pasife-cekilenler", label: "Pasife Çekilenler" },
  { id: "excel", label: "Excel'den Yükle" },
  { id: "ayarlar", label: "Ayarlar" },
] as const;

export type ScreenTabId = (typeof SCREEN_TABS)[number]["id"];

/**
 * Map layers. `lib/config.ts` only exposes OSM (or one env satellite URL),
 * so the three named layers live here.
 */
export const MAP_LAYERS = [
  {
    id: "harita",
    label: "Harita",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap",
  },
  {
    id: "uydu",
    label: "Uydu",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community",
  },
  {
    id: "acik",
    label: "Açık Renk",
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: "© OpenStreetMap © CARTO",
  },
] as const;

export type MapLayerId = (typeof MAP_LAYERS)[number]["id"];

export function toQuery(allowed: readonly string[], source: Record<string, string>, omit: readonly string[] = []): string {
  const params = new URLSearchParams();
  const skipped = new Set(omit);
  for (const key of allowed) {
    if (skipped.has(key)) continue;
    const value = (source[key] ?? "").trim();
    if (value === "") continue;
    params.set(key, value);
  }
  return params.toString();
}

export function portfolioQuery(filters: Record<string, string>, extra: Record<string, string> = {}, omit: readonly string[] = []): string {
  return toQuery(PORTFOLIO_QUERY_KEYS, { ...filters, ...extra }, omit);
}

export function mapQuery(filters: Record<string, string>, extra: Record<string, string> = {}): string {
  return toQuery(MAP_QUERY_KEYS, { ...filters, ...extra }, ["page", "per_page", "export"]);
}

export function contractQuery(filters: Record<string, string>): string {
  return toQuery(CONTRACT_QUERY_KEYS, filters);
}

export function contractTab(id: string): (typeof CONTRACT_TABS)[number] {
  return CONTRACT_TABS.find((tab) => tab.id === id) ?? CONTRACT_TABS[0];
}

export function listedBadge(days: number): string {
  return `${days} gündür yayında`;
}

export function staleBadge(days: number): string {
  return `${days} gündür güncellenmedi`;
}

export function portfolioExportName(date = new Date()): string {
  return exportFileName("portfoy-listesi", date);
}

export function contractExportName(date = new Date()): string {
  return exportFileName("sozlesmeler", date);
}

export function errorExportName(date = new Date()): string {
  return exportFileName("hatali-satirlar", date);
}

export function officeCanImport(role: string): boolean {
  return role !== "agent";
}

export function officeCanEditSettings(role: string): boolean {
  return role === "owner" || role === "broker" || role === "manager" || role === "office_manager";
}

export function visibleTabs(
  mount: "hq" | "office",
  role: string,
  access: "read" | "write" = "write",
): readonly { id: ScreenTabId; label: string }[] {
  return SCREEN_TABS.filter((tab) => {
    if (access === "read" && (tab.id === "excel" || tab.id === "ayarlar")) return false;
    if (tab.id === "excel") return mount === "hq" || officeCanImport(role);
    if (tab.id === "ayarlar") return mount === "hq" || officeCanEditSettings(role);
    return true;
  });
}

export function isScreenTab(value: string | null | undefined): value is ScreenTabId {
  return SCREEN_TABS.some((tab) => tab.id === value);
}

export type TemplateColumn = {
  key: string;
  label: string;
  required: boolean;
  options: string[] | null;
  note: string;
};

export function templateSheets(columns: readonly TemplateColumn[], sheet = "Portföyler"): XlsxSheet[] {
  return [
    {
      name: sheet,
      columns: columns.map((column) => ({ key: column.key, label: column.label, type: "text" as const })),
      rows: [],
    },
    {
      name: "Açıklamalar",
      columns: [
        { key: "label", label: "Sütun" },
        { key: "required", label: "Zorunlu" },
        { key: "options", label: "İzin verilen" },
        { key: "note", label: "Not" },
      ],
      rows: columns.map((column): Record<string, unknown> => ({
        label: column.label,
        required: column.required ? "Evet" : "Hayır",
        options: column.options ? column.options.join(", ") : "",
        note: column.note,
      })),
    },
  ];
}

export function readTemplateColumns(payload: unknown): TemplateColumn[] {
  const data = record(record(payload)?.data) ?? record(payload);
  const columns = data?.columns;
  if (!Array.isArray(columns)) return [];
  const out: TemplateColumn[] = [];
  for (const item of columns) {
    const row = record(item);
    if (!row || typeof row.key !== "string" || typeof row.label !== "string") continue;
    const options = Array.isArray(row.options) ? row.options.filter((option): option is string => typeof option === "string") : null;
    out.push({
      key: row.key,
      label: row.label,
      required: row.required === true,
      options,
      note: typeof row.note === "string" ? row.note : "",
    });
  }
  return out;
}

export type PreviewRow = {
  row: number;
  ok: boolean;
  errors: { column: string; message: string }[];
  title: string;
  office_name: string;
  consultant_name: string;
  price: string;
  currency: string;
  status: string;
  portfolio_id: string;
};

export function sortPreviewRows<T extends { ok: boolean; row: number }>(rows: readonly T[]): T[] {
  return [...rows].sort((left, right) => {
    if (left.ok !== right.ok) return left.ok ? 1 : -1;
    return left.row - right.row;
  });
}

export function previewSummary(rows: readonly { ok: boolean }[]): { valid: number; invalid: number; text: string } {
  const valid = rows.filter((row) => row.ok).length;
  const invalid = rows.length - valid;
  return { valid, invalid, text: `${valid} satır geçerli, ${invalid} satır hatalı` };
}

export function readPreview(payload: unknown): { batchId: string; fileName: string; rows: PreviewRow[] } | null {
  const data = record(record(payload)?.data) ?? record(payload);
  if (!data || typeof data.batch_id !== "string") return null;
  const rows = Array.isArray(data.rows) ? data.rows.flatMap((item) => {
    const row = record(item);
    if (!row || typeof row.row !== "number") return [];
    const errors = Array.isArray(row.errors) ? row.errors.flatMap((error) => {
      const entry = record(error);
      if (!entry || typeof entry.message !== "string") return [];
      return [{ column: typeof entry.column === "string" ? entry.column : "", message: entry.message }];
    }) : [];
    const parsed: PreviewRow = {
      row: row.row,
      ok: row.ok === true,
      errors,
      title: text(row, "title"),
      office_name: text(row, "office_name"),
      consultant_name: text(row, "consultant_name"),
      price: text(row, "price"),
      currency: text(row, "currency"),
      status: text(row, "status"),
      portfolio_id: text(row, "portfolio_id"),
    };
    return [parsed];
  }) : [];
  return {
    batchId: data.batch_id,
    fileName: text(data, "file_name"),
    rows: sortPreviewRows(rows),
  };
}

export function createdPortfolioId(payload: unknown): string | null {
  const root = record(payload);
  const data = record(root?.data) ?? root;
  if (!data) return null;
  for (const key of ["id", "portfolio_id"]) {
    const value = data[key];
    if (typeof value === "number" && value > 0) return String(value);
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  const nested = record(data.portfolio);
  if (nested && (typeof nested.id === "number" || typeof nested.id === "string")) return String(nested.id);
  return null;
}

export function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  return "";
}

export function countOf(payload: unknown, key: string): number {
  const counts = record(record(payload)?.counts);
  const value = counts?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function pageMeta(payload: unknown): { current_page: number; last_page: number; per_page: number; total: number; truncated: boolean } {
  const meta = record(record(payload)?.meta);
  const num = (key: string, fallback: number) => {
    const value = meta?.[key];
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  };
  return {
    current_page: num("current_page", 1),
    last_page: num("last_page", 1),
    per_page: num("per_page", 25),
    total: num("total", 0),
    truncated: meta?.truncated === true,
  };
}

const EXPORT_CAP_KEYS = ["cap", "limit", "max", "export_limit", "truncated_to"] as const;

export function truncationNotice(payload: unknown): string {
  const meta = record(record(payload)?.meta);
  if (meta?.truncated !== true) return "";
  let cap = 5000;
  for (const key of EXPORT_CAP_KEYS) {
    const value = meta[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      cap = value;
      break;
    }
  }
  return `İlk ${cap} kayıt aktarıldı. Süzgeci daraltıp tekrar deneyin.`;
}

export function mapCapNote(payload: unknown, shown: number, limit = 200): string {
  if (shown <= 0) return "";
  const meta = record(record(payload)?.meta);
  const metaLimit = typeof meta?.limit === "number" && meta.limit > 0 ? meta.limit : limit;
  const capped = meta?.capped === true || meta?.truncated === true || shown >= metaLimit;
  if (!capped) return "";
  return `Son ${metaLimit} portföy gösteriliyor`;
}

export function dataRows(payload: unknown): Record<string, unknown>[] {
  const data = record(payload)?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((item) => {
    const row = record(item);
    return row ? [row] : [];
  });
}

export function staleSummaryCounts(payload: unknown): { stale_count: number; auto_passived_count: number } | null {
  const data = record(record(payload)?.data) ?? record(payload);
  if (!data) return null;
  const stale = data.stale_count;
  const passived = data.auto_passived_count;
  if (typeof stale !== "number" || typeof passived !== "number") return null;
  return { stale_count: stale, auto_passived_count: passived };
}

export function money(amount: string, currency: string): string {
  if (amount === "") return "";
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return `${amount} ${currency}`.trim();
  const code = currency === "TL" || currency === "₺" || currency === "" ? "TRY" : currency;
  try {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: code, maximumFractionDigits: 0 }).format(numeric);
  } catch {
    return `${amount} ${currency}`.trim();
  }
}

export const LIST_FILTER_DEFAULTS: Record<string, string> = {
  q: "",
  id: "",
  category_root: "",
  transaction_type: "",
  category_id: "",
  status: "",
  uavt_code: "",
  owner_contact_id: "",
  city_id: "",
  district_id: "",
  neighborhood_id: "",
  street: "",
  site_name: "",
  floor: "",
  building_age_min: "",
  building_age_max: "",
  rooms: "",
  area_min: "",
  area_max: "",
  price_min: "",
  price_max: "",
  currency: "",
  installment: "",
  swap: "",
  luxury: "",
  has_tenant: "",
  office_id: "",
  user_id: "",
  eids_authorized: "",
  eids_state: "",
  eids_expiring: "",
  eids_expires_before: "",
  eids_expires_after: "",
  contract_type: "",
  wet_signed: "",
  sort: "",
  page: "",
  per_page: "",
};

export const CONTRACT_FILTER_DEFAULTS: Record<string, string> = {
  tab: "owner_sale",
  contract_type: "",
  wet_signed: "",
  office_id: "",
  user_id: "",
  q: "",
  starts_from: "",
  ends_to: "",
  page: "",
};

export type PanelId = "liste" | "harita" | "sozlesmeler" | "guncel-olmayanlar" | "pasife-cekilenler";

export const PANEL_PREFIX: Record<PanelId, string> = {
  liste: "l_",
  harita: "h_",
  sozlesmeler: "c_",
  "guncel-olmayanlar": "s_",
  "pasife-cekilenler": "p_",
};

/** Contract sub-tab is `ctab` so it does not collide with the screen `tab`. */
export const CONTRACT_URL_ALIAS: Record<string, string> = { tab: "ctab" };

export function panelStorageKey(mount: "hq" | "office", panel: PanelId): string {
  return `reos-portfolios-${mount}-${panel}`;
}

export function prefixedDefaults(
  prefix: string,
  source: Record<string, string>,
  alias: Record<string, string> = {},
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    next[alias[key] ?? `${prefix}${key}`] = value;
  }
  return next;
}

export function unprefixedFilters(
  prefix: string,
  values: Record<string, string>,
  alias: Record<string, string> = {},
): Record<string, string> {
  const reverse: Record<string, string> = {};
  for (const [logical, urlKey] of Object.entries(alias)) reverse[urlKey] = logical;
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    const logical = reverse[key] ?? (key.startsWith(prefix) ? key.slice(prefix.length) : "");
    if (logical === "") continue;
    next[logical] = value;
  }
  return next;
}

export function listPanelDefaults(panel: Exclude<PanelId, "sozlesmeler">): Record<string, string> {
  return prefixedDefaults(PANEL_PREFIX[panel], LIST_FILTER_DEFAULTS);
}

export function contractPanelDefaults(): Record<string, string> {
  return prefixedDefaults(PANEL_PREFIX.sozlesmeler, CONTRACT_FILTER_DEFAULTS, CONTRACT_URL_ALIAS);
}

const PAGING_KEYS = new Set(["page", "per_page", "tab"]);

export function activeFilterCount(values: Record<string, string>, defaults: Record<string, string>): number {
  let count = 0;
  for (const key of Object.keys(defaults)) {
    const logical = key === "ctab" ? "tab" : key.replace(/^[a-z]_/, "");
    if (PAGING_KEYS.has(logical)) continue;
    const value = values[key] ?? "";
    if (value !== "" && value !== (defaults[key] ?? "")) count += 1;
  }
  return count;
}

export function activeFilterLabel(count: number): string {
  return count > 0 ? `${count} süzgeç etkin · Temizle` : "";
}

export function filteredEmptyMessage(active: number, fallback: string): string {
  return active > 0 ? "Süzgece uyan kayıt yok. Temizle" : fallback;
}

export const CONTRACT_TYPE_CHIPS = [
  { id: "general", label: "Genel Yetki" },
  { id: "exclusive", label: "Tek Yetki" },
  { id: "none", label: "Sözleşmesiz" },
] as const;

/** Contract rows are contracts. «Sözleşmesiz» stays on the portfolio list only. */
export const CONTRACT_ROW_CHIPS = CONTRACT_TYPE_CHIPS.filter((item) => item.id !== "none");

export function contractTypeLabel(type: string): string {
  if (type === "exclusive") return "Tek Yetki";
  if (type === "general") return "Genel Yetki";
  return "Belirtilmemiş";
}

/** Desk consultant index forwards `per_page` and returns `pagination.total_pages`. */
export const HQ_CONSULTANT_PER_PAGE = 100;

export const HQ_CONSULTANT_PAGE_CAP = 200;

export const CONSULTANT_SEARCH_MIN = 12;

export type ConsultantChoice = { id: string; name: string };

export function hqConsultantQuery(page: number, officeId: string): string {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(HQ_CONSULTANT_PER_PAGE),
  });
  const office = officeId.trim();
  if (office !== "") params.set("office_id", office);
  return params.toString();
}

export function consultantChoice(item: Record<string, unknown>): ConsultantChoice | null {
  const id = item.id ?? item.user_id;
  if (typeof id !== "number" && typeof id !== "string") return null;
  const person = `${typeof item.first_name === "string" ? item.first_name : ""} ${typeof item.last_name === "string" ? item.last_name : ""}`.trim();
  const name = typeof item.name === "string" && item.name !== "" ? item.name : person;
  if (name === "") return null;
  return { id: String(id), name };
}

export function readHqConsultantPage(payload: unknown): { last: number; count: number; choices: ConsultantChoice[] } {
  const body = record(payload);
  const pagination = record(body?.pagination) ?? record(body?.meta);
  const lastRaw = pagination?.total_pages ?? pagination?.last_page;
  const last = typeof lastRaw === "number" && Number.isFinite(lastRaw) ? lastRaw : 1;
  const data = Array.isArray(body?.data) ? body.data : [];
  const choices: ConsultantChoice[] = [];
  for (const item of data) {
    const row = record(item);
    if (!row) continue;
    const choice = consultantChoice(row);
    if (choice) choices.push(choice);
  }
  return { last, count: data.length, choices };
}

export function consultantPageContinues(page: number, last: number, rowCount: number, perPage: number): boolean {
  if (page >= HQ_CONSULTANT_PAGE_CAP) return false;
  if (rowCount <= 0) return false;
  if (last > page) return true;
  return rowCount >= perPage;
}

export function mergeConsultantChoices(pages: readonly ConsultantChoice[][]): ConsultantChoice[] {
  const seen = new Set<string>();
  const out: ConsultantChoice[] = [];
  for (const page of pages) {
    for (const item of page) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function filterConsultantChoices(options: readonly ConsultantChoice[], query: string): ConsultantChoice[] {
  const needle = query.trim().toLocaleLowerCase("tr");
  if (needle === "") return [...options];
  return options.filter((item) => item.name.toLocaleLowerCase("tr").includes(needle));
}

export const IMPORT_STATUS_LABELS: Record<string, string> = {
  previewed: "Önizlendi",
  applied: "Uygulandı",
  rolled_back: "Geri alındı",
};

export function importStatusLabel(status: string): string {
  return IMPORT_STATUS_LABELS[status] ?? status;
}

export function settingsSourceLabel(source: string): string {
  if (source === "network") return "Ağ ayarı";
  if (source === "office") return "Ofis ayarı";
  if (source === "default") return "Varsayılan";
  return "";
}

export function formatDisplayDate(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  const dmy = /^(\d{2}\.\d{2}\.\d{4})/.exec(trimmed);
  if (dmy) return dmy[1];
  return trimmed;
}

export function portfolioStatusLabel(status: string, label = ""): string {
  if (label !== "") return label;
  return STATUS_LABELS[status] ?? status;
}

export const PREVIEW_ROW_LIMIT = 200;

export const PORTFOLIO_EXPORT_COLUMNS: XlsxColumn[] = [
  { key: "id", label: "Portföy Id" },
  { key: "title", label: "Başlık" },
  { key: "status_label", label: "Durumu" },
  { key: "category_name", label: "Alt tip" },
  { key: "transaction_type", label: "İşlem Tipi" },
  { key: "price", label: "Fiyat", type: "number" },
  { key: "currency", label: "Para Birimi" },
  { key: "city", label: "İl" },
  { key: "district", label: "İlçe" },
  { key: "neighborhood", label: "Mahalle" },
  { key: "office_name", label: "Ofis" },
  { key: "consultant_name", label: "Danışman" },
  { key: "contract_type", label: "Sözleşme Türü" },
  { key: "days_listed", label: "Yayında gün", type: "number" },
  { key: "days_since_update", label: "Güncellenmedi", type: "number" },
  { key: "updated_at", label: "Güncelleme", type: "date" },
  { key: "eids_authorized_label", label: "EİDS Yetkilendirilmesi" },
  { key: "eids_expires_label", label: "Yetkinin Biteceği Tarih" },
  { key: "eids_expiry_state", label: "EİDS Uyarı" },
];

export function portfolioExportRow(row: Record<string, unknown>): Record<string, unknown> {
  return { ...row, ...eidsExportFields(row) };
}

export const YES_NO = [
  { value: "", label: "Hepsi" },
  { value: "1", label: "Evet" },
  { value: "0", label: "Hayır" },
] as const;

export const VAR_YOK = [
  { value: "", label: "Hepsi" },
  { value: "1", label: "Var" },
  { value: "0", label: "Yok" },
] as const;
