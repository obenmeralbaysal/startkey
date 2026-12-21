export const EXPENSE_DEFAULTS: Record<string, string> = {
  period: "this_month", from: "", to: "", category_ids: "", payment_status: "", payment_method: "",
  branch_id: "", attachment: "", q: "", sort: "date", dir: "desc",
};

export const PERIOD_LABEL: Record<string, string> = { this_month: "Bu ay", last_month: "Geçen ay", this_year: "Bu yıl", custom: "Özel" };
export const METHOD_LABEL: Record<string, string> = { bank: "Banka", cash: "Nakit", card: "Kart", other: "Diğer" };
export const STATUS_LABEL: Record<string, string> = { paid: "Ödendi", pending: "Bekliyor" };
export const VAT_RATES = [20, 10, 1, 0];

export type ExpenseRow = {
  id: number; spent_on: string; category_id: number; category_name: string; category_active: boolean;
  description: string; vendor: string | null; document_no: string | null; branch_id: number | null; branch_name: string | null;
  payment_method: string | null; payment_status: string; amount: number; vat_rate: number | null; vat_amount: number | null;
  note: string | null; has_attachment: boolean; attachment_name: string | null; attachment_mime: string | null; attachment_size: number | null;
  created_by_name: string | null; created_at: string | null; edited: boolean;
  last_edit: { by: string | null; at: string } | null; version: string | null;
};

export type ExpenseCategory = { id: number; name: string; is_system: boolean; is_active: boolean; expense_count: number };

export type ExpenseHistory = { action: string; by: string | null; at: string; changes: Record<string, { old: unknown; new: unknown }> };

export type ExpenseDetail = ExpenseRow & { history: ExpenseHistory[] };

export type ExpenseMeta = {
  period: { mode: string; from: string; to: string; months: { key: string; label: string }[] };
  kpis: {
    total: number; count: number; vat_total: number; paid: number; paid_count: number; pending: number; pending_count: number;
    top_category: { id: number; name: string; total: number; share: number } | null; monthly_average: number; month_count: number;
  };
  totals: { count: number; amount: number; vat_amount: number; paid: number; pending: number };
  filters: Record<string, unknown>;
  options: { categories: ExpenseCategory[]; branches: { id: number; name: string }[]; default_vat_rate: number };
  has_branches: boolean;
  has_any: boolean;
  pagination: { page: number; per_page: number; total: number; last_page: number; from: number; to: number };
  permissions: { can_view: boolean; can_write: boolean };
};

const MULTI = ["category_ids"];

export function expenseQuery(f: Record<string, string>, page = 1): string {
  const p = new URLSearchParams();
  const period = f.period || "this_month";
  p.set("period", period);
  if (period === "custom") {
    if (f.from) p.set("from", f.from);
    if (f.to) p.set("to", f.to);
  }
  MULTI.forEach((k) => { if (f[k]) f[k].split(",").filter(Boolean).forEach((v) => p.append(k + "[]", v)); });
  ["payment_status", "payment_method", "branch_id", "attachment", "q"].forEach((k) => { if (f[k]) p.set(k, f[k]); });
  p.set("sort", f.sort || "date");
  p.set("dir", f.dir || "desc");
  if (page > 1) p.set("page", String(page));
  return p.toString();
}

export function expenseExportQuery(f: Record<string, string>): string {
  const p = new URLSearchParams(expenseQuery(f, 1));
  p.delete("page");
  return p.toString();
}

export function fmtDate(v: string | null | undefined): string {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? m[3] + "." + m[2] + "." + m[1] : v;
}

export function fmtDateTime(v: string | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtMoney(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}

export function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return "%" + Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

/** Türkçe virgüllü tutarı sayıya çevirir; geçersizse null. */
export function parseAmount(v: string): number | null {
  const s = v.trim().replace(/\s/g, "").replace(/\./g, (m, i, all) => (all.includes(",") ? "" : m)).replace(",", ".");
  if (s === "" || !/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100) / 100;
}

/** KDV dahil tutardan KDV: tutar × oran / (100 + oran). */
export function vatFromInclusive(amount: number, rate: number): number {
  if (!(amount > 0) || !(rate > 0)) return 0;
  return Math.round((amount * rate / (100 + rate)) * 100) / 100;
}

export function todayIstanbul(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

/** Dönem dışı etkin filtre sayısı (mobil «Filtrele (n)»). */
export function activeFilterCount(f: Record<string, string>): number {
  return ["category_ids", "payment_status", "payment_method", "branch_id", "attachment", "q"].filter((k) => !!f[k]).length;
}

export function categoryLabel(c: Pick<ExpenseCategory, "name" | "is_active">): string {
  return c.is_active ? c.name : c.name + " (pasif)";
}

export function deleteConfirmText(r: Pick<ExpenseRow, "spent_on" | "category_name" | "amount">): string {
  return "Bu gider kaydı silinecek: " + fmtDate(r.spent_on) + " · " + r.category_name + " · " + fmtMoney(r.amount) + ".";
}

export const ACTION_LABEL: Record<string, string> = {
  created: "Oluşturuldu", updated: "Düzenlendi", deleted: "Silindi", attachment_changed: "Belge eki değişti",
};
