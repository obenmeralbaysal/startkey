/** Kapanış ve Hakediş sorgusu: ekran ve Excel aynı filtre ve sıralamayı kullanır. */
export function signed(v: number): string {
  return (v > 0 ? "+" : v < 0 ? "−" : "") + settlementMoney(Math.abs(v));
}
export function dateTr(v: string | null): string {
  if (!v) return "—";
  const d = new Date(v.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("tr-TR");
}
export const STATUS: Record<string, string> = { pending: "Bekliyor", approved: "Onaylı", paid: "Ödendi", revision_requested: "Düzeltme istendi", rejected: "Reddedildi", cancelled: "İptal", none: "Hakediş yok" };
export const INVOICE: Record<string, string> = { issued: "Kesildi", not_issued: "Kesilmedi", partial: "Kısmi" };
export const COOP: Record<string, string> = { none: "Yok", internal: "İç", external: "Harici" };

export function settlementQuery(f: Record<string, string>, paging: boolean): string {
  const p = new URLSearchParams();
  if (f.period === "all") p.set("period", "all");
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  for (const k of ["agent_id", "deal_type", "coop_mode", "invoice", "adjustment", "result", "source", "sort", "dir"]) {
    if (f[k]) p.set(k, f[k]);
  }
  if (paging) {
    p.set("page", f.page || "1");
    p.set("per_page", "50");
  }
  return p.toString();
}


export function settlementMoney(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}
