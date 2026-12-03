import { ALL_CITIES_LABEL, DEFAULT_REPORT, REPORT_DEFS, type ReportSlug } from "../components/portal/desk/reports/defs.ts";
import { formatColumn, type ReportValueType } from "../components/portal/desk/reports/format.ts";

export { ALL_CITIES_LABEL, DEFAULT_REPORT, REPORT_DEFS, formatColumn };
export type { ReportSlug, ReportValueType };

export type ReportCity = { id: number; name: string };

/** True only for a positive integer string with no leading zero (`"6"`, not `"0"`, `"06"`, `"1.5"`, or `"Ankara"`). */
export function isReportCityId(value: string): boolean {
  return /^[1-9]\d*$/.test(value);
}

/** Drop a stored city_id that Reonix would reject. Other keys stay as they are. */
export function cleanReportFilters(filters: Record<string, string>): Record<string, string> {
  if (!Object.prototype.hasOwnProperty.call(filters, "city_id")) return filters;
  if (filters.city_id === "" || isReportCityId(filters.city_id)) return filters;
  return { ...filters, city_id: "" };
}

/** `{ data: [{ id, name }] }` from `GET /api/v1/portal/office/locations/cities`. Invalid rows are dropped. */
export function readCities(body: unknown): ReportCity[] {
  const data = asRecord(body)?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const item = asRecord(row);
    if (!item || typeof item.name !== "string" || item.name === "") return [];
    const id = cityRecordId(item.id);
    if (id === null) return [];
    return [{ id, name: item.name }];
  });
}

function cityRecordId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1) return value;
  if (typeof value === "string" && isReportCityId(value)) return Number(value);
  return null;
}

export function isReportSlug(value: string): value is ReportSlug {
  return REPORT_DEFS.some((item) => item.slug === value);
}

/** Calendar date in Europe/Istanbul as YYYY-MM-DD. */
export function istanbulToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function istanbulYearStart(now = new Date()): string {
  return `${istanbulToday(now).slice(0, 4)}-01-01`;
}

export function istanbulPeriod(now = new Date()): string {
  return istanbulToday(now).slice(0, 7);
}

/** Smart defaults: this year (Istanbul) for date reports, current YYYY-MM for hedef, all offices. */
export function defaultFilters(slug: string, now = new Date()): Record<string, string> {
  if (!isReportSlug(slug)) return {};
  const def = REPORT_DEFS.find((item) => item.slug === slug);
  if (!def) return {};
  const next: Record<string, string> = {};
  for (const field of def.filters) next[field.key] = field.defaultValue;
  if (def.range === "year") {
    if ("date_from" in next) next.date_from = istanbulYearStart(now);
    if ("date_to" in next) next.date_to = istanbulToday(now);
  }
  if (def.range === "period" && "period" in next) next.period = istanbulPeriod(now);
  return next;
}

/** Query string of non-empty filters, then non-empty extras (page, per_page). Invalid city_id values are omitted. */
export function reportQuery(filters: Record<string, string>, extras: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(cleanReportFilters(filters))) {
    if (value !== "") params.set(key, value);
  }
  for (const [key, value] of Object.entries(extras)) {
    if (value !== "") params.set(key, value);
  }
  return params.toString();
}

/** Page is at least 1 and at most lastPage. A missing or empty result set stays on page 1. */
export function clampPage(page: number, lastPage: number): number {
  const last = Number.isFinite(lastPage) && lastPage >= 1 ? Math.floor(lastPage) : 1;
  const current = Number.isFinite(page) ? Math.floor(page) : 1;
  if (current < 1) return 1;
  if (current > last) return last;
  return current;
}

export type ReportColumn = { key: string; label: string; type: ReportValueType };

export type ReportTable = {
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  totals: Record<string, unknown> | null;
  meta: { total: number; page: number; per_page: number; last_page: number };
};

export function readReport(body: unknown): ReportTable | null {
  const root = asRecord(body);
  const data = asRecord(root?.data);
  if (!data || !Array.isArray(data.columns) || !Array.isArray(data.rows)) return null;
  const columns = data.columns.flatMap((column) => {
    const record = asRecord(column);
    if (!record || typeof record.key !== "string" || typeof record.label !== "string") return [];
    return [{ key: record.key, label: record.label, type: columnType(record.type) }];
  });
  const rows = data.rows.flatMap((row) => {
    const record = asRecord(row);
    return record ? [record] : [];
  });
  if (data.totals != null && asRecord(data.totals) === null) return null;
  const totals = data.totals == null ? null : asRecord(data.totals);
  const meta = asRecord(data.meta);
  return {
    columns,
    rows,
    totals,
    meta: {
      total: whole(meta?.total, rows.length),
      page: whole(meta?.page, 1),
      per_page: whole(meta?.per_page, 50),
      last_page: whole(meta?.last_page, 1),
    },
  };
}

/** Prefer a Turkish sentence from the API. Bare error codes become a plain sentence. */
export function reportErrorMessage(status: number, payload: unknown): string {
  const record = asRecord(payload);
  const message = typeof record?.message === "string" ? record.message.trim() : "";
  if (message !== "" && !/^[A-Za-z0-9_.]+$/.test(message)) return message;
  if (status === 401 || status === 403) return "Bu işlem için yetkiniz yok.";
  if (status === 404) return "Rapor bulunamadı.";
  return "Rapor alınamadı. Tekrar deneyin.";
}

function columnType(value: unknown): ReportValueType {
  if (value === "money" || value === "number" || value === "date" || value === "percent" || value === "text") return value;
  return "text";
}

function whole(value: unknown, fallback: number): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return fallback;
  return Math.floor(numeric);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
