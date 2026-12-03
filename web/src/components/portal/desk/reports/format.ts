import { calendarDay } from "../../../../lib/calendar-day.ts";

export type ReportValueType = "text" | "money" | "number" | "date" | "percent";

export function formatColumn(value: unknown, type: ReportValueType = "text"): string {
  if (value == null || value === "") return "—";
  if (type === "money" || type === "number" || type === "percent") {
    const numeric = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
    if (Number.isFinite(numeric)) {
      if (type === "money") return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(numeric);
      if (type === "percent") {
        return `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(numeric * 100)}%`;
      }
      return new Intl.NumberFormat("tr-TR").format(numeric);
    }
  }
  if (type === "date") {
    const day = calendarDay(value);
    if (day) {
      const month = String(day.month).padStart(2, "0");
      const date = String(day.day).padStart(2, "0");
      return `${date}.${month}.${day.year}`;
    }
  }
  return String(value);
}
