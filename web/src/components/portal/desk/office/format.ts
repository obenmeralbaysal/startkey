import { PRESENCES, RESOURCES, type DeskOwner, type LimitCell, type Presence } from "@/components/portal/desk/office/types";

export function ownerText(owner: DeskOwner): string {
  const name = (owner.name || `${owner.first_name ?? ""} ${owner.last_name ?? ""}`).trim();
  const title = owner.title?.trim();
  if (!name) return title ?? "";
  return title ? `${name} (${title})` : name;
}

export function roleLabel(user: { role: string | null; title?: string | null }): string {
  const title = user.title?.trim();
  if (title) return title;
  const role = user.role;
  if (role === "owner") return "Broker";
  if (role === "agent") return "Danışman";
  if (role === "office_manager" || role === "manager") return "Ofis yöneticisi";
  return role || "Üye";
}

export function invoiceTone(status: string): string {
  if (status === "paid") return "active";
  if (status === "overdue") return "passive";
  if (status === "cancelled") return "";
  return "hidden";
}

export function money(value: number): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(value);
}

export function limitText(cell: LimitCell): string {
  return cell.limit < 0 ? `${cell.used} / sınırsız` : `${cell.used} / ${cell.limit}`;
}

export function resourceLabel(resource: string): string {
  return RESOURCES.find(([value]) => value === resource)?.[1] ?? resource;
}

export function presenceLabel(presence: Presence): string {
  return PRESENCES.find(([value]) => value === presence)?.[1] ?? presence;
}

export function presenceText(presence: Presence): string {
  if (presence === "hidden") return "Portal açık. StartKey sitesinde görünmez.";
  if (presence === "passive") return "Portal kapalı. StartKey sitesinde görünmez. Askı kalkınca geri döner.";
  if (presence === "archived") return "Ofis kapanmıştır. Geçmiş ve borç durur. Yeniden açmak aktife alır.";
  return "Portal açık. StartKey sitesinde görünür.";
}

export function statusLabel(status: string): string {
  if (status === "paid") return "Ödendi";
  if (status === "partially_paid") return "Kısmi ödeme";
  if (status === "overdue") return "Gecikti";
  if (status === "cancelled") return "İptal";
  return "Ödenmedi";
}

export function requestLabel(status: string): string {
  if (status === "done") return "Karşılandı";
  if (status === "rejected") return "Reddedildi";
  return "Bekliyor";
}
