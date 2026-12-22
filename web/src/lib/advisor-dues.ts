/** Ofis Raporları 5. adım — Danışman Aidatı (ofis içi). Saf yardımcılar. */

export const DUES_DEFAULTS: Record<string, string> = {
  period: "",
  layout: "period",
  year: "",
  status: "",
  branch_id: "",
  include_left: "",
  q: "",
  sort: "name",
  dir: "asc",
};

export const DUES_STATUS_LABEL: Record<string, string> = {
  paid: "Ödendi",
  partial: "Kısmi",
  pending: "Bekliyor",
  overdue: "Gecikmiş",
  exempt: "Muaf",
  not_charged: "Borçlandırılmadı",
  cancelled: "İptal",
};

export const DUES_METHOD_LABEL: Record<string, string> = { bank: "Banka", cash: "Nakit", card: "Kart", other: "Diğer" };

const MONTHS_TR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export type DuesRow = {
  user_id: number;
  name: string;
  role: string | null;
  role_label: string | null;
  member_state: string;
  has_left: boolean;
  branch_id: number | null;
  branch_name: string | null;
  due_id: number | null;
  amount: number | null;
  is_exempt: boolean;
  is_reduced: boolean;
  standard_amount: number | null;
  paid: number;
  remaining: number;
  status: string;
  status_label: string;
  due_date: string | null;
  last_payment_on: string | null;
  past_debt: number;
  open_total: number;
  note: string | null;
  suggested_amount: number | null;
  suggested_exempt: boolean;
};

export type DuesKpi = {
  accrued: number;
  accrued_advisors: number;
  collected: number;
  collection_rate: number;
  remaining: number;
  remaining_advisors: number;
  open_total_all_periods: number;
  exempt_advisors: number;
  overdue_advisors: number;
};

export type DuesSettings = { default_monthly_amount: number | null; due_day: number | null; effective_due_day_label: string };

export type DuesMeta = {
  filters: Record<string, string | number | boolean | null>;
  period_label: string;
  kpi: DuesKpi;
  totals: { amount: number; paid: number; remaining: number };
  count: number;
  settings: DuesSettings;
  period_charged: boolean;
  needs_default_amount: boolean;
  options: {
    statuses: { value: string; label: string }[];
    methods: { value: string; label: string }[];
    branches: { id: number; name: string }[];
    has_branches: boolean;
  };
  permissions: { can_write: boolean };
};

export type DuesOpen = { due_id: number; period: string; remaining: number; period_label: string };

export type DuesPeriod = {
  id: number;
  period: string;
  period_label: string;
  amount: number;
  standard_amount: number | null;
  is_reduced: boolean;
  is_exempt: boolean;
  exempt_reason: string | null;
  paid: number;
  remaining: number;
  status: string;
  status_label: string;
  due_date: string;
  last_payment_on: string | null;
  source: string;
  note: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
};

export type DuesPayment = {
  id: number;
  amount: number;
  paid_on: string;
  payment_method: string | null;
  payment_method_label: string | null;
  receipt_no: string | null;
  note: string | null;
  allocation_mode: string;
  allocations: { period: string; period_label: string; amount: number }[];
  cancelled: boolean;
  cancel_reason: string | null;
  created_by_name: string | null;
};

export type DuesDetail = {
  user_id: number;
  name: string;
  role: string | null;
  role_label: string | null;
  member_state: string;
  has_left: boolean;
  open_total: number;
  override: { custom_amount: number | null; is_exempt: boolean; exempt_from: string | null; exempt_to: string | null; reason: string | null };
  periods: DuesPeriod[];
  payments: DuesPayment[];
  history: { id: number; action: string; action_label: string; performed_by_name: string | null; created_at: string }[];
  open: DuesOpen[];
};

export type DuesOverride = {
  user_id: number;
  name: string;
  role: string | null;
  role_label: string | null;
  member_state: string;
  custom_amount: number | null;
  is_exempt: boolean;
  exempt_from: string | null;
  exempt_to: string | null;
  reason: string | null;
};

export type ChargePreview = {
  period: string;
  period_label: string;
  due_date: string;
  active_advisors: number;
  to_charge: number;
  exempt: number;
  already_charged: number;
  missing_amount: number;
  total: number;
  items: { user_id: number; name: string; amount: number | null; exempt: boolean; special: boolean; already: boolean; missing_amount: boolean }[];
};

export type YearGrid = {
  rows: { user_id: number; name: string; branch_name: string | null; has_left: boolean; cells: { period: string; status: string; amount: number | null; paid: number | null; due_id: number | null; is_exempt?: boolean }[]; year_amount: number; year_paid: number; year_remaining: number }[];
  year: number;
  month_totals: { amount: number; paid: number }[];
};

export function currentPeriodIstanbul(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return y + "-" + m;
}

export function todayIstanbulDues(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function shiftPeriod(period: string, delta: number): string {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

export function periodLabelTr(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return (MONTHS_TR[m - 1] ?? String(m)) + " " + y;
}

export function duesQuery(f: Record<string, string>): string {
  const p = new URLSearchParams();
  const period = f.period || currentPeriodIstanbul();
  p.set("period", period);
  if (f.layout === "year") p.set("year", f.year || period.slice(0, 4));
  if (f.status) p.set("status", f.status);
  if (f.branch_id) p.set("branch_id", f.branch_id);
  if (f.include_left === "1") p.set("include_left", "1");
  if (f.q) p.set("q", f.q);
  if (f.sort && f.sort !== "name") p.set("sort", f.sort);
  if (f.dir && f.dir !== "asc") p.set("dir", f.dir);
  return p.toString();
}

export function fmtDuesMoney(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + " ₺";
}

export function fmtDuesDate(v: string | null | undefined): string {
  if (!v) return "—";
  const [y, m, d] = v.slice(0, 10).split("-");
  return d && m && y ? d + "." + m + "." + y : v;
}

export function parseDuesAmount(v: string): number | null {
  const s = v.trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (s === "" || !/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

export function activeDuesFilterCount(f: Record<string, string>): number {
  let n = 0;
  if (f.status) n++;
  if (f.branch_id) n++;
  if (f.include_left === "1") n++;
  if (f.q) n++;
  return n;
}

/** Mobil sabit «Dönem Borçlandır» düğmesinin alt gezinme çubuğunun üstünde kalması için alt boşluk (px). */
export const DUES_FAB_BOTTOM_PX = 80;
