import type { Locale } from "@/lib/locales";

/** Portföy detayının yeni düzeni: başlık, sağ panel, telefon çubuğu ve arayan işlemleri. */
export type DetailCopy = {
  portfolios: string; sections: string;
  sale: string; rent: string; draft: string; eidsCode: string;
  salePrice: string; rentPrice: string; perMonth: string;
  missingActive: string; missingClosing: string; revision: string;
  addCaller: string; appointment: string; showcase: string; matches: string; edit: string; media: string;
  reassign: string; remove: string; removeAsk: string; removed: string;
  publish: string; approve: string; sahibinden: string; manage: string; close: string;
  owner: string; ownerNone: string; ownerHidden: string; ownerHiddenHint: string; contactCard: string;
  consultant: string; consultantRole: string; consultantHint: string;
  highlights: string; basics: string;
  contacted: string; notContacted: string; contactedAsk: string; contactNote: string; contactNoteMissing: string;
  contactedSaved: string; busy: string; callOpened: string; callHint: string;
  createDemand: string; demandCreated: string; demandNo: string; addMeeting: string;
  appointmentTitle: string; contact: string; contactPick: string; date: string; dateInvalid: string; time: string; note: string;
  appointmentSaved: string; appointmentMissing: string; cancel: string; save: string; saving: string;
  reassignTitle: string; reassignPick: string; reassignDone: string;
};

const tr: DetailCopy = {
  portfolios: "Portföyler", sections: "Portföy bölümleri",
  sale: "Satılık", rent: "Kiralık", draft: "Taslak", eidsCode: "EİDS",
  salePrice: "Satılık fiyat", rentPrice: "Kiralık fiyat", perMonth: "/ay",
  missingActive: "Aktife alınamaz", missingClosing: "Kapanışa alınamaz", revision: "Düzeltme gerekçesi",
  addCaller: "Arayan ekle", appointment: "Randevu al", showcase: "Alıcıya sunum linki", matches: "Eşleşen talepler", edit: "Düzenle", media: "Medya",
  reassign: "Devret", remove: "Portföyü sil", removeAsk: "Portföy kalıcı olarak silinir. Onaylıyor musunuz?", removed: "Portföy silindi.",
  publish: "Aktife al", approve: "Onayla", sahibinden: "Sahibinden kodu", manage: "Yayın ve kapanış", close: "Kapanış",
  owner: "Mülk sahibi", ownerNone: "Mülk sahibi bağlı değil.", ownerHidden: "Mülk sahibi bilgileri gizli", ownerHiddenHint: "Mülk sahibine ulaşmak için sorumlu danışmanla iletişime geçin.", contactCard: "Kişi kartı",
  consultant: "Sorumlu danışman", consultantRole: "Bu portföyün sorumlusu", consultantHint: "Mülk sahibine ulaşmak için bu danışmanla iletişime geçin.",
  highlights: "Öne çıkan özellikler", basics: "Temel bilgiler",
  contacted: "Görüşüldü", notContacted: "Henüz görüşülmedi", contactedAsk: "Görüşme notu", contactNote: "Görüşme notu", contactNoteMissing: "Görüşme notu",
  contactedSaved: "Arayan görüşüldü olarak işaretlendi.", busy: "Meşgul", callOpened: "Arama açıldı", callHint: "Meşgul çaldıysa kayıt yazılmaz. Görüşme olduysa notu kaydedin.",
  createDemand: "Talep oluştur", demandCreated: "Talep oluşturuldu.", demandNo: "Talep", addMeeting: "Görüşme ekle",
  appointmentTitle: "Randevu al", contact: "Kişi", contactPick: "Kişi seçin", date: "Tarih", dateInvalid: "Tarih gg.aa.yyyy biçiminde olmalı.", time: "Saat", note: "Not",
  appointmentSaved: "Randevu oluşturuldu.", appointmentMissing: "Randevu için eksik alanlar", cancel: "Vazgeç", save: "Kaydet", saving: "Kaydediliyor",
  reassignTitle: "Portföyü devret", reassignPick: "Danışman seçin", reassignDone: "Portföy devredildi.",
};

const en: DetailCopy = {
  portfolios: "Portfolios", sections: "Portfolio sections",
  sale: "For sale", rent: "For rent", draft: "Draft", eidsCode: "EİDS",
  salePrice: "Sale price", rentPrice: "Rent price", perMonth: "/month",
  missingActive: "Cannot be activated", missingClosing: "Cannot be closed", revision: "Revision reason",
  addCaller: "Add caller", appointment: "Book appointment", showcase: "Buyer presentation link", matches: "Matching demands", edit: "Edit", media: "Media",
  reassign: "Transfer", remove: "Delete portfolio", removeAsk: "The portfolio will be permanently deleted. Continue?", removed: "Portfolio deleted.",
  publish: "Activate", approve: "Approve", sahibinden: "Sahibinden code", manage: "Publishing and closing", close: "Closing",
  owner: "Owner", ownerNone: "No owner linked.", ownerHidden: "Owner details are hidden", ownerHiddenHint: "Contact the responsible consultant to reach the owner.", contactCard: "Contact card",
  consultant: "Responsible consultant", consultantRole: "Responsible for this portfolio", consultantHint: "Contact this consultant to reach the owner.",
  highlights: "Key features", basics: "Basic details",
  contacted: "Contacted", notContacted: "Not contacted yet", contactedAsk: "Call note", contactNote: "Call note", contactNoteMissing: "Call note",
  contactedSaved: "Caller marked as contacted.", busy: "No answer", callOpened: "Call started", callHint: "If the line was busy nothing is saved. If you spoke, save a note.",
  createDemand: "Create demand", demandCreated: "Demand created.", demandNo: "Demand", addMeeting: "Add meeting",
  appointmentTitle: "Book appointment", contact: "Contact", contactPick: "Choose a contact", date: "Date", dateInvalid: "Date must be in dd.mm.yyyy format.", time: "Time", note: "Note",
  appointmentSaved: "Appointment created.", appointmentMissing: "Missing fields for the appointment", cancel: "Cancel", save: "Save", saving: "Saving",
  reassignTitle: "Transfer portfolio", reassignPick: "Choose a consultant", reassignDone: "Portfolio transferred.",
};

const de: DetailCopy = {
  portfolios: "Portfolios", sections: "Portfolio-Bereiche",
  sale: "Zu verkaufen", rent: "Zu vermieten", draft: "Entwurf", eidsCode: "EİDS",
  salePrice: "Verkaufspreis", rentPrice: "Mietpreis", perMonth: "/Monat",
  missingActive: "Kann nicht aktiviert werden", missingClosing: "Kann nicht abgeschlossen werden", revision: "Korrekturgrund",
  addCaller: "Anrufer hinzufügen", appointment: "Termin vereinbaren", showcase: "Link für Käufer", matches: "Passende Gesuche", edit: "Bearbeiten", media: "Medien",
  reassign: "Übergeben", remove: "Portfolio löschen", removeAsk: "Das Portfolio wird dauerhaft gelöscht. Fortfahren?", removed: "Portfolio gelöscht.",
  publish: "Aktivieren", approve: "Freigeben", sahibinden: "Sahibinden-Code", manage: "Veröffentlichung und Abschluss", close: "Abschluss",
  owner: "Eigentümer", ownerNone: "Kein Eigentümer verknüpft.", ownerHidden: "Eigentümerdaten sind verborgen", ownerHiddenHint: "Wenden Sie sich an den zuständigen Berater, um den Eigentümer zu erreichen.", contactCard: "Kontaktkarte",
  consultant: "Zuständiger Berater", consultantRole: "Zuständig für dieses Portfolio", consultantHint: "Wenden Sie sich an diesen Berater, um den Eigentümer zu erreichen.",
  highlights: "Wichtigste Merkmale", basics: "Grunddaten",
  contacted: "Gesprochen", notContacted: "Noch nicht gesprochen", contactedAsk: "Gesprächsnotiz", contactNote: "Gesprächsnotiz", contactNoteMissing: "Gesprächsnotiz",
  contactedSaved: "Anrufer als gesprochen markiert.", busy: "Besetzt", callOpened: "Anruf gestartet", callHint: "War besetzt, wird nichts gespeichert. Wenn gesprochen wurde, Notiz speichern.",
  createDemand: "Gesuch erstellen", demandCreated: "Gesuch erstellt.", demandNo: "Gesuch", addMeeting: "Termin hinzufügen",
  appointmentTitle: "Termin vereinbaren", contact: "Kontakt", contactPick: "Kontakt wählen", date: "Datum", dateInvalid: "Das Datum muss im Format TT.MM.JJJJ sein.", time: "Uhrzeit", note: "Notiz",
  appointmentSaved: "Termin erstellt.", appointmentMissing: "Fehlende Felder für den Termin", cancel: "Abbrechen", save: "Speichern", saving: "Wird gespeichert",
  reassignTitle: "Portfolio übergeben", reassignPick: "Berater wählen", reassignDone: "Portfolio übergeben.",
};

export const DETAIL_COPY: Record<Locale, DetailCopy> = { tr, en, de };
