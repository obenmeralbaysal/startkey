/** Ofis Raporları 3. adım — Danışman Listesi: filtre, sorgu ve gösterim yardımcıları. */

export const ADVISOR_DEFAULTS: Record<string, string> = {
  status: "active", roles: "", title_ids: "", branch_id: "", document_status: "",
  joined_from: "", joined_to: "", q: "", sort: "name", dir: "asc",
};

export type AdvisorStatus = "active" | "suspended" | "left";
export type DocumentStatus = "complete" | "missing" | "expiring" | "expired";

export type AdvisorRow = {
  user_id: number; name: string; first_name: string | null; last_name: string | null; avatar_url: string | null;
  role_id: number | null; role: string | null; role_label: string | null;
  title_id: number | null; title_name: string | null; branch_id: number | null; branch_name: string | null;
  status: AdvisorStatus; email: string | null; phone: string | null; ttbs_no: string | null;
  myk_document: { exists: boolean; valid_until: string | null; uploaded_at: string | null } | null;
  document_status: DocumentStatus; joined_at: string | null; suspended_at: string | null; suspended_reason: string | null; left_at: string | null;
  rates: { sale: number | null; demand: number | null }; portfolio_count: number; demand_count: number;
};

export type AdvisorMeta = {
  kpis: { total: number; active: number; suspended: number; left: number; missing_document: number; expiring_or_expired: number };
  options: { roles: { id: number; name: string; label: string }[]; titles: { id: number; name: string }[]; branches: { id: number; name: string }[] };
  has_branches: boolean; has_members: boolean;
  pagination: { page: number; per_page: number; total: number; last_page: number; from: number; to: number };
  permissions: { can_view: boolean };
};

export const STATUS_BADGE: Record<AdvisorStatus, string> = { active: "", suspended: "askıda", left: "ayrıldı" };
export const STATUS_LABEL: Record<string, string> = { active: "Aktif", suspended: "Askıda", left: "Ayrılan", all: "Tümü" };

export function advisorQuery(f: Record<string, string>, page = 1, perPage?: number): string {
  const p = new URLSearchParams();
  p.set("status", f.status || "active");
  for (const k of ["roles", "title_ids"]) {
    if (f[k]) f[k].split(",").filter(Boolean).forEach((v) => p.append(k + "[]", v));
  }
  for (const k of ["branch_id", "document_status", "joined_from", "joined_to", "q"]) {
    if (f[k]) p.set(k, f[k]);
  }
  p.set("sort", f.sort || "name");
  p.set("dir", f.dir || "asc");
  p.set("page", String(page));
  if (perPage) p.set("per_page", String(perPage));
  return p.toString();
}

export function advisorExportQuery(f: Record<string, string>): string {
  const p = new URLSearchParams(advisorQuery(f, 1));
  p.delete("page");
  return p.toString();
}

export function fmtDate(v: string | null | undefined): string {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? m[3] + "." + m[2] + "." + m[1] : v;
}

export function documentBadge(r: Pick<AdvisorRow, "document_status" | "myk_document">): { text: string; tone: "ok" | "warn" | "bad" | "muted" } {
  const doc = r.myk_document;
  if (!doc) return { text: "Belge yok", tone: "muted" };
  const date = doc.valid_until ? fmtDate(doc.valid_until) : null;
  if (r.document_status === "expired") return { text: "Süresi dolmuş" + (date ? " · " + date : ""), tone: "bad" };
  if (r.document_status === "expiring") return { text: "Süresi yaklaşan" + (date ? " · " + date : ""), tone: "warn" };
  return { text: date ? "Var · " + date : "Var · geçerlilik girilmemiş", tone: "ok" };
}

export function rateText(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return "%" + Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

/** Etkin filtre sayısı (durum hariç), mobil «Filtrele (n)» için. */
export function activeFilterCount(f: Record<string, string>): number {
  return ["roles", "title_ids", "branch_id", "document_status", "joined_from", "joined_to", "q"].filter((k) => !!f[k]).length;
}

export function performanceLink(userId: number, base = ""): string {
  return base + "?view=performance&agent_ids=" + userId;
}

export function closingsLink(userId: number, base = "/reports/closings"): string {
  return base + "?agent_id=" + userId + "&period=all";
}
