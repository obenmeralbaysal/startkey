import { calendarDay } from "../../../../lib/calendar-day.ts";

export type ReportValueType = "text" | "money" | "number" | "date" | "percent";

/** Totals keys that are not a table column, shown with a Turkish label. */
const TOTALS_LABELS: Record<string, string> = {
  office_count: "Ofis Sayısı",
  user_count: "Kullanıcı",
  count: "Kayıt Sayısı",
};

export function totalsLabel(key: string, columnLabel?: string): string {
  return columnLabel ?? TOTALS_LABELS[key] ?? key;
}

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
