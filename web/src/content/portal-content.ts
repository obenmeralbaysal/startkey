import type { Locale } from "@/lib/locales";

export const PORTAL_CONTENT_COPY: Record<Locale, {
  menu: string;
  pages: string;
  news: string;
  announcement: string;
  blog: string;
  newItem: string;
  save: string;
  saved: string;
  back: string;
  title: string;
  path: string;
  body: string;
  image: string;
  published: string;
  draft: string;
  status: string;
  updatedAt: string;
  actions: string;
  edit: string;
  unpublish: string;
  unpublishConfirm: string;
  unpublished: string;
  forbidden: string;
  key: string;
  empty: string;
  loading: string;
  denied: string;
  readOnly: string;
  upload: string;
  dateLabel: string;
}> = {
  tr: {
    menu: "İçerik",
    pages: "Sayfalar",
    news: "Haberler",
    announcement: "Duyurular",
    blog: "Blog",
    newItem: "Yeni",
    save: "Kaydet",
    saved: "Kaydedildi",
    back: "Listeye dön",
    title: "Başlık",
    path: "Yol",
    body: "Gövde",
    image: "Görsel",
    published: "Yayında",
    draft: "Taslak",
    status: "Durum",
    updatedAt: "Güncelleme tarihi",
    actions: "İşlemler",
    edit: "Düzenle",
    unpublish: "Yayından kaldır",
    unpublishConfirm: "Bu kayıt yayından kaldırılacak.",
    unpublished: "Yayından kaldırıldı.",
    forbidden: "Bu işlem için yetkiniz yok.",
    key: "Anahtar",
    empty: "Henüz kayıt yok.",
    loading: "Yükleniyor",
    denied: "Bu bölüme erişiminiz yok.",
    readOnly: "Salt okuma",
    upload: "Görsel yükle",
    dateLabel: "Tarih",
  },
  en: {
    menu: "Content",
    pages: "Pages",
    news: "News",
    announcement: "Announcements",
    blog: "Blog",
    newItem: "New",
    save: "Save",
    saved: "Saved",
    back: "Back to list",
    title: "Title",
    path: "Path",
    body: "Body",
    image: "Image",
    published: "Published",
    draft: "Draft",
    status: "Status",
    updatedAt: "Updated",
    actions: "Actions",
    edit: "Edit",
    unpublish: "Unpublish",
    unpublishConfirm: "This item will be unpublished.",
    unpublished: "Unpublished.",
    forbidden: "You do not have permission for this action.",
    key: "Key",
    empty: "No records yet.",
    loading: "Loading",
    denied: "You do not have access to this section.",
    readOnly: "Read only",
    upload: "Upload image",
    dateLabel: "Date",
  },
  de: {
    menu: "Inhalte",
    pages: "Seiten",
    news: "News",
    announcement: "Mitteilungen",
    blog: "Blog",
    newItem: "Neu",
    save: "Speichern",
    saved: "Gespeichert",
    back: "Zur Liste",
    title: "Titel",
    path: "Pfad",
    body: "Text",
    image: "Bild",
    published: "Veröffentlicht",
    draft: "Entwurf",
    status: "Status",
    updatedAt: "Aktualisiert",
    actions: "Aktionen",
    edit: "Bearbeiten",
    unpublish: "Veröffentlichung aufheben",
    unpublishConfirm: "Dieser Eintrag wird aus der Veröffentlichung genommen.",
    unpublished: "Veröffentlichung aufgehoben.",
    forbidden: "Sie haben keine Berechtigung für diese Aktion.",
    key: "Schlüssel",
    empty: "Noch keine Einträge.",
    loading: "Wird geladen",
    denied: "Kein Zugriff auf diesen Bereich.",
    readOnly: "Nur Lesen",
    upload: "Bild hochladen",
    dateLabel: "Datum",
  },
};
