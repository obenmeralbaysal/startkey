/** 12 Aylık Danışman Gerçekleşen: sorgu ve biçimleyiciler. */
export type Num = number | null;
export const PERFORMANCE_DEFAULTS = { period: "this_year", year: "", agent_ids: "", consultant_status: "all", deal_type: "", sort: "name", dir: "asc", block: "portfolio", all_states: "" };

export function performanceQuery(f: Record<string, string>): string {
  const p = new URLSearchParams();
  if (f.year) { p.set("year", f.year); p.set("period", "year"); } else p.set("period", f.period || "this_year");
  if (f.agent_ids) p.set("agent_ids", f.agent_ids);
  if (f.consultant_status && f.consultant_status !== "all") p.set("consultant_status", f.consultant_status);
  if (f.deal_type) p.set("deal_type", f.deal_type);
  p.set("sort", f.sort || "name");
  p.set("dir", f.dir || "asc");
  return p.toString();
}

export function money(v: Num | undefined): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}
export function pct(v: Num | undefined): string {
  if (v === null || v === undefined) return "—";
  return "%" + Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}
export function num(v: Num | undefined, digits = 0): string {
  if (v === null || v === undefined) return "—";
  return Number(v).toLocaleString("tr-TR", { maximumFractionDigits: digits });
}
