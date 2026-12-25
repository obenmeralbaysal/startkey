import type { Locale } from "../../../lib/locales.ts";

export type UiCopy = {
  close: string;
  clear: string;
  search: string;
  choose: string;
  noResult: string;
  loading: string;
  previous: string;
  next: string;
  pagination: string;
  page: string;
  empty: string;
  showLess: string;
  more: (count: number) => string;
  remove: (label: string) => string;
  step: (current: number, total: number) => string;
};

export const UI_COPY: Record<Locale, UiCopy> = {
  tr: {
    close: "Kapat",
    clear: "Seçimi temizle",
    search: "Ara…",
    choose: "Seçin",
    noResult: "Sonuç bulunamadı",
    loading: "Yükleniyor…",
    previous: "Önceki",
    next: "Sonraki",
    pagination: "Sayfalama",
    page: "Sayfa",
    empty: "Kayıt yok.",
    showLess: "Daha az",
    more: (count) => `+${count} daha`,
    remove: (label) => `${label} seçimini kaldır`,
    step: (current, total) => `Adım ${current} / ${total}`,
  },
  en: {
    close: "Close",
    clear: "Clear selection",
    search: "Search…",
    choose: "Select",
    noResult: "No results found",
    loading: "Loading…",
    previous: "Previous",
    next: "Next",
    pagination: "Pagination",
    page: "Page",
    empty: "No records.",
    showLess: "Show less",
    more: (count) => `+${count} more`,
    remove: (label) => `Remove ${label}`,
    step: (current, total) => `Step ${current} of ${total}`,
  },
  de: {
    close: "Schließen",
    clear: "Auswahl löschen",
    search: "Suchen…",
    choose: "Auswählen",
    noResult: "Keine Ergebnisse gefunden",
    loading: "Wird geladen…",
    previous: "Zurück",
    next: "Weiter",
    pagination: "Seitennavigation",
    page: "Seite",
    empty: "Keine Einträge.",
    showLess: "Weniger anzeigen",
    more: (count) => `+${count} weitere`,
    remove: (label) => `${label} entfernen`,
    step: (current, total) => `Schritt ${current} von ${total}`,
  },
};
