/** Bell state. Opening, closing, and refresh never mark a row read. */

export const BELL_POLL_MS = 60_000;

export type BellAction = "open" | "close" | "refresh" | "activate";

export type BellItem = {
  id: string;
  title: string;
  meta: string;
  href: string;
  unread: boolean;
};

export function bellReadPath(action: BellAction, id: string): string | null {
  if (action !== "activate") return null;
  const clean = id.trim();
  if (!/^\d+$/.test(clean)) return null;
  return `notifications/${clean}/read`;
}

export function unreadCount(payload: unknown): number | null {
  const root = record(payload);
  if (!root) return null;
  const direct = finiteCount(root.unread_count);
  if (direct !== null) return direct;
  const nested = record(root.data);
  const fromData = nested ? finiteCount(nested.unread_count) : null;
  if (fromData !== null) return fromData;
  return finiteCount(root.count);
}

export function badgeLabel(count: number | null): string | null {
  if (count === null || !Number.isFinite(count) || count <= 0) return null;
  const whole = Math.floor(count);
  return whole > 9 ? "9+" : String(whole);
}

export function bellItems(payload: unknown): BellItem[] {
  return notificationRows(payload).flatMap((row, index) => {
    const title = text(row, ["title", "subject", "message", "name"]);
    if (!title) return [];
    const id = text(row, ["id"]) || String(index);
    return [{
      id,
      title,
      meta: text(row, ["created_at", "body"]),
      href: safeHref(text(row, ["link", "url"])),
      unread: row.read_at == null || row.read_at === "",
    }];
  });
}

function notificationRows(payload: unknown): Record<string, unknown>[] {
  const root = record(payload);
  if (!root) return [];
  if (Array.isArray(root.notifications)) return root.notifications.filter(isRecord);
  if (Array.isArray(root.data)) return root.data.filter(isRecord);
  const nested = record(root.data);
  if (nested && Array.isArray(nested.notifications)) return nested.notifications.filter(isRecord);
  return [];
}

function finiteCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.floor(value));
}

function safeHref(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "";
  return value;
}

function text(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function record(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
