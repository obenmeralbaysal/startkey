import type { Locale } from "../lib/locales.ts";
import type { EidsTone, PriceCaption } from "../lib/portfolio-card.ts";
import type { PortfolioSort, PortfolioView } from "../lib/portfolio-list.ts";

type PortfolioListCopy = {
  title: string; subtitle: string; scope: string; tools: string; backToList: string;
  view: string; views: Record<PortfolioView, string>;
  filter: string; filterTitle: string; sort: string; sorts: Record<PortfolioSort, string>;
  allListings: string; stages: string; attention: string;
  searchLabel: string; type: string; typeAll: string; sale: string; rent: string; priceMin: string; priceMax: string; category: string; consultant: string; attributes: string; any: string; yes: string; no: string; value: string;
  clearAll: string; activeFilters: string; create: string; total: string; range: string;
  emptyTitle: string; emptyFiltered: string; emptyPlain: string;
  noPhoto: string; openPhotos: string;
  activeFor: string; savedFor: string; eids: Record<EidsTone, string>; captions: Record<PriceCaption, string>; live: string; notLive: string; livePending: string; exempt: string; closingWait: string; closingReview: string;
  owner: string; matches: string; missingActive: string; missingClosing: string; revision: string; fix: string; incomplete: string; complete: string; moreErrors: string;
  stage: string; publish: string; unpublish: string; withdraw: string; withdrawAsk: string; publishAsk: string; unpublishAsk: string;
  caller: string; callers: string; share: string; directions: string; visits: string; open: string; edit: string; more: string; clone: string; cloneAsk: string; reassign: string;
  missingTitle: string; missingOne: string; missingBody: string; goComplete: string;
  callerTitle: string; firstName: string; lastName: string; phone: string; note: string; save: string; cancel: string; close: string; confirm: string; callerSaved: string;
  matchesTitle: string; matchesEmpty: string; score: string; openDemand: string;
  reassignTitle: string; reassignTo: string; reassigned: string;
  shareTitle: string; shareReady: string; shareFailed: string; copy: string; copied: string; link: string;
  toProspect: string; toProspectAsk: string; stageSaved: string; cloned: string; failed: string;
  boardMore: string; boardEmpty: string; boardHint: string;
  mapLabel: string; mapEmpty: string; mapCapped: string; mapClosed: string;
};

export const PORTFOLIO_LIST_COPY: Record<Locale, PortfolioListCopy> = {
  tr: {
    title: "Portföy Yönetimi", subtitle: "Mülklerinizi ve süreçlerinizi profesyonelce takip edin.", scope: "Kimin portföyleri", tools: "Portföy araçları", backToList: "Portföy listesine dön",
    view: "Görünüm", views: { list: "Liste", board: "Pano", map: "Harita" },
    filter: "Filtrele", filterTitle: "Filtreler", sort: "Sıralama", sorts: { "": "En yeni", created_asc: "En eski", price_desc: "Fiyat: yüksekten düşüğe", price_asc: "Fiyat: düşükten yükseğe", title_asc: "Başlık: A-Z", title_desc: "Başlık: Z-A" },
    allListings: "Tüm ilanlar", stages: "Aşama", attention: "İlgi bekleyenler",
    searchLabel: "Ara", type: "İlan tipi", typeAll: "Tümü", sale: "Satılık", rent: "Kiralık", priceMin: "En düşük fiyat", priceMax: "En yüksek fiyat", category: "Kategori", consultant: "Danışman", attributes: "Özellikler", any: "Fark etmez", yes: "Evet", no: "Hayır", value: "Değer",
    clearAll: "Tümünü temizle", activeFilters: "Etkin filtreler", create: "Yeni portföy ekle", total: "{total} portföy", range: "{total} portföyden {from}–{to} arası",
    emptyTitle: "Portföy bulunamadı", emptyFiltered: "Filtrelere uygun portföy yok. Filtreleri temizleyin veya yeni portföy ekleyin.", emptyPlain: "Bu bölümde portföy yok.",
    noPhoto: "Görsel yok", openPhotos: "Fotoğrafları aç",
    activeFor: "{days} gündür aktif", savedFor: "{days} gündür kayıtlı", eids: { healthy: "EİDS: {days} gün kaldı", warning: "EİDS: {days} gün kaldı", critical: "EİDS: son {days} gün", expired: "EİDS süresi doldu" }, captions: { realizedSale: "Gerçekleşen satış bedeli", realizedRent: "Gerçekleşen kira bedeli", listingOnly: "İlan fiyatı, gerçekleşen bedel yok" },
    live: "Web sitesinde yayında", notLive: "Web sitesinde yayında değil", livePending: "Yayın onayı bekliyor", exempt: "Muaf", closingWait: "Kapanış onayı bekliyor", closingReview: "Kapanış evraklarını incele",
    owner: "Mülk sahibi", matches: "{count} eşleşen talep", missingActive: "Aktife almak için eksik: {fields}", missingClosing: "Kapatmak için eksik: {fields}", revision: "Düzeltme istendi", fix: "Düzelt", incomplete: "Bu ilan aktife alınamadı. Eksik alanlar:", complete: "Eksikleri tamamla", moreErrors: "+{count} alan daha",
    stage: "Aşama", publish: "Web sitesinde yayınla", unpublish: "Web sitesinden kaldır", withdraw: "Yayın talebini kaldır", withdrawAsk: "«{title}» için yayın talebi kaldırılsın mı?", publishAsk: "«{title}» web sitesinde yayınlansın mı?", unpublishAsk: "«{title}» web sitesinden kaldırılsın mı?",
    caller: "Arayan ekle", callers: "Arayan", share: "Alıcı bağlantısı oluştur", directions: "Yol tarifi", visits: "Randevular", open: "Portföyü aç", edit: "Düzenle", more: "Diğer işlemler", clone: "Kopyala ve yenisini oluştur", cloneAsk: "Fotoğraflar ve mülk sahibi kopyalanmaz. Yeni kayıt taslak olarak açılır.", reassign: "Danışmana devret",
    missingTitle: "Eksik alanlar", missingOne: "{field} alanı eksik.", missingBody: "Aşağıdaki alanlar tamamlanınca portföy sonraki aşamaya geçebilir.", goComplete: "Alanları tamamla",
    callerTitle: "Arayan ekle", firstName: "Ad", lastName: "Soyad", phone: "Telefon", note: "Not", save: "Kaydet", cancel: "Vazgeç", close: "Kapat", confirm: "Onayla", callerSaved: "Arayan kişi eklendi.",
    matchesTitle: "Eşleşen talepler", matchesEmpty: "Bu portföye uyan talep yok.", score: "{score} uyum", openDemand: "Aç",
    reassignTitle: "Danışmana devret", reassignTo: "Yeni danışman", reassigned: "Portföy {name} adlı danışmana devredildi.",
    shareTitle: "Alıcı bağlantısı", shareReady: "Bağlantıyı alıcıyla paylaşabilirsiniz.", shareFailed: "Bağlantı oluşturulamadı.", copy: "Kopyala", copied: "Bağlantı kopyalandı.", link: "Bağlantı",
    toProspect: "Potansiyele al", toProspectAsk: "«{title}» potansiyele alınsın mı? Yayındaysa web sitesinden kalkar.", stageSaved: "Portföy potansiyele alındı.", cloned: "Taslak açıldı.", failed: "İşlem tamamlanamadı.",
    boardMore: "Daha fazla yükle", boardEmpty: "Bu aşamada portföy yok.", boardHint: "Kendi portföyünüzü sürükleyerek veya karttaki aşama alanından taşıyabilirsiniz.",
    mapLabel: "Portföy haritası", mapEmpty: "Haritada gösterilecek konumlu portföy yok.", mapCapped: "Haritada ilk {count} portföy gösteriliyor. Diğerleri için filtreleri daraltın.", mapClosed: "Kapatılanları göster",
  },
  en: {
    title: "Portfolio management", subtitle: "Keep track of your properties and their progress.", scope: "Whose portfolios", tools: "Portfolio tools", backToList: "Back to the portfolio list",
    view: "View", views: { list: "List", board: "Board", map: "Map" },
    filter: "Filter", filterTitle: "Filters", sort: "Sort", sorts: { "": "Newest", created_asc: "Oldest", price_desc: "Price: high to low", price_asc: "Price: low to high", title_asc: "Title: A-Z", title_desc: "Title: Z-A" },
    allListings: "All listings", stages: "Stage", attention: "Needs attention",
    searchLabel: "Search", type: "Listing type", typeAll: "All", sale: "For sale", rent: "For rent", priceMin: "Lowest price", priceMax: "Highest price", category: "Category", consultant: "Consultant", attributes: "Features", any: "Any", yes: "Yes", no: "No", value: "Value",
    clearAll: "Clear all", activeFilters: "Active filters", create: "Add new portfolio", total: "{total} portfolios", range: "{from}–{to} of {total} portfolios",
    emptyTitle: "No portfolio found", emptyFiltered: "No portfolio matches the filters. Clear the filters or add a new portfolio.", emptyPlain: "There is no portfolio in this section.",
    noPhoto: "No photo", openPhotos: "Open photos",
    activeFor: "Active for {days} days", savedFor: "Saved {days} days ago", eids: { healthy: "EİDS: {days} days left", warning: "EİDS: {days} days left", critical: "EİDS: last {days} days", expired: "EİDS expired" }, captions: { realizedSale: "Realised sale price", realizedRent: "Realised rent", listingOnly: "Asking price, no realised price" },
    live: "Live on the website", notLive: "Not on the website", livePending: "Waiting for publishing approval", exempt: "Exempt", closingWait: "Waiting for closing approval", closingReview: "Review closing documents",
    owner: "Property owner", matches: "{count} matching demands", missingActive: "Missing for Active: {fields}", missingClosing: "Missing for closing: {fields}", revision: "Revision requested", fix: "Fix", incomplete: "This listing could not be activated. Missing fields:", complete: "Complete the fields", moreErrors: "+{count} more fields",
    stage: "Stage", publish: "Publish on the website", unpublish: "Remove from the website", withdraw: "Withdraw publishing request", withdrawAsk: "Withdraw the publishing request for “{title}”?", publishAsk: "Publish “{title}” on the website?", unpublishAsk: "Remove “{title}” from the website?",
    caller: "Add caller", callers: "Callers", share: "Create buyer link", directions: "Directions", visits: "Appointments", open: "Open portfolio", edit: "Edit", more: "More actions", clone: "Copy as a new draft", cloneAsk: "Photos and the property owner are not copied. The new record opens as a draft.", reassign: "Transfer to a consultant",
    missingTitle: "Missing fields", missingOne: "{field} is missing.", missingBody: "The portfolio can move to the next stage once these fields are complete.", goComplete: "Complete the fields",
    callerTitle: "Add caller", firstName: "First name", lastName: "Last name", phone: "Phone", note: "Note", save: "Save", cancel: "Cancel", close: "Close", confirm: "Confirm", callerSaved: "The caller was added.",
    matchesTitle: "Matching demands", matchesEmpty: "No demand matches this portfolio.", score: "{score} match", openDemand: "Open",
    reassignTitle: "Transfer to a consultant", reassignTo: "New consultant", reassigned: "The portfolio was transferred to {name}.",
    shareTitle: "Buyer link", shareReady: "You can share this link with the buyer.", shareFailed: "The link could not be created.", copy: "Copy", copied: "Link copied.", link: "Link",
    toProspect: "Move to Prospect", toProspectAsk: "Move “{title}” to Prospect? If it is live, it leaves the website.", stageSaved: "The portfolio moved to Prospect.", cloned: "Draft opened.", failed: "The action could not be completed.",
    boardMore: "Load more", boardEmpty: "No portfolio in this stage.", boardHint: "Drag your own portfolio, or use the stage field on its card, to move it.",
    mapLabel: "Portfolio map", mapEmpty: "There is no portfolio with a location to show.", mapCapped: "The map shows the first {count} portfolios. Narrow the filters to see others.", mapClosed: "Show closed",
  },
  de: {
    title: "Portfolioverwaltung", subtitle: "Behalten Sie Ihre Immobilien und Vorgänge im Blick.", scope: "Wessen Portfolios", tools: "Portfolio-Werkzeuge", backToList: "Zurück zur Portfolioliste",
    view: "Ansicht", views: { list: "Liste", board: "Tafel", map: "Karte" },
    filter: "Filtern", filterTitle: "Filter", sort: "Sortierung", sorts: { "": "Neueste", created_asc: "Älteste", price_desc: "Preis: absteigend", price_asc: "Preis: aufsteigend", title_asc: "Titel: A-Z", title_desc: "Titel: Z-A" },
    allListings: "Alle Angebote", stages: "Phase", attention: "Zu erledigen",
    searchLabel: "Suchen", type: "Angebotsart", typeAll: "Alle", sale: "Verkauf", rent: "Vermietung", priceMin: "Mindestpreis", priceMax: "Höchstpreis", category: "Kategorie", consultant: "Berater", attributes: "Merkmale", any: "Beliebig", yes: "Ja", no: "Nein", value: "Wert",
    clearAll: "Alle löschen", activeFilters: "Aktive Filter", create: "Neues Portfolio", total: "{total} Portfolios", range: "{from}–{to} von {total} Portfolios",
    emptyTitle: "Kein Portfolio gefunden", emptyFiltered: "Kein Portfolio passt zu den Filtern. Löschen Sie die Filter oder legen Sie ein Portfolio an.", emptyPlain: "In diesem Bereich gibt es kein Portfolio.",
    noPhoto: "Kein Bild", openPhotos: "Fotos öffnen",
    activeFor: "Seit {days} Tagen aktiv", savedFor: "Seit {days} Tagen erfasst", eids: { healthy: "EİDS: noch {days} Tage", warning: "EİDS: noch {days} Tage", critical: "EİDS: letzte {days} Tage", expired: "EİDS abgelaufen" }, captions: { realizedSale: "Erzielter Verkaufspreis", realizedRent: "Erzielte Miete", listingOnly: "Angebotspreis, kein erzielter Preis" },
    live: "Auf der Website", notLive: "Nicht auf der Website", livePending: "Wartet auf Veröffentlichungsfreigabe", exempt: "Befreit", closingWait: "Wartet auf Abschlussfreigabe", closingReview: "Abschlussunterlagen prüfen",
    owner: "Eigentümer", matches: "{count} passende Anfragen", missingActive: "Fehlt für Aktiv: {fields}", missingClosing: "Fehlt zum Abschließen: {fields}", revision: "Korrektur angefordert", fix: "Korrigieren", incomplete: "Dieses Angebot konnte nicht aktiviert werden. Fehlende Felder:", complete: "Felder ergänzen", moreErrors: "+{count} weitere Felder",
    stage: "Phase", publish: "Auf der Website veröffentlichen", unpublish: "Von der Website entfernen", withdraw: "Veröffentlichungsanfrage zurückziehen", withdrawAsk: "Die Veröffentlichungsanfrage für „{title}“ zurückziehen?", publishAsk: "„{title}“ auf der Website veröffentlichen?", unpublishAsk: "„{title}“ von der Website entfernen?",
    caller: "Anrufer hinzufügen", callers: "Anrufer", share: "Käuferlink erstellen", directions: "Route", visits: "Termine", open: "Portfolio öffnen", edit: "Bearbeiten", more: "Weitere Aktionen", clone: "Als neuen Entwurf kopieren", cloneAsk: "Fotos und Eigentümer werden nicht kopiert. Der neue Eintrag öffnet sich als Entwurf.", reassign: "An Berater übergeben",
    missingTitle: "Fehlende Felder", missingOne: "{field} fehlt.", missingBody: "Sobald diese Felder ausgefüllt sind, kann das Portfolio in die nächste Phase.", goComplete: "Felder ergänzen",
    callerTitle: "Anrufer hinzufügen", firstName: "Vorname", lastName: "Nachname", phone: "Telefon", note: "Notiz", save: "Speichern", cancel: "Abbrechen", close: "Schließen", confirm: "Bestätigen", callerSaved: "Der Anrufer wurde hinzugefügt.",
    matchesTitle: "Passende Anfragen", matchesEmpty: "Keine Anfrage passt zu diesem Portfolio.", score: "{score} Übereinstimmung", openDemand: "Öffnen",
    reassignTitle: "An Berater übergeben", reassignTo: "Neuer Berater", reassigned: "Das Portfolio wurde an {name} übergeben.",
    shareTitle: "Käuferlink", shareReady: "Sie können diesen Link mit dem Käufer teilen.", shareFailed: "Der Link konnte nicht erstellt werden.", copy: "Kopieren", copied: "Link kopiert.", link: "Link",
    toProspect: "Auf Potenziell setzen", toProspectAsk: "„{title}“ auf Potenziell setzen? Ein veröffentlichtes Angebot verlässt die Website.", stageSaved: "Das Portfolio ist jetzt Potenziell.", cloned: "Entwurf geöffnet.", failed: "Die Aktion konnte nicht abgeschlossen werden.",
    boardMore: "Mehr laden", boardEmpty: "Kein Portfolio in dieser Phase.", boardHint: "Ziehen Sie Ihr eigenes Portfolio oder nutzen Sie das Phasenfeld auf der Karte.",
    mapLabel: "Portfoliokarte", mapEmpty: "Kein Portfolio mit Standort vorhanden.", mapCapped: "Die Karte zeigt die ersten {count} Portfolios. Grenzen Sie die Filter ein.", mapClosed: "Geschlossene anzeigen",
  },
};

export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}
