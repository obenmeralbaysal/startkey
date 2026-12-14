/** StartKey admin / franchise desk routes (A1–A3, 2282). */
import {
  DESK_SECTION_DEFS,
  HASH_TO_SECTION,
  OFFICE_TAB_DEFS,
  deskPathWith,
  parseDeskPartsWith,
  type DeskSection,
  type OfficeTab,
} from "./desk-registry.ts";

export type { DeskSection, OfficeTab };
export { HASH_TO_SECTION };

export const DESK_SECTIONS: readonly DeskSection[] = DESK_SECTION_DEFS.map((item) => item.section);

export const OFFICE_TABS: readonly OfficeTab[] = OFFICE_TAB_DEFS.map((item) => item.id);

export type DeskRoute = {
  section: DeskSection;
  officeId: string | null;
  officeTab: OfficeTab | null;
  /** Present only for a Başvurular named tab. Not an office tab. */
  namedTab?: string;
};

const PENDING_STATUSES = new Set(["new", "pending", "submitted", "waiting", "open"]);

export function deskPath(
  section: DeskSection,
  officeId?: string | number | null,
  officeTab?: OfficeTab | null,
): string {
  return deskPathWith(DESK_SECTION_DEFS, section, officeId, officeTab);
}

/** Named `id-or-tab` segment. The menu path stays `deskPath(section)` (the section root). */
export function deskNamedTabPath(section: DeskSection, tab: string): string {
  return deskPathWith(DESK_SECTION_DEFS, section, null, tab);
}

export function isOfficeTab(value: string | null | undefined): value is OfficeTab {
  return value != null && (OFFICE_TABS as readonly string[]).includes(value);
}

export function parseDeskParts(parts: string[] | undefined): DeskRoute | null {
  const route = parseDeskPartsWith(DESK_SECTION_DEFS, parts, OFFICE_TABS);
  if (!route) return null;
  return {
    section: route.section as DeskSection,
    officeId: route.officeId,
    officeTab: route.officeTab as OfficeTab | null,
    ...(route.namedTab ? { namedTab: route.namedTab } : {}),
  };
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
