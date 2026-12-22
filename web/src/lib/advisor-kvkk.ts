/** Danışman Listesi KVKK paketi — sabitler ve yardımcılar (StartKey, Reonix geçidi üzerinden). */

export const KVKK_FIELDS = [
  "tckn", "birth_date", "address", "province", "district", "emergency_name", "emergency_relation", "emergency_phone", "iban", "bank_name", "account_holder",
] as const;
export type KvkkField = (typeof KVKK_FIELDS)[number];

export const KVKK_LABELS: Record<KvkkField, string> = {
  tckn: "T.C. kimlik no",
  birth_date: "Doğum tarihi",
  address: "İkamet adresi",
  province: "İl",
  district: "İlçe",
  emergency_name: "Acil kişi",
  emergency_relation: "Acil kişi yakınlık",
  emergency_phone: "Acil kişi telefonu",
  iban: "IBAN",
  bank_name: "Banka",
  account_holder: "Hesap sahibi",
};

export const KVKK_REVEAL_SECONDS = 60;
export const KVKK_UNSAVED_TEXT = "Değişiklikler kaydedilmedi. Çıkılsın mı?";
export const KVKK_SAVE_ERROR = "Kişisel bilgiler kaydedilemedi. Tekrar deneyin.";
export const KVKK_EXPORT_ERROR = "KVKK Excel dosyası hazırlanamadı. Tekrar deneyin.";

export type AuditRow = {
  id: number;
  created_at: string;
  performed_by_name: string;
  performed_role_label: string;
  subject_user_id: number | null;
  subject_name: string;
  action: string;
  action_label: string;
  field_labels: string[];
  ip_address: string | null;
};

/** ISO tarih (yyyy-aa-gg) gg.aa.yyyy biçimine çevrilir; diğer biçimler olduğu gibi döner. */
export function displayBirth(v: string | null): string {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? m[3] + "." + m[2] + "." + m[1] : v;
}

/** danisman-listesi-kvkk-YYYY-MM-DD.xlsx (TSİ). */
export function kvkkFileName(now: Date): string {
  return "danisman-listesi-kvkk-" + now.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }) + ".xlsx";
}

export function kvkkAccessPath(): string {
  return "reports/advisors/kvkk/access";
}

export function kvkkAuditQuery(f: { subject?: string; action?: string; from?: string; to?: string }, page = 1): string {
  const p = new URLSearchParams();
  if (f.subject) p.set("subject_user_id", f.subject);
  if (f.action) p.set("action", f.action);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  p.set("page", String(page));
  return "reports/advisors/kvkk/audit?" + p.toString();
}
