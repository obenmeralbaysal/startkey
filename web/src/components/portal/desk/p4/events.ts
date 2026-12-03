import { APPLICATION_STATUSES, FOLLOW_UPS, labelOf } from "./catalog.ts";

export type AssigneeRef = { id: string; name: string };

const TR_DATE = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

const TR_DAY = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeZone: "Europe/Istanbul",
});

export function formatTrDateTime(value: string): string {
  const date = parseEventDate(value);
  if (!date) return value;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? TR_DAY.format(date) : TR_DATE.format(date);
}

export function eventSentence(event: Record<string, unknown>, assignees: readonly AssigneeRef[] = []): string {
  const type = str(event.type);
  if (type === "follow_up") return `Takip durumu: ${labelOf(FOLLOW_UPS, str(event.from))} → ${labelOf(FOLLOW_UPS, str(event.to))}`;
  if (type === "status") return `Başvuru durumu: ${labelOf(APPLICATION_STATUSES, str(event.from))} → ${labelOf(APPLICATION_STATUSES, str(event.to))}`;
  if (type === "step") return stepSentence(event);
  if (type === "assign") return `Atandı: ${party(event.from_name, event.from, assignees)} → ${party(event.to_name, event.to, assignees)}`;
  if (type === "note") return `Not: ${str(event.note) || "—"}`;
  if (type === "interview") return withNote(`Görüşme: ${str(event.to) ? formatTrDateTime(str(event.to)) : "—"}`, str(event.note));
  if (type === "reminder") {
    const when = str(event.to);
    return when ? withNote(`Hatırlatma kuruldu: ${formatTrDateTime(when)}`, str(event.note)) : "Hatırlatma kaldırıldı";
  }
  const note = str(event.note);
  return note ? `Olay: ${type || "bilinmeyen"}. ${note}` : `Olay: ${type || "bilinmeyen"}`;
}

function withNote(sentence: string, note: string): string {
  return note ? `${sentence} — ${note}` : sentence;
}

function stepSentence(event: Record<string, unknown>): string {
  const name = str(event.step_name) || "—";
  const next = str(event.to).toLocaleLowerCase("tr-TR");
  if (next === "pending" || next === "beklemede") return `Adım beklemeye alındı: ${name}`;
  if (next === "completed" || next === "tamamlandi" || next === "tamamlandı") return `Adım tamamlandı: ${name}`;
  return `Adım: ${name}`;
}

function party(name: unknown, id: unknown, assignees: readonly AssigneeRef[]): string {
  const label = str(name);
  if (label) return label;
  const key = str(id);
  if (!key) return "Atanmamış";
  const found = assignees.find((person) => person.id === key);
  if (found && str(found.name)) return str(found.name);
  return `#${key}`;
}

function str(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function parseEventDate(value: string): Date | null {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+03:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
