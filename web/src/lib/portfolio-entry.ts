import type { Locale } from "./locales.ts";
import type { ManualDraftInput } from "./manual-listing.ts";
import type { PortfolioImportDraft } from "./sahibinden-listing.ts";

export type IntakeOrder = "approve_then_import" | "import_then_prospect";

export const VOICE_DRAFT_KEY = "sk-2338-voice-draft";
export const IMPORT_DRAFT_KEY = "sk-2338-import-draft";

export function listingFirst(order: unknown): boolean {
  return order === "import_then_prospect";
}

export function intakeOrderOf(value: unknown): IntakeOrder {
  return listingFirst(value) ? "import_then_prospect" : "approve_then_import";
}

export type AttributeMap = Record<number, string>;

export type EntryDraft = PortfolioImportDraft & {
  attributes: AttributeMap;
};

export function emptyEntryDraft(): EntryDraft {
  return {
    title: "",
    contactId: "",
    categoryId: "",
    type: "sale",
    price: "",
    cityId: "",
    districtId: "",
    neighborhoodId: "",
    attributes: {},
  };
}

export function withAttributes(draft: PortfolioImportDraft | EntryDraft | null | undefined, attributes?: AttributeMap): EntryDraft {
  const base = draft ?? emptyEntryDraft();
  const fromBase: AttributeMap = {};
  if ("attributes" in base && base.attributes && typeof base.attributes === "object") {
    for (const [key, value] of Object.entries(base.attributes)) {
      const id = Number(key);
      if (Number.isInteger(id) && id > 0 && typeof value === "string") {
        fromBase[id] = value;
      }
    }
  }
  return {
    ...emptyEntryDraft(),
    title: base.title ?? "",
    contactId: base.contactId ?? "",
    categoryId: base.categoryId ?? "",
    type: base.type === "rent" ? "rent" : "sale",
    price: base.price ?? "",
    cityId: base.cityId ?? "",
    districtId: base.districtId ?? "",
    neighborhoodId: base.neighborhoodId ?? "",
    attributes: { ...fromBase, ...(attributes ?? {}) },
  };
}

/** Read attribute values from an import payload without remapping labels — consume whatever came back. */
export function importAttributesFromPayload(payload: unknown): AttributeMap {
  const root = record(payload) ?? {};
  const data = record(root.data) ?? root;
  const source = record(data.portfolio) ?? record(data.listing) ?? record(data.fields) ?? data;
  const out: AttributeMap = {};
  const list = source.attributes ?? data.attributes ?? root.attributes;
  if (Array.isArray(list)) {
    for (const row of list) {
      const item = record(row);
      if (!item) continue;
      const id = Number(item.definition_id ?? item.id ?? item.attribute_id);
      if (!Number.isInteger(id) || id <= 0) continue;
      const value = item.value;
      if (value == null || value === "") continue;
      out[id] = Array.isArray(value) ? value.map(String).join(";") : String(value);
    }
  } else {
    const map = record(list);
    if (map) {
      for (const [key, value] of Object.entries(map)) {
        const id = Number(key);
        if (!Number.isInteger(id) || id <= 0 || value == null || value === "") continue;
        out[id] = Array.isArray(value) ? value.map(String).join(";") : String(value);
      }
    }
  }
  return out;
}

export type VoiceResolved = {
  contact_id?: unknown;
  category_id?: unknown;
  city_id?: unknown;
  district_id?: unknown;
  neighborhood_id?: unknown;
  price?: unknown;
  type?: unknown;
  title?: unknown;
  attributes?: unknown;
};

export function voiceResolvedToDraft(resolved: VoiceResolved | Record<string, unknown> | null | undefined): EntryDraft {
  const source = resolved ?? {};
  const typeRaw = String(source.type ?? "").toLocaleLowerCase("tr");
  const attributes = importAttributesFromPayload({ attributes: source.attributes });
  const price = source.price;
  return {
    title: typeof source.title === "string" ? source.title : "",
    contactId: idString(source.contact_id),
    categoryId: idString(source.category_id),
    type: typeRaw === "rent" || typeRaw === "kiralık" || typeRaw === "kiralik" ? "rent" : "sale",
    price: price == null || price === "" ? "" : String(price),
    cityId: idString(source.city_id),
    districtId: idString(source.district_id),
    neighborhoodId: idString(source.neighborhood_id),
    attributes,
  };
}

export function voiceDraftComplete(draft: ManualDraftInput): boolean {
  return Boolean(
    positiveId(draft.contactId)
    && positiveId(draft.categoryId)
    && positiveId(draft.cityId)
    && positiveId(draft.districtId)
    && positiveId(draft.neighborhoodId)
    && Number(draft.price) > 0,
  );
}

export function requiredAtActive(definition: Record<string, unknown>, type: string): boolean {
  const sale = Array.isArray(definition.required_stages_sale) ? definition.required_stages_sale.map(String) : [];
  const rent = Array.isArray(definition.required_stages_rent) ? definition.required_stages_rent.map(String) : [];
  if (sale.length > 0 || rent.length > 0) {
    return (type === "rent" ? rent : sale).includes("active");
  }
  const stages = Array.isArray(definition.required_stages) ? definition.required_stages.map(String) : [];
  if (stages.length > 0) {
    return stages.includes("active");
  }
  return definition.is_required === true;
}

export function choiceList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String).filter((item) => item !== "");
  }
  if (typeof value !== "string" || value === "") {
    return [];
  }
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map(String);
      }
    } catch {
      return [];
    }
  }
  return value.split(";").map((item) => item.trim()).filter((item) => item !== "");
}

export function storedAttribute(portfolio: Record<string, unknown>, definitionId: number): string {
  if (!Array.isArray(portfolio.attributes)) {
    return "";
  }
  for (const attribute of portfolio.attributes) {
    if (isRecord(attribute) && Number(attribute.definition_id) === definitionId && attribute.value != null) {
      return String(attribute.value);
    }
  }
  return "";
}

export const ENTRY_COPY: Record<Locale, {
  recommended: string;
  sahibindenCard: string;
  sahibindenHint: string;
  sahibindenHintFirst: string;
  quickHintFirst: string;
  importCard: string;
  importHint: string;
  activateTitle: string;
  activateLead: string;
  goActivate: string;
  goLive: string;
  goLiveToast: string;
  activateConfirmTitle: string;
  activateConfirmBody: string;
  publishTitle: string;
  publishLead: string;
  publishSubmit: string;
  publishConfirmTitle: string;
  publishConfirmBody: string;
  publishToast: string;
  awaitingPublish: string;
  publishedLabel: string;
  photosHint: string;
  addPhotos: string;
  uploaded: string;
  existingPhotos: string;
  voiceToForm: string;
  voiceSaved: string;
  mediaStep: string;
  infoStep: string;
}> = {
  tr: {
    recommended: "Önerilen",
    sahibindenCard: "Sahibinden’den doldur",
    sahibindenHint: "Link veya ilan no; dönen alanlar forma yazılır. Eksik kalırsa sihirbazda tamamlanır.",
    sahibindenHintFirst: "Önce ilanı potansiyele alın. Yayına almak için sonra onay istenir.",
    quickHintFirst: "Sadece zorunlu evrakları gönderin. Onaydan sonra Sahibinden kodu ile ilan dolar.",
    importCard: "Dış kaynaktan doldur",
    importHint: "Şimdilik Sahibinden linki veya ilan numarası. Alanlar forma yazılır; eksik kalan sihirbazda tamamlanır.",
    activateTitle: "Aktife al",
    activateLead: "Evrak ve EİDS bitiş tarihini girin. Tarih sizin girdiğiniz gündür; 90 gün eklenmez.",
    goActivate: "Aktife al",
    goLive: "Aktife al",
    goLiveToast: "Portföy aktife alındı.",
    activateConfirmTitle: "Aktife alınsın mı?",
    activateConfirmBody: "Evraklar aktivasyon kaydına iletilir. Bu adım ilanı yayına göndermez.",
    publishTitle: "Yayına gönder",
    publishLead: "İlan, franchise admin onayından sonra sitede görünür.",
    publishSubmit: "Yayına gönder",
    publishConfirmTitle: "Franchise admin onayı için yayına gönderilsin mi?",
    publishConfirmBody: "Onaydan sonra ilan yayına çıkar. Evrak bu adımda yeniden istenmez.",
    publishToast: "Yayın isteği gönderildi, franchise admin onayı bekleniyor.",
    awaitingPublish: "Onay bekleniyor",
    publishedLabel: "Yayında",
    photosHint: "Görselleri buraya ekleyin. Sahibinden’den gelenler varsa listelenir.",
    addPhotos: "Görsel ekle",
    uploaded: "Görseller yüklendi.",
    existingPhotos: "Kayıtlı görseller",
    voiceToForm: "Taslak forma aktarıldı. Eksik alanları tamamlayın.",
    voiceSaved: "Taslak kaydedildi.",
    mediaStep: "Görsel ve Medya",
    infoStep: "Bilgi, konum, özellikler",
  },
  en: {
    recommended: "Recommended",
    sahibindenCard: "Fill from Sahibinden",
    sahibindenHint: "Paste a link or listing number. Returned fields fill the form; complete anything missing in the wizard.",
    sahibindenHintFirst: "The listing is saved as a prospect first. Ask for publish approval later.",
    quickHintFirst: "Send only the required papers. After approval, a Sahibinden code fills the listing.",
    importCard: "Fill from an external source",
    importHint: "Sahibinden only for now. Paste a link or listing number. Complete anything missing in the wizard.",
    activateTitle: "Activate",
    activateLead: "Enter the papers and the EİDS end date you were given. No 90-day date is filled in.",
    goActivate: "Activate",
    goLive: "Activate",
    goLiveToast: "The portfolio is now active.",
    activateConfirmTitle: "Activate this portfolio?",
    activateConfirmBody: "The papers go with activation. This step does not send the listing to publish.",
    publishTitle: "Send to publish",
    publishLead: "The listing goes live only after franchise admin approval.",
    publishSubmit: "Send to publish",
    publishConfirmTitle: "Send for franchise admin approval to publish?",
    publishConfirmBody: "Approval publishes the listing. Papers are not sent again here.",
    publishToast: "Publish request sent. Waiting for franchise admin approval.",
    awaitingPublish: "Waiting for approval",
    publishedLabel: "Published",
    photosHint: "Add photos here. Any photos already imported are listed.",
    addPhotos: "Add photos",
    uploaded: "Photos uploaded.",
    existingPhotos: "Saved photos",
    voiceToForm: "The draft was copied into the form. Complete the missing fields.",
    voiceSaved: "Draft saved.",
    mediaStep: "Photos and media",
    infoStep: "Details, location, attributes",
  },
  de: {
    recommended: "Empfohlen",
    sahibindenCard: "Von Sahibinden übernehmen",
    sahibindenHint: "Link oder Anzeigennummer. Zurückgegebene Felder füllen das Formular; Rest im Assistenten.",
    sahibindenHintFirst: "Zuerst als Potenzial speichern. Die Freigabe kommt danach.",
    quickHintFirst: "Nur Pflichtunterlagen senden. Nach der Freigabe füllt der Sahibinden-Code die Anzeige.",
    importCard: "Aus externer Quelle übernehmen",
    importHint: "Derzeit nur Sahibinden. Link oder Anzeigennummer. Rest im Assistenten ergänzen.",
    activateTitle: "Aktivieren",
    activateLead: "Unterlagen und das eingegebene EİDS-Enddatum. Es wird kein 90-Tage-Datum gesetzt.",
    goActivate: "Aktivieren",
    goLive: "Aktivieren",
    goLiveToast: "Das Portfolio ist jetzt aktiv.",
    activateConfirmTitle: "Portfolio aktivieren?",
    activateConfirmBody: "Die Unterlagen gehen mit der Aktivierung. Dieser Schritt sendet die Anzeige nicht zur Veröffentlichung.",
    publishTitle: "Zur Veröffentlichung senden",
    publishLead: "Die Anzeige erscheint erst nach Freigabe durch die Franchise-Verwaltung.",
    publishSubmit: "Zur Veröffentlichung senden",
    publishConfirmTitle: "Zur Freigabe der Franchise-Verwaltung senden?",
    publishConfirmBody: "Die Freigabe veröffentlicht die Anzeige. Unterlagen werden hier nicht erneut gesendet.",
    publishToast: "Veröffentlichungsanfrage gesendet. Die Franchise-Verwaltung muss noch freigeben.",
    awaitingPublish: "Freigabe ausstehend",
    publishedLabel: "Veröffentlicht",
    photosHint: "Fotos hier hinzufügen. Bereits importierte Fotos werden angezeigt.",
    addPhotos: "Fotos hinzufügen",
    uploaded: "Fotos hochgeladen.",
    existingPhotos: "Gespeicherte Fotos",
    voiceToForm: "Entwurf ins Formular übernommen. Bitte fehlende Felder ergänzen.",
    voiceSaved: "Entwurf gespeichert.",
    mediaStep: "Fotos und Medien",
    infoStep: "Daten, Lage, Merkmale",
  },
};

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return record(value) !== null;
}

function idString(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return String(Math.trunc(value));
  }
  if (typeof value === "string" && /^[1-9]\d*$/.test(value.trim())) {
    return value.trim();
  }
  return "";
}

function positiveId(value: string): boolean {
  return /^[1-9]\d*$/.test(value);
}
