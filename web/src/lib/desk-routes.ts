/** StartKey admin / franchise desk routes (A1–A3, 2282). */
export type DeskSection = "panel" | "basvurular" | "ofisler" | "danismanlar" | "portfoyler" | "aidat";

export const DESK_SECTIONS: readonly DeskSection[] = ["panel", "basvurular", "ofisler", "danismanlar", "portfoyler", "aidat"];

export type DeskRoute = {
  section: DeskSection;
  officeId: string | null;
};

const HASH_TO_SECTION: Record<string, DeskSection> = {
  panel: "panel",
  ofisler: "ofisler",
  ofis: "ofisler",
  basvurular: "basvurular",
  basvuru: "basvurular",
  danisman: "basvurular",
  paket: "ofisler",
};

const PENDING_STATUSES = new Set(["new", "pending", "submitted", "waiting", "open"]);

export function deskPath(section: DeskSection, officeId?: string | number | null): string {
  if ((section === "ofisler" || section === "aidat") && officeId != null && String(officeId) !== "") {
    return `/portal/desk/${section}/${encodeURIComponent(String(officeId))}`;
  }
  return `/portal/desk/${section}`;
}

export function parseDeskParts(parts: string[] | undefined): DeskRoute | null {
  const list = parts ?? [];
  const first = (list[0] ?? "panel").toLowerCase();
  if (first === "panel") return { section: "panel", officeId: null };
  if (first === "basvurular" || first === "basvuru") return { section: "basvurular", officeId: null };
  if (first === "ofisler" || first === "ofis") {
    const raw = list[1] ?? "";
    const officeId = /^\d+$/.test(raw) ? raw : null;
    if (raw && officeId === null) return null;
    return { section: "ofisler", officeId };
  }
  if (first === "aidat") {
    const raw = list[1] ?? "";
    const officeId = /^\d+$/.test(raw) ? raw : null;
    if (raw && officeId === null) return null;
    return { section: "aidat", officeId };
  }
  if (first === "danismanlar" || first === "portfoyler") {
    if ((list[1] ?? "") !== "") return null;
    return { section: first, officeId: null };
  }
  return null;
}

export function deskPathFromHash(hash: string): string {
  const key = hash.replace(/^#/, "").split(/[?#&]/)[0]?.trim().toLowerCase() ?? "";
  const section = HASH_TO_SECTION[key] ?? "panel";
  return deskPath(section);
}

export function deskPathFromNetworkParts(parts: string[] | undefined): string {
  const first = (parts?.[0] ?? "summary").toLowerCase();
  if (first === "offices") return deskPath("ofisler");
  if (first === "consultants") return deskPath("danismanlar");
  return deskPath("panel");
}

export function deskPathFromNetworkPath(pathname: string): string | null {
  const cleaned = pathname.replace(/\/+$/, "") || "/";
  const marker = "/portal/network";
  const at = cleaned.indexOf(marker);
  if (at < 0) return null;
  const rest = cleaned.slice(at + marker.length).replace(/^\//, "");
  const parts = rest ? rest.split("/").filter(Boolean) : [];
  return deskPathFromNetworkParts(parts);
}

export type PendingCounters = {
  hq: number;
  officeApplications: number;
  consultantApplications: number;
};

export function countPendingStatus(rows: unknown): number {
  if (!Array.isArray(rows)) return 0;
  return rows.filter((row) => {
    if (!row || typeof row !== "object") return false;
    const status = String((row as { status?: unknown }).status ?? "").toLowerCase();
    return PENDING_STATUSES.has(status);
  }).length;
}

export function pendingCounterTotal(counters: PendingCounters): number {
  return Math.max(0, counters.hq) + Math.max(0, counters.officeApplications) + Math.max(0, counters.consultantApplications);
}
