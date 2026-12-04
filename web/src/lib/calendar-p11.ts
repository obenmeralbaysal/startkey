/** Pure calendar, task, meeting, and activity helpers for office P11. */

import { exportFileName } from "./xlsx.ts";

export const CALENDAR_VIEWS = ["month", "week", "day"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const EVENT_TYPES = ["task", "meeting", "appointment", "lease_renewal", "birthday", "training"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EDITABLE_TYPES = ["task", "meeting", "appointment"] as const;

export const DEFAULT_EVENT_TYPES = "task,meeting,appointment,lease_renewal";

export const CELL_CAP = 3;

export const DAY_START_HOUR = 8;
export const DAY_END_HOUR = 20;

export const TASK_RANGES = ["overdue", "today", "upcoming", "between"] as const;
export type TaskRange = (typeof TASK_RANGES)[number];

export type CalendarFilters = {
  types: string;
  visibility: string;
  include_team: string;
  user_ids: string;
};

export const CALENDAR_FILTER_DEFAULTS: CalendarFilters = {
  types: DEFAULT_EVENT_TYPES,
  visibility: "",
  include_team: "0",
  user_ids: "",
};

export type CalendarEvent = {
  id: string;
  type: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  visibility: string;
  ownerName: string;
  editable: boolean;
  status: string;
  contactId: string;
  portfolioId: string;
  sourceId: string;
};

export type MovedSpan = { starts_at: string; ends_at?: string };

export type ImportIssue = { row: number; field: string; message: string };

export type ImportPreview = { imported: number; skipped: number; dryRun: boolean; errors: ImportIssue[] };

export type NamedOption = { id: string; label: string };

const WEEKDAY_INDEX_MONDAY = 1;

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = startOfDay(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Week columns start on Monday. */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  const weekday = day.getDay();
  const delta = weekday === 0 ? -6 : WEEKDAY_INDEX_MONDAY - weekday;
  return addDays(day, delta);
}

export function monthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function weekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function viewDays(view: CalendarView, anchor: Date): Date[] {
  if (view === "month") return monthGrid(anchor);
  if (view === "week") return weekDays(anchor);
  return [startOfDay(anchor)];
}

export function viewBounds(view: CalendarView, anchor: Date): { from: string; to: string; days: Date[] } {
  const days = viewDays(view, anchor);
  return { from: dateKey(days[0]), to: dateKey(days[days.length - 1]), days };
}

export function shiftAnchor(view: CalendarView, anchor: Date, direction: -1 | 1): Date {
  if (view === "month") return new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
  if (view === "week") return addDays(anchor, direction * 7);
  return addDays(anchor, direction);
}

export function sameMonth(day: Date, anchor: Date): boolean {
  return day.getFullYear() === anchor.getFullYear() && day.getMonth() === anchor.getMonth();
}

/** Desktop week, 390px day. */
export function defaultCalendarView(narrow: boolean): "week" | "day" {
  return narrow ? "day" : "week";
}

export function isCalendarView(value: string | null | undefined): value is CalendarView {
  return value === "month" || value === "week" || value === "day";
}

export function dayHeading(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", { weekday: "short", day: "numeric" }).format(date);
}

export function hourLabel(hour: number): string {
  return `${pad2(hour)}:00`;
}

export function hoursOfDay(): number[] {
  const hours: number[] = [];
  for (let hour = DAY_START_HOUR; hour <= DAY_END_HOUR; hour += 1) hours.push(hour);
  return hours;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function recordList(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  if (Array.isArray(payload.data)) return payload.data.filter(isRecord);
  if (isRecord(payload.data) && Array.isArray(payload.data.data)) return payload.data.data.filter(isRecord);
  return [];
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function personLabel(row: Record<string, unknown>, fallback: string): string {
  const person = [textOf(row.first_name), textOf(row.last_name)].filter(Boolean).join(" ");
  if (person) return person;
  const name = textOf(row.name) || textOf(row.title) || textOf(row.full_name);
  return name || fallback;
}

export function namedOptions(payload: unknown, idKeys: readonly string[] = ["id"]): NamedOption[] {
  return recordList(payload).flatMap((row) => {
    let id = "";
    for (const key of idKeys) {
      id = textOf(row[key]);
      if (id) break;
    }
    if (!/^\d+$/.test(id)) return [];
    return [{ id, label: personLabel(row, `Kullanıcı ${id}`) }];
  });
}

export function csvValues(csv: string): string[] {
  return csv.split(",").map((part) => part.trim()).filter(Boolean);
}

export function toggleEventType(csv: string, type: string, on: boolean): string {
  const selected = new Set(csvValues(csv));
  if (on) selected.add(type);
  else selected.delete(type);
  return EVENT_TYPES.filter((item) => selected.has(item)).join(",");
}

export function calendarEventsPath(from: string, to: string, filters: CalendarFilters): string {
  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);
  for (const type of csvValues(filters.types)) {
    if ((EVENT_TYPES as readonly string[]).includes(type)) params.append("types[]", type);
  }
  if (filters.visibility === "private" || filters.visibility === "public") params.set("visibility", filters.visibility);
  if (filters.include_team === "1") params.set("include_team", "1");
  for (const id of csvValues(filters.user_ids)) {
    if (/^\d+$/.test(id)) params.append("user_ids[]", id);
  }
  return `calendar/events?${params.toString()}`;
}

export function localKeyFromIso(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return dateKey(date);
}

export function eventHour(iso: string, allDay: boolean): number | null {
  if (allDay) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return DAY_START_HOUR;
  const hour = date.getHours();
  if (hour < DAY_START_HOUR) return DAY_START_HOUR;
  if (hour > DAY_END_HOUR) return DAY_END_HOUR;
  return hour;
}

function boolOf(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

export function parseEvent(row: Record<string, unknown>): CalendarEvent | null {
  const id = textOf(row.id);
  const startsAt = textOf(row.starts_at);
  if (!id || !startsAt) return null;
  const owner = isRecord(row.owner) ? row.owner : {};
  const related = isRecord(row.related) ? row.related : {};
  const endsAt = textOf(row.ends_at);
  return {
    id,
    type: textOf(row.type),
    title: textOf(row.title) || "Etkinlik",
    startsAt,
    endsAt: endsAt || null,
    allDay: boolOf(row.all_day),
    visibility: textOf(row.visibility) === "public" ? "public" : "private",
    ownerName: personLabel(owner, ""),
    editable: boolOf(row.editable),
    status: textOf(row.status),
    contactId: textOf(related.contact_id),
    portfolioId: textOf(related.portfolio_id),
    sourceId: textOf(row.source_id),
  };
}

export function parseEvents(payload: unknown): CalendarEvent[] {
  return recordList(payload).flatMap((row) => {
    const event = parseEvent(row);
    return event ? [event] : [];
  });
}

export function eventsOnDay(events: readonly CalendarEvent[], day: Date): CalendarEvent[] {
  const key = dateKey(day);
  return events
    .filter((event) => localKeyFromIso(event.startsAt) === key)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.title.localeCompare(b.title, "tr"));
}

export function cappedEvents<T>(items: readonly T[], cap: number, expanded: boolean): { shown: T[]; more: number } {
  if (expanded || items.length <= cap) return { shown: [...items], more: 0 };
  return { shown: items.slice(0, cap), more: items.length - cap };
}

export function moreLabel(count: number): string {
  return `+${count} daha`;
}

export function retarget(startsAt: string, endsAt: string | null, targetStart: Date): MovedSpan {
  const start = new Date(startsAt);
  const end = endsAt ? new Date(endsAt) : null;
  const duration = end && !Number.isNaN(end.getTime()) && !Number.isNaN(start.getTime()) ? end.getTime() - start.getTime() : null;
  const starts_at = localDateTime(targetStart);
  if (duration != null && duration > 0) {
    return { starts_at, ends_at: localDateTime(new Date(targetStart.getTime() + duration)) };
  }
  return { starts_at };
}

export function targetOnDay(startsAt: string, day: Date, hour: number | null): Date {
  const start = new Date(startsAt);
  const next = startOfDay(day);
  const keepTime = hour == null && !Number.isNaN(start.getTime());
  next.setHours(hour ?? (keepTime ? start.getHours() : 9), keepTime ? start.getMinutes() : 0, 0, 0);
  return next;
}

export function canDrag(event: CalendarEvent, narrow: boolean): boolean {
  if (narrow || !event.editable) return false;
  return (EDITABLE_TYPES as readonly string[]).includes(event.type) && /^\d+$/.test(event.sourceId);
}

export function movePath(type: string, sourceId: string): string | null {
  if (!(EDITABLE_TYPES as readonly string[]).includes(type) || !/^\d+$/.test(sourceId)) return null;
  return `calendar/events/${type}/${sourceId}/move`;
}

export function recordPath(type: string, sourceId: string): string | null {
  if (!/^\d+$/.test(sourceId)) return null;
  if (type === "task") return `tasks/${sourceId}`;
  if (type === "meeting") return `meetings/${sourceId}`;
  if (type === "appointment") return `appointments/${sourceId}`;
  return null;
}

export function moveErrorText(status: number, message: string): string {
  const text = message.trim();
  const tail = "Olay eski yerine alındı.";
  if (status === 422) {
    if (text && !/^unprocessable/i.test(text)) return text.includes(tail) ? text : `${text} ${tail}`;
    return `Bu tarih ve saatte çakışma var. ${tail} Başka bir saat seçin.`;
  }
  if (status === 403) return `Bu olayı taşıma yetkiniz yok. ${tail}`;
  if (status === 404) return "Olay bulunamadı. Liste yenilendi.";
  if (text) return text.includes(tail) ? text : `${text} ${tail}`;
  return `Taşıma tamamlanamadı. ${tail} Tekrar deneyin.`;
}

export function typeLabel(type: string): string {
  if (type === "task") return "Görev";
  if (type === "meeting") return "Görüşme";
  if (type === "appointment") return "Randevu";
  if (type === "lease_renewal") return "Kira Radarı";
  if (type === "birthday") return "Ekip Doğum Günleri";
  if (type === "training") return "Eğitim Aktiviteleri";
  return "Etkinlik";
}

export function visibilityLabel(value: string): string {
  return value === "public" ? "Herkese açık" : "Bana özel";
}

export function channelLabel(value: string): string {
  return value === "in_person" ? "Yüz yüze" : "Telefon";
}

export function formatStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function nowLocalInput(now = new Date()): string {
  return `${dateKey(now)}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

/** Wall-clock local time, no offset and no UTC conversion. */
export function localDateTime(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function localInputToApi(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return localDateTime(parsed);
}

export function taskRangeLabel(range: TaskRange): string {
  if (range === "overdue") return "Geçmiş";
  if (range === "today") return "Bugün";
  return "Aralık";
}

export function spanRange(from: string, to: string): "between" | "upcoming" {
  return from.trim() && to.trim() ? "between" : "upcoming";
}

function setText(params: URLSearchParams, key: string, value: string) {
  const trimmed = value.trim();
  if (trimmed) params.set(key, trimmed);
}

export function taskListPath(range: TaskRange, extra: { from?: string; to?: string; assigned_to?: string; contact_id?: string; portfolio_id?: string } = {}): string {
  const from = extra.from ?? "";
  const to = extra.to ?? "";
  if (range === "between" && (!from.trim() || !to.trim())) return "";
  const params = new URLSearchParams();
  params.set("range", range);
  if (range === "between") {
    params.set("from", from.trim());
    params.set("to", to.trim());
  }
  setText(params, "assigned_to", extra.assigned_to ?? "");
  setText(params, "contact_id", extra.contact_id ?? "");
  setText(params, "portfolio_id", extra.portfolio_id ?? "");
  return `tasks?${params.toString()}`;
}

export function taskCounts(payload: unknown): { overdue: number; today: number; upcoming: number } {
  const root = isRecord(payload) ? payload : {};
  const data = isRecord(root.data) ? root.data : root;
  const count = (key: string) => {
    const value = Number(data[key]);
    return Number.isFinite(value) ? value : 0;
  };
  return { overdue: count("overdue"), today: count("today"), upcoming: count("upcoming") };
}

export function meetingListPath(filters: { from: string; to: string; channel: string; user_id: string; q: string; contact_id: string; portfolio_id: string }): string {
  const params = new URLSearchParams();
  setText(params, "from", filters.from);
  setText(params, "to", filters.to);
  if (filters.channel === "phone" || filters.channel === "in_person") params.set("channel", filters.channel);
  setText(params, "user_id", filters.user_id);
  setText(params, "q", filters.q);
  setText(params, "contact_id", filters.contact_id);
  setText(params, "portfolio_id", filters.portfolio_id);
  const query = params.toString();
  return query ? `meetings?${query}` : "meetings";
}

export const MEETING_IMPORT_HEADERS = [
  "Başlık",
  "İlişkili Kişi",
  "İlişkili Portföy",
  "Görüşme Şekli",
  "Görüşme Detayı",
  "Görüşme Notları",
  "Görüşme Tarihi",
  "Kim Görüştü?",
] as const;

export function meetingImportTemplate(date = new Date()): { headers: readonly string[]; fileName: string } {
  return {
    headers: MEETING_IMPORT_HEADERS,
    fileName: exportFileName("gorusmeler-sablon", date),
  };
}

export function mapMeetingImport(payload: unknown): ImportPreview {
  const root = isRecord(payload) ? payload : {};
  const data = isRecord(root.data) ? root.data : root;
  const imported = Number(data.imported);
  const skipped = Number(data.skipped);
  const raw = Array.isArray(data.errors) ? data.errors : [];
  const errors = raw.map((item) => {
    if (!isRecord(item)) return { row: 0, field: "", message: textOf(item) || "Satır alınamadı." };
    const row = Number(item.row);
    return {
      row: Number.isFinite(row) ? row : 0,
      field: textOf(item.field),
      message: textOf(item.message) || "Satır alınamadı.",
    };
  });
  return {
    imported: Number.isFinite(imported) ? imported : 0,
    skipped: Number.isFinite(skipped) ? skipped : 0,
    dryRun: data.dry_run === true,
    errors,
  };
}

export const ACTIVITY_TABS = ["portfolio", "customer", "office", "user"] as const;
export type ActivityTab = (typeof ACTIVITY_TABS)[number];

export function activityTabLabel(tab: ActivityTab): string {
  if (tab === "portfolio") return "Portföy Aktiviteleri";
  if (tab === "customer") return "Müşteri Aktiviteleri";
  if (tab === "office") return "Ofis Aktiviteleri";
  return "Kullanıcı Aktiviteleri";
}

export function isActivityTab(value: string): value is ActivityTab {
  return (ACTIVITY_TABS as readonly string[]).includes(value);
}

export function activityListPath(filters: { tab: string; from: string; to: string; category: string; user_id: string; q: string }): string {
  const tab = isActivityTab(filters.tab) ? filters.tab : "portfolio";
  const params = new URLSearchParams();
  params.set("tab", tab);
  setText(params, "from", filters.from);
  setText(params, "to", filters.to);
  setText(params, "category", filters.category);
  setText(params, "user_id", filters.user_id);
  setText(params, "q", filters.q);
  return `activities/completed?${params.toString()}`;
}

export function expenseLabel(amount: unknown, currency: unknown): string {
  if (amount == null || amount === "") return "";
  const value = Number(amount);
  if (!Number.isFinite(value)) return "";
  const money = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  const code = textOf(currency);
  return code ? `${money} ${code}` : money;
}

export function readShare(payload: unknown): { shareWithOffice: boolean; userIds: string[] } {
  const root = isRecord(payload) ? payload : {};
  const data = isRecord(root.data) ? root.data : root;
  const ids = Array.isArray(data.shared_with_user_ids) ? data.shared_with_user_ids : [];
  return {
    shareWithOffice: data.share_with_office === true,
    userIds: ids.map((id) => textOf(id)).filter((id) => /^\d+$/.test(id)),
  };
}

export function rowName(row: Record<string, unknown>): string {
  for (const key of ["user_name", "owner_name", "name"]) {
    const value = textOf(row[key]).trim();
    if (value) return value;
  }
  for (const key of ["user", "owner"]) {
    if (!isRecord(row[key])) continue;
    const named = personLabel(row[key], "").trim();
    if (named) return named;
  }
  return "";
}

export function lookupLabel(options: readonly NamedOption[], id: string, fallback = ""): string {
  if (!id) return "";
  const label = options.find((option) => option.id === id)?.label;
  if (label) return label;
  const name = fallback.trim();
  return name || "—";
}
