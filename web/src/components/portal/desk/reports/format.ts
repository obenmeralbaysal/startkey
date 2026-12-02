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
    const text = typeof value === "string" ? value : value instanceof Date ? value.toISOString() : "";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (match) return `${match[3]}.${match[2]}.${match[1]}`;
  }
  return String(value);
}
