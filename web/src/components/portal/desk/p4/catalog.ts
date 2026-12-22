export const FOLLOW_UPS = [
  ["basvuru_formu", "Başvuru Formu"],
  ["ilk_gorusme", "İlk Görüşme"],
  ["potansiyel", "Potansiyel"],
  ["cok_sicak", "Çok Sıcak"],
  ["sicak", "Sıcak"],
  ["gd_oneri", "GD Öneri"],
  ["takip", "Takip"],
  ["atil", "Atıl"],
  ["cevapsiz", "Cevapsız"],
  ["kara_liste", "Kara Liste"],
  ["cop_kutusu", "Çöp Kutusu"],
  ["reddedildi", "Reddedildi"],
] as const;

/** Negative closings need a written reason. */
export const NEGATIVE_FOLLOW_UPS: readonly string[] = ["kara_liste", "cop_kutusu", "reddedildi"];

/** Backup copy of the Reonix education list. Screens read `hq/p4/options`. */
export const EDUCATION_LEVELS = [
  ["ilkokul", "İlkokul"],
  ["ortaokul", "Ortaokul"],
  ["lise", "Lise"],
  ["on_lisans", "Ön Lisans"],
  ["lisans", "Lisans"],
  ["yuksek_lisans", "Yüksek Lisans"],
  ["doktora", "Doktora"],
] as const;

/** Backup copy of the Reonix source list. Screens read `hq/p4/options`. */
export const SOURCES = [
  ["ofis_ziyareti", "Ofis Ziyareti"],
  ["fuar", "Fuar"],
  ["seminer", "Seminer"],
  ["telefon", "Telefon"],
  ["referans", "Referans Kişi"],
  ["google", "Google"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["twitter", "Twitter"],
  ["linkedin", "Linkedin"],
  ["whatsapp", "Whatsapp"],
  ["dergi", "Dergi"],
  ["internet", "İnternet"],
  ["tv", "TV"],
  ["sinema", "Sinema"],
  ["radyo", "Radyo"],
  ["brosur", "Broşür"],
  ["gazete", "Gazete"],
  ["diger", "Diğer"],
] as const;

export const APPLICATION_STATUSES = [
  ["new", "Yeni"],
  ["contacted", "İletişime geçildi"],
  ["review", "İncelemede"],
  ["approved", "Onaylandı"],
  ["rejected", "Reddedildi"],
] as const;

export const INBOX_TABS = [
  ["contact", "İletişim Formları", "contact"],
  ["newsletter", "Bülten Aboneliği", "newsletter"],
  ["training", "Eğitim Başvuruları", "training"],
  ["listing_inquiry", "İlan Soruları", "listing_inquiry"],
  ["career", "Kariyer Formları", "career"],
  ["appraisal", "Ekspertiz Talepleri", "appraisal"],
] as const;

/** Quick rejection reasons. A chip writes its label into the free-text field. */
export const REJECTION_REASONS = ["Uygun değil", "Hakaret / küfür", "Spam", "Diğer"] as const;

export function labelOf(pairs: readonly (readonly [string, string])[], key: string): string {
  return pairs.find((item) => item[0] === key)?.[1] ?? (key || "—");
}

export function canReject(reason: string): boolean {
  return reason.trim() !== "";
}
