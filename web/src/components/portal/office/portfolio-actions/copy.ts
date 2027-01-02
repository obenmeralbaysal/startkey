// Türkçe metin, İngilizce, Almanca.
const COPY = {
  "Yayın Onayı": ["Publication Approval", "Veröffentlichungsgenehmigung"],
  "Yayın Onayı İste": ["Request Publication Approval", "Veröffentlichungsgenehmigung anfordern"],
  "Yayın Onayına Gönder": ["Send for Publication Approval", "Zur Veröffentlichung senden"],
  "Portföyü Kapat": ["Close Portfolio", "Portfolio schließen"],
  "Kapama Evrak Doğrulama": ["Closing Document Review", "Prüfung der Abschlussunterlagen"],
  "Portföyü Düzenle": ["Edit Portfolio", "Portfolio bearbeiten"],
  "Medya Yönetimi": ["Media Management", "Medienverwaltung"],
  "Portföye dön": ["Back to portfolio", "Zurück zum Portfolio"],
  "Kapanışı incele": ["Review closing", "Abschluss prüfen"],
  "Yayın ve kapanış": ["Publishing and closing", "Veröffentlichung und Abschluss"],
  "Dosya seç": ["Choose file", "Datei auswählen"],
  "Dosya seçilmedi": ["No file chosen", "Keine Datei ausgewählt"],
  "Kaldır": ["Remove", "Entfernen"],
  "Geçerli bir tarih girin: GG.AA.YYYY.": ["Enter a valid date: DD.MM.YYYY.", "Gültiges Datum eingeben: TT.MM.JJJJ."],
  "Kapanış tarihi": ["Closing date", "Abschlussdatum"],
} as const;

export function actionText(locale: string, text: string): string {
  if (locale === "tr") return text;
  const row = (COPY as Record<string, readonly [string, string]>)[text];
  return row ? row[locale === "de" ? 1 : 0] : text;
}
