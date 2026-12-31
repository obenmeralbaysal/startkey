import type { Locale } from "../lib/locales.ts";

export type PortalUxCopy = {
  summary: string;
  portfolios: string;
  portfolioShort: string;
  contacts: string;
  demands: string;
  matches: string;
  calendar: string;
  tasks: string;
  meetings: string;
  activities: string;
  projects: string;
  additionalServices: string;
  presentations: string;
  portfolioTasks: string;
  reports: string;
  reportsAndEarnings: string;
  performance: string;
  earnings: string;
  myEarnings: string;
  collaborations: string;
  turnoverInvoice: string;
  dues: string;
  collaborationIn: string;
  collaborationOut: string;
  summaryClosed: string;
  lease: string;
  leaseDescription: string;
  leaseEmpty: string;
  officeSettings: string;
  officeSettingsOwnerNote: string;
  team: string;
  permissionSettings: string;
  branches: string;
  notifications: string;
  settings: string;
  manage: string;
  more: string;
  menu: string;
  close: string;
  logout: string;
  office: string;
  searchLabel: string;
  searchPlaceholder: string;
  denied: string;
  greeting: { morning: string; afternoon: string; evening: string };
  officeOf: string;
  roles: { owner: string; manager: string; office_manager: string; agent: string };
  newPortfolio: string;
  newPortfolioHint: string;
  newContact: string;
  newContactHint: string;
  newDemand: string;
  newDemandHint: string;
  appointment: string;
  appointmentHint: string;
  activePortfolios: string;
  pending: string;
  pendingWork: string;
  newMatches: string;
  monthClosings: string;
  review: string;
  last7: string;
  closings: string;
  thisMonth: string;
  pendingTitle: string;
  noPending: string;
  todayTitle: string;
  noAppointments: string;
  notificationsTitle: string;
  noNotifications: string;
  allNotifications: string;
  branchesEmpty: string;
  addBroker: string;
  addAgent: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  add: string;
  saved: string;
  savedError: string;
  save: string;
  tabGeneral: string;
  tabRules: string;
  tabBranches: string;
  tabIntegrations: string;
  officeName: string;
  officePhone: string;
  officeAddress: string;
  officeStore: string;
  officeTtbs: string;
  logoNote: string;
  ttbsRequired: string;
  officeNameRequired: string;
  officeAddressRequired: string;
  ruleOwnerApproval: string;
  ruleClosing: string;
  ruleEarnings: string;
  teamRole: string;
  teamBranch: string;
  branchName: string;
  teamLicence: string;
  teamMyk: string;
  duplicateEmail: string;
  removeMember: string;
  bulkRate: string;
  bulkRateLabel: string;
  rateRequired: string;
  approvalSent: string;
  fieldRequired: string;
  record: string;
  summaryColumn: string;
  manual: {
    title: string;
    prompt: string;
    detailed: string;
    detailedHint: string;
    voice: string;
    voiceHint: string;
    quick: string;
    quickHint: string;
    quickToast: string;
    soon: string;
    sahibinden: string;
    sahibindenHint: string;
    step1: string;
    step2: string;
    owner: string;
    ownerSearch: string;
    newPerson: string;
    personSaved: string;
    category: string;
    categorySearch: string;
    categoryEmpty: string;
    categoryChange: string;
    categoryKeep: string;
    sale: string;
    rent: string;
    price: string;
    city: string;
    district: string;
    neighborhood: string;
    saveDraft: string;
    draftSaved: string;
    next: string;
    missing: string;
    priceInvalid: string;
    back: string;
    backToast: string;
    listingTitle: string;
    finish: string;
    saved: string;
    uploaded: string;
    upload: string;
    emailInvalid: string;
    choices: string;
  };
  quickPublish: {
    title: string;
    lead: string;
    section: string;
    empty: string;
    exempt: string;
    submit: string;
    confirmTitle: string;
    confirmBody: string;
    confirmToast: string;
    cancel: string;
    cancelToast: string;
    missing: string;
    pending: string;
    saved: string;
    failed: string;
    type: string;
    currency: string;
    typeEmpty: string;
    draftHint: string;
  };
  listings: {
    mine: string;
    all: string;
    tabs: { all: string; active: string; pending: string; waiting: string; draft: string; revision: string; closed: string };
    prev: string;
    next: string;
    pageOf: string;
    range: string;
    pagerLabel: string;
    loadFailed: string;
    empty: string;
    approve: string;
    requestRevision: string;
    search: string;
    category: string;
    consultant: string;
    price: string;
    priceHigh: string;
    priceLow: string;
    allCategories: string;
    allConsultants: string;
    note: string;
    noteRequired: string;
    revisionTitle: string;
    send: string;
    cancel: string;
    approved: string;
    revisionSent: string;
    create: string;
    priceMonth: string;
    portfolioColumn: string;
    priceColumn: string;
    consultantColumn: string;
    statusColumn: string;
  };
};

export const PORTAL_UX_COPY: Record<Locale, PortalUxCopy> = {
  tr: {
    summary: "Özet",
    portfolios: "Portföyler",
    portfolioShort: "Portföy",
    contacts: "Kişiler",
    demands: "Talepler",
    matches: "Eşleşmeler",
    calendar: "Etkinlik Takvimi",
    tasks: "Görevler",
    meetings: "Görüşmeler",
    activities: "Tamamlanmış Aktiviteler",
    projects: "Projeler",
    additionalServices: "Ek Hizmetler",
    presentations: "Portföy TV Sunumu",
    portfolioTasks: "Portföy Görevleri",
    reports: "Raporlar",
    reportsAndEarnings: "Raporlar",
    performance: "Performansım",
    earnings: "Hakediş",
    myEarnings: "Hakedişim",
    collaborations: "İşbirlikleri",
    turnoverInvoice: "Ciro faturası",
    dues: "Aidat",
    collaborationIn: "Gelen",
    collaborationOut: "Giden",
    summaryClosed: "Bu kart rolünüz için kapalı.",
    lease: "Kira takvimi",
    leaseDescription: "Kiralanan portföyün kira yıldönümünden 90, 60 ve 30 gün önce bildirim gönderilir.",
    leaseEmpty: "Kiralanan portföyünüz olduğunda kayıtlar burada görünür.",
    officeSettings: "Ofis ayarları",
    officeSettingsOwnerNote: "Bu ayarları Ofis Sahibi düzenleyebilir",
    team: "Ekip",
    permissionSettings: "Ofis yetki ayarları",
    branches: "Şubeler",
    notifications: "Bildirim tercihleri",
    settings: "Ayarlar",
    manage: "YÖNETİM",
    more: "Diğer",
    menu: "Menüyü aç",
    close: "Kapat",
    logout: "Çıkış",
    office: "Ofis",
    searchLabel: "Ara",
    searchPlaceholder: "Portföy, kişi, talep ara (en az 3 karakter)",
    denied: "Bu sekmeye erişiminiz yok.",
    greeting: { morning: "Günaydın", afternoon: "İyi günler", evening: "İyi akşamlar" },
    officeOf: "{name} ofisi",
    roles: {
      owner: "Ofis Sahibi",
      manager: "Yönetici",
      office_manager: "Ofis Yöneticisi",
      agent: "Danışman",
    },
    newPortfolio: "Yeni portföy",
    newPortfolioHint: "Hızlı / Manuel / Sesli",
    newContact: "Yeni kişi",
    newContactHint: "1 adım",
    newDemand: "Yeni talep",
    newDemandHint: "1 adım",
    appointment: "Randevu",
    appointmentHint: "Takvime ekle",
    activePortfolios: "Aktif portföy",
    pending: "Onay bekleyen",
    pendingWork: "Bekleyen işler: {count}",
    newMatches: "Yeni eşleşme",
    monthClosings: "Bu ay kapanış",
    review: "İncele",
    last7: "son 7 gün",
    closings: "kapanış",
    thisMonth: "bu ay",
    pendingTitle: "Onay bekleyen portföyler",
    noPending: "Onay bekleyen portföy yok.",
    todayTitle: "Bugünkü randevular",
    noAppointments: "Bugünkü randevu yok.",
    notificationsTitle: "Bildirimler",
    noNotifications: "Bildirim yok.",
    allNotifications: "Tüm bildirimler",
    branchesEmpty: "Şube yok.",
    addBroker: "Broker ekle",
    addAgent: "Agent ekle",
    firstName: "Ad",
    lastName: "Soyad",
    email: "E-posta",
    phone: "Telefon",
    add: "Ekle",
    saved: "Kaydedildi.",
    savedError: "Kayıt tamamlanamadı.",
    save: "Kaydet",
    tabGeneral: "Genel",
    tabRules: "Kurallar",
    tabBranches: "Şubeler",
    tabIntegrations: "Entegrasyonlar",
    officeName: "Ofis adı",
    officePhone: "Telefon",
    officeAddress: "Adres",
    officeStore: "Sahibinden mağaza bağlantısı",
    officeTtbs: "TTBS yetki belge no",
    logoNote: "Logo ve marka rengini Startkey yönetimi belirler.",
    ttbsRequired: "TTBS yetki belge numarası zorunludur.",
    officeNameRequired: "Ofis adı zorunludur.",
    officeAddressRequired: "Adres zorunludur.",
    ruleOwnerApproval: "Portföy yayını için sahip onayı gerekir",
    ruleClosing: "Kapanış doğrulaması gerekir",
    ruleEarnings: "Yöneticiler hakedişi görebilir",
    teamRole: "Rol",
    teamBranch: "Şube",
    branchName: "Şube adı",
    teamLicence: "TTBS no",
    teamMyk: "MYK no",
    duplicateEmail: "Bu e-posta ekipte zaten var.",
    removeMember: "Çıkar",
    bulkRate: "Toplu oran",
    bulkRateLabel: "Oran",
    rateRequired: "Oran girin",
    approvalSent: "Onaya gönderildi",
    fieldRequired: "Bu alan zorunludur.",
    record: "Kayıt",
    summaryColumn: "Özet",
    manual: {
      title: "Yeni Portföy",
      prompt: "Nasıl başlamak istersiniz?",
      detailed: "Detaylı Manuel Portföy",
      detailedHint: "Bilgileri adım adım girin",
      voice: "Sesli Giriş",
      voiceHint: "Konuşarak taslak oluşturun",
      quick: "Hızlı Yayın Onayı",
      quickHint: "Sadece zorunlu evrakları gönderin. Geçici başlık portföy numarasıdır; evrak onayından sonra Sahibinden başlık, fiyat, görseller ve detayları üzerine yazar.",
      quickToast: "Hızlı yayın onayı açıldı.",
      soon: "Yakında",
      sahibinden: "Sahibinden linkiyle",
      sahibindenHint: "İlan linkini yapıştırın, form dolsun",
      step1: "Bilgi & Kişi",
      step2: "Görsel ve Medya",
      owner: "Mülk sahibi",
      ownerSearch: "Ad veya telefon",
      newPerson: "Yeni Kişi",
      personSaved: "Kişi kaydedildi.",
      category: "Kategori",
      categorySearch: "Kategori ara",
      categoryEmpty: "Kategori bulunamadı",
      categoryChange: "Değiştir",
      categoryKeep: "Vazgeç",
      sale: "Satılık",
      rent: "Kiralık",
      price: "Fiyat",
      city: "İl",
      district: "İlçe",
      neighborhood: "Mahalle",
      saveDraft: "Taslak Olarak Kaydet",
      draftSaved: "Taslak kaydedildi.",
      next: "İleri: Görsel ve Medya",
      missing: "Eksik alanları tamamlayın.",
      priceInvalid: "Fiyat girin.",
      back: "Geri",
      backToast: "Bilgi adımına dönüldü.",
      listingTitle: "Başlık",
      finish: "Kaydet ve devam et",
      saved: "Portföy kaydedildi.",
      uploaded: "Dosya eklendi.",
      upload: "Dosya yükle",
      emailInvalid: "Geçerli bir e-posta girin.",
      choices: "Seçenekler",
    },
    quickPublish: {
      title: "Hızlı Yayın Onayı",
      lead: "Sadece zorunlu evrakları gönderin. Geçici başlık portföy numarasıdır; evrak onayından sonra Sahibinden başlık, fiyat, görseller ve detayları üzerine yazar.",
      section: "Yetki Belgesi / EİDS",
      empty: "Bu ofis için tanımlı aktivasyon kuralı yok. Onaya gönderebilirsiniz.",
      exempt: "Onay yetkiniz var. Zorunlu evraklar bu gönderimde atlanabilir.",
      submit: "Yayın Onayına Gönder",
      confirmTitle: "Emin misiniz?",
      confirmBody: "Evraklar yayın onayına gönderilir.",
      confirmToast: "Gönderim için onay bekleniyor.",
      cancel: "Vazgeç",
      cancelToast: "Gönderim iptal edildi.",
      missing: "Zorunlu evrakları tamamlayın.",
      pending: "Evraklar yayın onayına iletildi.",
      saved: "Evraklar kaydedildi. Onaydan sonra Sahibinden ilan kodunu girebilirsiniz.",
      failed: "Gönderim tamamlanamadı.",
      type: "Tür",
      currency: "Para birimi",
      typeEmpty: "Seçilmedi",
      draftHint: "Bu kayıt hızlı yayın taslağıdır. Onaydan sonra Sahibinden ilan kodu ile başlık, fiyat ve görseller dolar.",
    },
    listings: {
      mine: "Portföylerim",
      all: "Tümü",
      tabs: { all: "Tümü", active: "Aktif", pending: "Onay bekleyen", waiting: "İşlem bekleyen", draft: "Potansiyel", revision: "Düzeltme", closed: "Kapatıldı" },
      prev: "Önceki",
      next: "Sonraki",
      pageOf: "Sayfa {page} / {total}",
      range: "{from}–{to} / {total} kayıt",
      pagerLabel: "Sayfalar",
      loadFailed: "Liste alınamadı.",
      empty: "Bu durumda portföy yok.",
      approve: "Onayla",
      requestRevision: "Düzeltme iste",
      search: "Başlık, no, mahalle",
      category: "Kategori",
      consultant: "Danışman",
      price: "Fiyat",
      priceHigh: "Fiyat (yüksek)",
      priceLow: "Fiyat (düşük)",
      allCategories: "Kategori",
      allConsultants: "Danışman",
      note: "Not",
      noteRequired: "Not en az 5 karakter olmalıdır.",
      revisionTitle: "Düzeltme iste",
      send: "Gönder",
      cancel: "Vazgeç",
      approved: "Portföy aktif sekmesine alındı.",
      revisionSent: "Düzeltme istendi.",
      create: "Yeni",
      priceMonth: "/ay",
      portfolioColumn: "Portföy",
      priceColumn: "Fiyat",
      consultantColumn: "Danışman",
      statusColumn: "Durum",
    },
  },
  en: {
    summary: "Summary",
    portfolios: "Portfolios",
    portfolioShort: "Portfolio",
    contacts: "Contacts",
    demands: "Demands",
    matches: "Matches",
    calendar: "Event calendar",
    tasks: "Tasks",
    meetings: "Meetings",
    activities: "Completed activities",
    projects: "Projeler",
    additionalServices: "Ek Hizmetler",
    presentations: "Portföy TV Sunumu",
    portfolioTasks: "Portföy Görevleri",
    reports: "Reports",
    reportsAndEarnings: "Reports",
    performance: "My performance",
    earnings: "Earnings",
    myEarnings: "My earnings",
    collaborations: "Collaborations",
    turnoverInvoice: "Turnover invoice",
    dues: "Dues",
    collaborationIn: "Incoming",
    collaborationOut: "Outgoing",
    summaryClosed: "This card is closed for your role.",
    lease: "Lease calendar",
    leaseDescription: "A notification is sent 90, 60 and 30 days before the rent anniversary of a leased portfolio.",
    leaseEmpty: "Records appear here when you have a leased portfolio.",
    officeSettings: "Office settings",
    officeSettingsOwnerNote: "The office owner can edit these settings",
    team: "Team",
    permissionSettings: "Office permissions",
    branches: "Branches",
    notifications: "Notification preferences",
    settings: "Settings",
    manage: "MANAGEMENT",
    more: "More",
    menu: "Open menu",
    close: "Close",
    logout: "Log out",
    office: "Office",
    searchLabel: "Search",
    searchPlaceholder: "Search portfolio, contact or demand (at least 3 characters)",
    denied: "You do not have access to this section.",
    greeting: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" },
    officeOf: "{name} office",
    roles: {
      owner: "Office owner",
      manager: "Manager",
      office_manager: "Office manager",
      agent: "Consultant",
    },
    newPortfolio: "New portfolio",
    newPortfolioHint: "Quick / Manual / Voice",
    newContact: "New contact",
    newContactHint: "1 step",
    newDemand: "New demand",
    newDemandHint: "1 step",
    appointment: "Appointment",
    appointmentHint: "Add to calendar",
    activePortfolios: "Active portfolios",
    pending: "Pending approval",
    pendingWork: "Pending work: {count}",
    newMatches: "New matches",
    monthClosings: "Closings this month",
    review: "Review",
    last7: "last 7 days",
    closings: "closings",
    thisMonth: "this month",
    pendingTitle: "Portfolios pending approval",
    noPending: "No portfolio is waiting for approval.",
    todayTitle: "Today's appointments",
    noAppointments: "No appointments today.",
    notificationsTitle: "Notifications",
    noNotifications: "No notifications.",
    allNotifications: "All notifications",
    branchesEmpty: "No branches.",
    addBroker: "Add broker",
    addAgent: "Add agent",
    firstName: "First name",
    lastName: "Last name",
    email: "Email",
    phone: "Phone",
    add: "Add",
    saved: "Saved.",
    savedError: "The record could not be saved.",
    save: "Save",
    tabGeneral: "General",
    tabRules: "Rules",
    tabBranches: "Branches",
    tabIntegrations: "Integrations",
    officeName: "Office name",
    officePhone: "Phone",
    officeAddress: "Address",
    officeStore: "Sahibinden store link",
    officeTtbs: "TTBS licence no",
    logoNote: "Startkey management sets the logo and brand colour.",
    ttbsRequired: "The TTBS licence number is required.",
    officeNameRequired: "Office name is required.",
    officeAddressRequired: "Address is required.",
    ruleOwnerApproval: "Owner approval is required before a portfolio is published",
    ruleClosing: "Closing verification is required",
    ruleEarnings: "Managers can view earnings",
    teamRole: "Role",
    teamBranch: "Branch",
    branchName: "Branch name",
    teamLicence: "TTBS no",
    teamMyk: "MYK no",
    duplicateEmail: "This email is already on the team.",
    removeMember: "Remove",
    bulkRate: "Bulk rate",
    bulkRateLabel: "Rate",
    rateRequired: "Enter a rate",
    approvalSent: "Sent for approval",
    fieldRequired: "This field is required.",
    record: "Record",
    summaryColumn: "Summary",
    manual: {
      title: "New portfolio",
      prompt: "How do you want to start?",
      detailed: "Detailed manual portfolio",
      detailedHint: "Enter the details step by step",
      voice: "Voice entry",
      voiceHint: "Create a draft by speaking",
      quick: "Quick publish approval",
      quickHint: "Send only the required documents. The temporary title is the portfolio number; after document approval, Sahibinden overwrites the title, price, images and details.",
      quickToast: "Quick publish approval opened.",
      soon: "Soon",
      sahibinden: "With a Sahibinden link",
      sahibindenHint: "Paste the listing link to fill the form",
      step1: "Details & contact",
      step2: "Images and media",
      owner: "Property owner",
      ownerSearch: "Name or phone",
      newPerson: "New contact",
      personSaved: "Contact saved.",
      category: "Category",
      categorySearch: "Search categories",
      categoryEmpty: "No category found",
      categoryChange: "Change",
      categoryKeep: "Cancel",
      sale: "For sale",
      rent: "For rent",
      price: "Price",
      city: "City",
      district: "District",
      neighborhood: "Neighbourhood",
      saveDraft: "Save as draft",
      draftSaved: "Draft saved.",
      next: "Next: images and media",
      missing: "Complete the required fields.",
      priceInvalid: "Enter a price.",
      back: "Back",
      backToast: "Returned to the details step.",
      listingTitle: "Title",
      finish: "Save and continue",
      saved: "Portfolio saved.",
      uploaded: "File added.",
      upload: "Upload file",
      emailInvalid: "Enter a valid email.",
      choices: "Options",
    },
    quickPublish: {
      title: "Quick publish approval",
      lead: "Send only the required documents. The temporary title is the portfolio number; after document approval, Sahibinden overwrites the title, price, images and details.",
      section: "Authority document / EİDS",
      empty: "This office has no activation rules. You can send it for approval.",
      exempt: "You can approve activations, so required documents may be skipped.",
      submit: "Send for publish approval",
      confirmTitle: "Are you sure?",
      confirmBody: "The documents will be sent for publish approval.",
      confirmToast: "Waiting for your confirmation.",
      cancel: "Cancel",
      cancelToast: "Sending was cancelled.",
      missing: "Complete the required documents.",
      pending: "The documents were sent to the publish approver.",
      saved: "The documents were saved. After approval you can enter the Sahibinden listing code.",
      failed: "The documents could not be sent.",
      type: "Type",
      currency: "Currency",
      typeEmpty: "Not selected",
      draftHint: "This is a quick-publish draft. After approval, the Sahibinden listing code fills in the title, price and images.",
    },
    listings: {
      mine: "My portfolios",
      all: "All",
      tabs: { all: "All", active: "Active", pending: "Pending approval", waiting: "Awaiting action", draft: "Prospect", revision: "Revision", closed: "Closed" },
      prev: "Previous",
      next: "Next",
      pageOf: "Page {page} / {total}",
      range: "{from}–{to} of {total} records",
      pagerLabel: "Pages",
      loadFailed: "The list could not be loaded.",
      empty: "No portfolios in this status.",
      approve: "Approve",
      requestRevision: "Request revision",
      search: "Title, no, neighbourhood",
      category: "Category",
      consultant: "Consultant",
      price: "Price",
      priceHigh: "Price (high)",
      priceLow: "Price (low)",
      allCategories: "Category",
      allConsultants: "Consultant",
      note: "Note",
      noteRequired: "The note must be at least 5 characters.",
      revisionTitle: "Request revision",
      send: "Send",
      cancel: "Cancel",
      approved: "The portfolio moved to Active.",
      revisionSent: "Revision requested.",
      create: "New",
      priceMonth: "/mo",
      portfolioColumn: "Portfolio",
      priceColumn: "Price",
      consultantColumn: "Consultant",
      statusColumn: "Status",
    },
  },
  de: {
    summary: "Übersicht",
    portfolios: "Portfolios",
    portfolioShort: "Portfolio",
    contacts: "Kontakte",
    demands: "Anfragen",
    matches: "Treffer",
    calendar: "Aktivitätskalender",
    tasks: "Aufgaben",
    meetings: "Gespräche",
    activities: "Abgeschlossene Aktivitäten",
    projects: "Projeler",
    additionalServices: "Ek Hizmetler",
    presentations: "Portföy TV Sunumu",
    portfolioTasks: "Portföy Görevleri",
    reports: "Berichte",
    reportsAndEarnings: "Berichte",
    performance: "Meine Leistung",
    earnings: "Provision",
    myEarnings: "Meine Provision",
    collaborations: "Zusammenarbeit",
    turnoverInvoice: "Umsatzrechnung",
    dues: "Beiträge",
    collaborationIn: "Eingehend",
    collaborationOut: "Ausgehend",
    summaryClosed: "Diese Karte ist für Ihre Rolle geschlossen.",
    lease: "Mietkalender",
    leaseDescription: "90, 60 und 30 Tage vor dem Mietjubiläum eines vermieteten Portfolios wird eine Benachrichtigung gesendet.",
    leaseEmpty: "Einträge erscheinen hier, sobald ein vermietetes Portfolio vorliegt.",
    officeSettings: "Büroeinstellungen",
    officeSettingsOwnerNote: "Diese Einstellungen kann der Büroinhaber bearbeiten",
    team: "Team",
    permissionSettings: "Büroberechtigungen",
    branches: "Filialen",
    notifications: "Benachrichtigungen",
    settings: "Einstellungen",
    manage: "VERWALTUNG",
    more: "Mehr",
    menu: "Menü öffnen",
    close: "Schließen",
    logout: "Abmelden",
    office: "Büro",
    searchLabel: "Suche",
    searchPlaceholder: "Portfolio, Kontakt oder Anfrage suchen (mindestens 3 Zeichen)",
    denied: "Sie haben keinen Zugriff auf diesen Bereich.",
    greeting: { morning: "Guten Morgen", afternoon: "Guten Tag", evening: "Guten Abend" },
    officeOf: "Büro {name}",
    roles: {
      owner: "Büroinhaber",
      manager: "Verwalter",
      office_manager: "Büroleiter",
      agent: "Berater",
    },
    newPortfolio: "Neues Portfolio",
    newPortfolioHint: "Schnell / Manuell / Sprache",
    newContact: "Neuer Kontakt",
    newContactHint: "1 Schritt",
    newDemand: "Neue Anfrage",
    newDemandHint: "1 Schritt",
    appointment: "Termin",
    appointmentHint: "Zum Kalender",
    activePortfolios: "Aktive Portfolios",
    pending: "Freigabe offen",
    pendingWork: "Offene Aufgaben: {count}",
    newMatches: "Neue Treffer",
    monthClosings: "Abschlüsse in diesem Monat",
    review: "Prüfen",
    last7: "letzte 7 Tage",
    closings: "Abschlüsse",
    thisMonth: "diesen Monat",
    pendingTitle: "Portfolios mit offener Freigabe",
    noPending: "Kein Portfolio wartet auf Freigabe.",
    todayTitle: "Heutige Termine",
    noAppointments: "Heute keine Termine.",
    notificationsTitle: "Benachrichtigungen",
    noNotifications: "Keine Benachrichtigungen.",
    allNotifications: "Alle Benachrichtigungen",
    branchesEmpty: "Keine Filialen.",
    addBroker: "Broker hinzufügen",
    addAgent: "Berater hinzufügen",
    firstName: "Vorname",
    lastName: "Nachname",
    email: "E-Mail",
    phone: "Telefon",
    add: "Hinzufügen",
    saved: "Gespeichert.",
    savedError: "Der Eintrag konnte nicht gespeichert werden.",
    save: "Speichern",
    tabGeneral: "Allgemein",
    tabRules: "Regeln",
    tabBranches: "Filialen",
    tabIntegrations: "Integrationen",
    officeName: "Büroname",
    officePhone: "Telefon",
    officeAddress: "Adresse",
    officeStore: "Sahibinden-Shop-Link",
    officeTtbs: "TTBS-Berechtigungsnr.",
    logoNote: "Logo und Markenfarbe legt die Startkey-Verwaltung fest.",
    ttbsRequired: "Die TTBS-Berechtigungsnummer ist erforderlich.",
    officeNameRequired: "Der Büroname ist erforderlich.",
    officeAddressRequired: "Die Adresse ist erforderlich.",
    ruleOwnerApproval: "Vor der Veröffentlichung ist die Freigabe des Inhabers nötig",
    ruleClosing: "Abschlussprüfung ist nötig",
    ruleEarnings: "Verwalter können die Provision sehen",
    teamRole: "Rolle",
    teamBranch: "Filiale",
    branchName: "Filialname",
    teamLicence: "TTBS-Nr.",
    teamMyk: "MYK-Nr.",
    duplicateEmail: "Diese E-Mail ist im Team bereits vorhanden.",
    removeMember: "Entfernen",
    bulkRate: "Sammelsatz",
    bulkRateLabel: "Satz",
    rateRequired: "Satz eingeben",
    approvalSent: "Zur Freigabe gesendet",
    fieldRequired: "Dieses Feld ist erforderlich.",
    record: "Eintrag",
    summaryColumn: "Überblick",
    manual: {
      title: "Neues Portfolio",
      prompt: "Wie möchten Sie beginnen?",
      detailed: "Ausführliches manuelles Portfolio",
      detailedHint: "Angaben Schritt für Schritt eingeben",
      voice: "Spracheingabe",
      voiceHint: "Entwurf durch Sprechen erstellen",
      quick: "Schnelle Veröffentlichungsfreigabe",
      quickHint: "Senden Sie nur die Pflichtunterlagen. Der vorläufige Titel ist die Portfolionummer; nach der Freigabe überschreibt Sahibinden Titel, Preis, Bilder und Details.",
      quickToast: "Schnelle Veröffentlichungsfreigabe geöffnet.",
      soon: "Demnächst",
      sahibinden: "Mit Sahibinden-Link",
      sahibindenHint: "Link einfügen und Formular ausfüllen",
      step1: "Angaben & Kontakt",
      step2: "Bilder und Medien",
      owner: "Eigentümer",
      ownerSearch: "Name oder Telefon",
      newPerson: "Neue Person",
      personSaved: "Kontakt gespeichert.",
      category: "Kategorie",
      categorySearch: "Kategorie suchen",
      categoryEmpty: "Keine Kategorie gefunden",
      categoryChange: "Ändern",
      categoryKeep: "Abbrechen",
      sale: "Kauf",
      rent: "Miete",
      price: "Preis",
      city: "Stadt",
      district: "Bezirk",
      neighborhood: "Viertel",
      saveDraft: "Als Entwurf speichern",
      draftSaved: "Entwurf gespeichert.",
      next: "Weiter: Bilder und Medien",
      missing: "Füllen Sie die Pflichtfelder aus.",
      priceInvalid: "Geben Sie einen Preis ein.",
      back: "Zurück",
      backToast: "Zurück zu den Angaben.",
      listingTitle: "Titel",
      finish: "Speichern und weiter",
      saved: "Portfolio gespeichert.",
      uploaded: "Datei hinzugefügt.",
      upload: "Datei hochladen",
      emailInvalid: "Geben Sie eine gültige E-Mail ein.",
      choices: "Optionen",
    },
    quickPublish: {
      title: "Schnelle Veröffentlichungsfreigabe",
      lead: "Senden Sie nur die Pflichtunterlagen. Der vorläufige Titel ist die Portfolionummer; nach der Freigabe überschreibt Sahibinden Titel, Preis, Bilder und Details.",
      section: "Berechtigungsnachweis / EİDS",
      empty: "Für dieses Büro sind keine Aktivierungsregeln hinterlegt. Sie können zur Freigabe senden.",
      exempt: "Sie dürfen Freigaben erteilen, daher können Pflichtunterlagen ausgelassen werden.",
      submit: "Zur Veröffentlichungsfreigabe senden",
      confirmTitle: "Sind Sie sicher?",
      confirmBody: "Die Unterlagen werden zur Veröffentlichungsfreigabe gesendet.",
      confirmToast: "Wartet auf Ihre Bestätigung.",
      cancel: "Abbrechen",
      cancelToast: "Senden abgebrochen.",
      missing: "Pflichtunterlagen vervollständigen.",
      pending: "Die Unterlagen wurden an die Freigabe gesendet.",
      saved: "Die Unterlagen wurden gespeichert. Nach der Freigabe können Sie den Sahibinden-Inseratscode eingeben.",
      failed: "Senden fehlgeschlagen.",
      type: "Art",
      currency: "Währung",
      typeEmpty: "Nicht gewählt",
      draftHint: "Dies ist ein Schnellveröffentlichungsentwurf. Nach der Freigabe füllt der Sahibinden-Inseratscode Titel, Preis und Bilder.",
    },
    listings: {
      mine: "Meine Portfolios",
      all: "Alle",
      tabs: { all: "Alle", active: "Aktiv", pending: "Freigabe offen", waiting: "Vorgang offen", draft: "Potenziell", revision: "Korrektur", closed: "Geschlossen" },
      prev: "Zurück",
      next: "Weiter",
      pageOf: "Seite {page} / {total}",
      range: "{from}–{to} von {total} Einträgen",
      pagerLabel: "Seiten",
      loadFailed: "Die Liste konnte nicht geladen werden.",
      empty: "In diesem Status gibt es kein Portfolio.",
      approve: "Freigeben",
      requestRevision: "Korrektur anfordern",
      search: "Titel, Nr., Viertel",
      category: "Kategorie",
      consultant: "Berater",
      price: "Preis",
      priceHigh: "Preis (hoch)",
      priceLow: "Preis (niedrig)",
      allCategories: "Kategorie",
      allConsultants: "Berater",
      note: "Notiz",
      noteRequired: "Die Notiz muss mindestens 5 Zeichen haben.",
      revisionTitle: "Korrektur anfordern",
      send: "Senden",
      cancel: "Abbrechen",
      approved: "Das Portfolio liegt jetzt unter Aktiv.",
      revisionSent: "Korrektur wurde angefordert.",
      create: "Neu",
      priceMonth: "/Mon.",
      portfolioColumn: "Portfolio",
      priceColumn: "Preis",
      consultantColumn: "Berater",
      statusColumn: "Status",
    },
  },
};
