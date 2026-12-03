/** Pure HQ finance helpers. Payment stays on the existing dues collection (EFT/havale). */

export type InvoiceFilterValues = {
  office_id: string;
  status: string;
  date_from: string;
  date_to: string;
  amount_min: string;
  amount_max: string;
  include_passive: string;
};

export const INVOICE_FILTER_DEFAULTS: InvoiceFilterValues = {
  office_id: "",
  status: "",
  date_from: "",
  date_to: "",
  amount_min: "",
  amount_max: "",
  include_passive: "",
};

export const INVOICE_QUERY_KEYS = [
  "office_id",
  "status",
  "date_from",
  "date_to",
  "amount_min",
  "amount_max",
  "include_passive",
] as const;

export const INVOICE_STATUS_OPTIONS = [
  { value: "open", label: "Açık" },
  { value: "paid", label: "Ödendi" },
  { value: "overdue", label: "Vadesi geçti" },
  { value: "cancelled", label: "İptal" },
] as const;

export const COLLECTION_LABELS: Record<string, string> = {
  beklemede: "Beklemede",
  tahsil_edildi: "Tahsil edildi",
  karsiliksiz: "Karşılıksız",
};

export const DOCUMENT_LABELS: Record<string, string> = {
  portfoyde: "Portföyde",
  bankada: "Bankada/Tahsilde",
  ciro_edildi: "Ciro edildi",
  iade_edildi: "İade edildi",
};

const COLLECTION_NEXT: Record<string, readonly string[]> = {
  beklemede: ["tahsil_edildi", "karsiliksiz"],
};

export type StatementCheckRow = {
  debit: number;
  credit: number;
  balance: number;
};

export type StatementCheck = {
  opening_balance: number;
  closing_balance: number;
  rows: StatementCheckRow[];
  totals?: { debit: number; credit: number };
};

export function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

export function rowsOf(body: unknown): Record<string, unknown>[] {
  const source = Array.isArray(body) ? body : asRecord(body).rows ?? asRecord(body).events;
  if (!Array.isArray(source)) return [];
  return source.filter((row): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row));
}

export function pageMeta(body: unknown): { page: number; perPage: number; total: number } | null {
  const meta = asRecord(asRecord(body).meta);
  const total = Number(meta.total);
  if (!Number.isFinite(total)) return null;
  const page = Number(meta.page);
  const perPage = Number(meta.per_page);
  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    perPage: Number.isFinite(perPage) && perPage > 0 ? perPage : 20,
    total,
  };
}

export function moneyNumber(value: unknown): number {
  const numeric = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100) / 100;
}

/** Prefill for Ödeme Ekle: min(invoice remaining, cari open_debt). Zero debt stays zero. */
export function paymentPrefill(remaining: unknown, openDebt: unknown): number {
  const debt = moneyNumber(openDebt);
  if (debt <= 0) return 0;
  const left = moneyNumber(remaining);
  if (left <= 0) return 0;
  return Math.min(left, debt);
}

export function formatMoney(value: number, currency = "TRY"): string {
  const amount = Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function defaultPeriod(today = new Date()): { date_from: string; date_to: string } {
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return { date_from: `${today.getFullYear()}-01-01`, date_to: `${today.getFullYear()}-${month}-${day}` };
}

export function compactIban(value: string): string {
  return value.replace(/[\s-]+/g, "").toUpperCase();
}

export function formatIban(value: string): string {
  const compact = compactIban(value);
  return compact.replace(/(.{4})/g, "$1 ").trim();
}

/** TR + 24 digits (26 chars), spaces ignored, ISO 13616 mod-97. */
export function isValidTrIban(value: string): boolean {
  const compact = compactIban(value);
  if (!/^TR\d{24}$/.test(compact)) return false;
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let expanded = "";
  for (const char of rearranged) {
    const code = char.charCodeAt(0);
    expanded += code >= 65 && code <= 90 ? String(code - 55) : char;
  }
  let remainder = 0;
  for (const digit of expanded) {
    remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export function filtersToQuery(
  filters: Record<string, string>,
  keys: readonly string[],
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = (filters[key] ?? "").trim();
    if (!keepFilter(key, value)) continue;
    params.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    const trimmed = value.trim();
    if (trimmed !== "") params.set(key, trimmed);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function canChangeCollectionStatus(from: string, to: string): boolean {
  return (COLLECTION_NEXT[from] ?? []).includes(to);
}

export function collectionLabel(code: string, fallback?: string | null): string {
  if (fallback && fallback.trim()) return fallback;
  return COLLECTION_LABELS[code] ?? code;
}

export function documentLabel(code: string, fallback?: string | null): string {
  if (fallback && fallback.trim()) return fallback;
  return DOCUMENT_LABELS[code] ?? code;
}

export function statementTotalsMatch(input: StatementCheck): boolean {
  const debit = sumCents(input.rows.map((row) => row.debit));
  const credit = sumCents(input.rows.map((row) => row.credit));
  if (input.totals && (cents(input.totals.debit) !== debit || cents(input.totals.credit) !== credit)) return false;
  let running = cents(input.opening_balance);
  for (const row of input.rows) {
    running += cents(row.debit) - cents(row.credit);
    if (running !== cents(row.balance)) return false;
  }
  return running === cents(input.closing_balance);
}

function keepFilter(key: string, value: string): boolean {
  if (value === "") return false;
  if (key === "include_passive") return value === "1";
  return true;
}

function cents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + cents(value), 0);
}
