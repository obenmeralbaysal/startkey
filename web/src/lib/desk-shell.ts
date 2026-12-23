import { contentHref } from "./desk-content.ts";
import { DESK_SECTION_DEFS } from "./desk-registry.ts";
import { deskPath, type DeskSection } from "./desk-routes.ts";
import { networkRole, openNetworkHome } from "./portal-network.ts";
import { isAdminUser, withLang } from "./portal-ux.ts";

export type DeskShellIcon = "chart" | "inbox" | "grid" | "people" | "tag" | "globe" | "home" | "wallet" | "receipt";

export type DeskShellLink = {
  href: string;
  label: string;
  icon: DeskShellIcon;
  current: boolean;
  badge?: number;
};

export const MENU: Array<{ section: DeskSection; label: string; icon: DeskShellIcon; adminOnly: boolean }> = DESK_SECTION_DEFS.map((item) => ({
  section: item.section,
  label: item.label,
  icon: item.icon,
  adminOnly: item.adminOnly,
}));

const pendingListeners = new Set<() => void>();

/** Menu badge for HQ Portföyler. Zero and a failed read stay hidden. */
export async function loadPortfolioPendingCount(): Promise<number> {
  try {
    const response = await fetch("/api/v1/portal/desk/portfolios/counts", {
      credentials: "include",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return 0;
    return pendingCountOf(await response.json().catch(() => null));
  } catch {
    return 0;
  }
}

export function subscribePortfolioPending(listener: () => void): () => void {
  pendingListeners.add(listener);
  return () => {
    pendingListeners.delete(listener);
  };
}

export function refreshPortfolioPending(): void {
  pendingListeners.forEach((listener) => listener());
}

export function pendingCountOf(body: unknown): number {
  const record = asRecord(body);
  const counts = asRecord(record.counts);
  const data = asRecord(record.data);
  const nested = asRecord(data.counts);
  const source = hasPending(counts) ? counts : hasPending(nested) ? nested : data;
  const parsed = typeof source.pending === "number" ? source.pending : Number(source.pending);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.floor(parsed);
}

export type HqDeskAccount = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  is_admin: boolean;
  role: string;
  canSeeHq: boolean;
  /** Session user passed to content read/write checks. */
  source: unknown;
};

/**
 * DeskApp admission: HQ admin or a franchise reader who is not pinned to an office.
 * Names and email prefer the session user. Returns null when the desk would redirect.
 */
export function hqDeskAccount(payload: unknown, sessionUser: unknown): HqDeskAccount | null {
  if (!isAdminUser(payload) && !openNetworkHome(payload) && !isAdminUser(sessionUser) && !openNetworkHome(sessionUser)) {
    return null;
  }
  const record = deskUserRecord(isAdminUser(payload) || openNetworkHome(payload) ? payload : sessionUser);
  const session = deskUserRecord(sessionUser);
  const isAdmin = isAdminUser(payload) || isAdminUser(sessionUser);
  const role = networkRole(payload) ?? networkRole(sessionUser) ?? (isAdminUser(payload) ? "franchise_admin" : "franchise_staff");
  return {
    id: Number(session.id ?? record.id ?? 0),
    first_name: String(session.first_name ?? record.first_name ?? ""),
    last_name: String(session.last_name ?? record.last_name ?? ""),
    email: String(session.email ?? record.email ?? ""),
    is_admin: isAdmin,
    role,
    canSeeHq: isAdmin || role === "franchise_admin",
    source: sessionUser ?? payload,
  };
}

/** Post-login gate. A missing landing href still leaves /portal for the HQ panel. */
export function portalDeskHref(landing: string | null | undefined, lang?: string | null): string {
  if (landing) return landing;
  return withLang(deskPath("panel"), lang);
}

/** Same HQ desk chrome as DeskApp: Panel through Ofis, with İçerik before Ofis. */
/**
 * HQ «Marka Talepleri» is read-only (list, detail panel, matches, export).
 * franchise_staff reads it without gaining any other HQ admin screen or write permission.
 */
export function canReadDeskDemands(user: { canSeeHq: boolean; role: string }): boolean {
  return user.canSeeHq || user.role === "franchise_staff";
}

const STAFF_READABLE_ADMIN_SECTIONS: ReadonlySet<string> = new Set(["talepler"]);
/** #3171: franchise_staff gets 403 on applications; the menu item is hidden. */
const STAFF_HIDDEN_SECTIONS: ReadonlySet<string> = new Set(["basvurular"]);

export function hqDeskLinks(options: {
  lang: string;
  canSeeHq: boolean;
  /** Desk role; franchise_staff additionally sees the read-only «Marka Talepleri» item. */
  role?: string;
  contentLabel: string;
  current: DeskSection | "icerik";
  portfolioPending?: number | null;
}): DeskShellLink[] {
  const pending = options.portfolioPending ?? 0;
  const staff = !options.canSeeHq && options.role === "franchise_staff";
  return [
    ...MENU.filter((item) =>
      options.canSeeHq
      || (staff
        ? STAFF_HIDDEN_SECTIONS.has(item.section) === false && (!item.adminOnly || STAFF_READABLE_ADMIN_SECTIONS.has(item.section))
        : !item.adminOnly),
    ).map((item) => ({
      href: withLang(deskPath(item.section), options.lang),
      label: item.label,
      icon: item.icon,
      current: options.current === item.section,
      ...(item.section === "portfoyler" && pending > 0 ? { badge: pending } : {}),
    })),
    ...(staff ? [] : [{
      href: contentHref("pages", options.lang),
      label: options.contentLabel,
      icon: "globe" as const,
      current: options.current === "icerik",
    }]),
    {
      href: withLang("/portal/office", options.lang),
      label: "Ofis",
      icon: "home",
      current: false,
    },
  ];
}

function deskUserRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  const data = value && typeof value === "object" && "data" in value ? (value as { data?: unknown }).data : null;
  if (data && typeof data === "object" && "user" in (data as object)) {
    const user = (data as { user?: unknown }).user;
    if (user && typeof user === "object") return user as Record<string, unknown>;
  }
  return {};
}

function hasPending(record: Record<string, unknown>): boolean {
  return "pending" in record;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}
