export type DeskDemandFilters = {
  demand_no: string;
  purpose: string;
  roi_max: string;
  contact: string;
  type: string;
  transaction: string;
  min_price: string;
  max_price: string;
  currency: string;
  min_size: string;
  max_size: string;
  max_building_age: string;
  pets: string;
  status: string;
  office_id: string;
  city_id: string;
  district_id: string;
  neighborhood_id: string;
  include_expired: string;
};

export const DESK_DEMAND_FILTER_DEFAULTS: DeskDemandFilters = {
  demand_no: "",
  purpose: "",
  roi_max: "",
  contact: "",
  type: "",
  transaction: "",
  min_price: "",
  max_price: "",
  currency: "",
  min_size: "",
  max_size: "",
  max_building_age: "",
  pets: "",
  status: "active",
  office_id: "",
  city_id: "",
  district_id: "",
  neighborhood_id: "",
  include_expired: "0",
};

const PROPERTY_LABELS: Record<string, string> = {
  konut: "Konut",
  ticari: "Ticari",
  arsa: "Arsa",
  arazi: "Arazi",
};

const TRANSACTION_LABELS: Record<string, string> = {
  sale: "Satılık",
  rent: "Kiralık",
};

export function deskDemandQuery(values: DeskDemandFilters, page = 1): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    const text = value.trim();
    if (text) params.set(key, text);
  }
  params.set("page", String(page > 0 ? page : 1));
  params.set("per_page", "20");
  return params.toString();
}

export function propertyLabel(row: { property_label?: unknown; type?: unknown; transaction?: unknown }): string {
  if (typeof row.property_label === "string" && row.property_label.trim()) return row.property_label.trim();
  const type = typeof row.type === "string" ? PROPERTY_LABELS[row.type] ?? "" : "";
  const transaction = typeof row.transaction === "string" ? TRANSACTION_LABELS[row.transaction] ?? "" : "";
  return [type, transaction].filter(Boolean).join(" - ") || "—";
}

export function remainingDaysText(days: unknown): string {
  if (days == null || days === "") return "—";
  const n = typeof days === "number" ? days : Number(days);
  if (!Number.isFinite(n)) return "—";
  const whole = Math.trunc(n);
  if (whole < 0) return "Süre doldu";
  return `${whole} Gün Kaldı`;
}

export function placeLine(city: unknown, district: unknown, neighborhood: unknown): string {
  return [city, district, neighborhood].filter((part) => typeof part === "string" && part.trim()).join(" / ") || "—";
}

export function budgetText(min: unknown, max: unknown, currency: unknown): string {
  const cur = typeof currency === "string" && currency.trim() ? currency.trim() : "";
  const left = money(min);
  const right = money(max);
  if (!left && !right) return "—";
  const range = left && right ? `${left} – ${right}` : left || right;
  return cur ? `${range} ${cur}` : range;
}

export function sizeText(min: unknown, max: unknown): string {
  const left = money(min);
  const right = money(max);
  if (!left && !right) return "—";
  if (left && right) return `${left} – ${right} m²`;
  return `${left || right} m²`;
}

export function trDate(value: unknown): string {
  if (typeof value !== "string") return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : "—";
}

export function deskDemandRows(payload: unknown): Record<string, unknown>[] {
  const root = record(payload);
  const data = record(root?.data) ?? root;
  const rows = Array.isArray(data?.rows) ? data.rows : Array.isArray(root?.rows) ? root.rows : Array.isArray(data) ? data : [];
  return rows.filter(isRecord);
}

export function deskDemandMeta(payload: unknown): { page: number; pages: number } {
  const root = record(payload);
  const data = record(root?.data) ?? root;
  const meta = record(data?.meta) ?? record(root?.meta) ?? record(data?.pagination) ?? {};
  const page = numberAt(meta, ["current_page", "page"]) ?? 1;
  const pages = numberAt(meta, ["total_pages", "last_page", "pages"]) ?? 1;
  return { page, pages: Math.max(pages, 1) };
}

function money(value: unknown): string {
  if (value == null || value === "") return "";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

function numberAt(row: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = row[key];
    const n = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function record(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}
