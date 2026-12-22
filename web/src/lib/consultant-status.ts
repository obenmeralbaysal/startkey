export function consultantStatusLabel(status: string): string {
  if (status === "new") return "Yeni";
  if (status === "accepted") return "Kabul edildi";
  if (status === "rejected") return "Reddedildi";
  return status || "—";
}
