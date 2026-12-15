export type CalendarDay = { year: number; month: number; day: number };

const ISTANBUL = "Europe/Istanbul";

/**
 * Calendar day for a report value.
 * `YYYY-MM-DD` and `YYYY-MM-DD HH:mm:ss` (and the same with `T`, no offset) are Istanbul wall time.
 * `Date` and ISO-8601 strings that carry `Z` or a numeric offset are instants, then read in Istanbul.
 */
export function calendarDay(value: unknown): CalendarDay | null {
  if (value instanceof Date) return dayInIstanbul(value);
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    return dayInIstanbul(new Date(text));
  }
  const wall = /^(\d{4})-(\d{2})-(\d{2})(?:[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?)?$/.exec(text);
  if (!wall) return null;
  return validDay(Number(wall[1]), Number(wall[2]), Number(wall[3]));
}

function dayInIstanbul(value: Date): CalendarDay | null {
  if (Number.isNaN(value.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ISTANBUL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return validDay(year, month, day);
}

function validDay(year: number, month: number, day: number): CalendarDay | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return { year, month, day };
}
