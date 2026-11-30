import { contentHref } from "./desk-content.ts";
import { deskPath, type DeskSection } from "./desk-routes.ts";
import { withLang } from "./portal-ux.ts";

export type DeskShellIcon = "chart" | "inbox" | "grid" | "people" | "tag" | "globe" | "home";

export type DeskShellLink = {
  href: string;
  label: string;
  icon: DeskShellIcon;
  current: boolean;
  badge?: number;
};

const MENU: Array<{ section: DeskSection; label: string; icon: DeskShellIcon; adminOnly: boolean }> = [
  { section: "panel", label: "Panel", icon: "chart", adminOnly: false },
  { section: "basvurular", label: "Başvurular", icon: "inbox", adminOnly: false },
  { section: "ofisler", label: "Ofisler", icon: "grid", adminOnly: false },
  { section: "danismanlar", label: "Danışmanlar", icon: "people", adminOnly: true },
  { section: "portfoyler", label: "Portföyler", icon: "tag", adminOnly: true },
];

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

/** Same HQ desk chrome as DeskApp: Panel through Ofis, with İçerik before Ofis. */
export function hqDeskLinks(options: {
  lang: string;
  canSeeHq: boolean;
  contentLabel: string;
  current: DeskSection | "icerik";
  portfolioPending?: number | null;
}): DeskShellLink[] {
  const pending = options.portfolioPending ?? 0;
  return [
    ...MENU.filter((item) => options.canSeeHq || !item.adminOnly).map((item) => ({
      href: withLang(deskPath(item.section), options.lang),
      label: item.label,
      icon: item.icon,
      current: options.current === item.section,
      ...(item.section === "portfoyler" && pending > 0 ? { badge: pending } : {}),
    })),
    {
      href: contentHref("pages", options.lang),
      label: options.contentLabel,
      icon: "globe",
      current: options.current === "icerik",
    },
    {
      href: withLang("/portal/office", options.lang),
      label: "Ofis",
      icon: "home",
      current: false,
    },
  ];
}

function hasPending(record: Record<string, unknown>): boolean {
  return "pending" in record;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}
