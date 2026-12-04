export type ChatPane = "split" | "list" | "thread";

export type ChatRequest = "list" | "thread" | null;

export function nextChatPane(width: number, selected: boolean, requested: ChatRequest): ChatPane {
  if (Number.isFinite(width) && width > 768) return "split";
  if (!selected || requested === "list") return "list";
  return "thread";
}

export function contactPath(query: string): string {
  const text = query.trim();
  if (!text) return "messaging/contacts";
  return `messaging/contacts?q=${encodeURIComponent(text)}`;
}

export function messageBody(text: string): { body: string } | null {
  const body = text.trim();
  if (!body) return null;
  return { body };
}

export function conversationTitle(row: {
  subject?: unknown;
  is_group?: unknown;
  participants?: unknown;
}, selfId: number): string {
  const subject = typeof row.subject === "string" ? row.subject.trim() : "";
  if (subject) return subject;
  const names = participantNames(row.participants, selfId);
  if (names.length > 0) return names.join(", ");
  return "Sohbet";
}

export function lastPreview(row: { last_message?: unknown }): string {
  const last = record(row.last_message);
  if (!last) return "";
  return typeof last.preview === "string" ? last.preview : "";
}

export function conversationUnread(row: { unread_count?: unknown }): number {
  const value = typeof row.unread_count === "number" ? row.unread_count : Number(row.unread_count);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

export function filterConversations<T extends { title: string; preview: string }>(rows: T[], query: string): T[] {
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  if (!needle) return rows;
  return rows.filter((row) => `${row.title} ${row.preview}`.toLocaleLowerCase("tr-TR").includes(needle));
}

function participantNames(value: unknown, selfId: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const person = record(item);
    if (!person) return [];
    const id = Number(person.id);
    if (Number.isFinite(id) && id === selfId) return [];
    const name = `${text(person.first_name)} ${text(person.last_name)}`.trim();
    return name ? [name] : [];
  });
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function record(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
