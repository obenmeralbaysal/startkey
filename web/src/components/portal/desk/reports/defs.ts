export type ReportFilterOption = { readonly value: string; readonly label: string };

export const ALL_CITIES_LABEL = "Tüm iller";

export type ReportFilterDef = {
  readonly key: string;
  readonly label: string;
  readonly control: "date" | "month" | "text" | "office" | "select" | "city";
  readonly options?: readonly ReportFilterOption[];
  readonly defaultValue: string;
};

export type ReportDef = {
  readonly slug: string;
  readonly title: string;
  /** `year` fills date_from/date_to. `period` fills period (YYYY-MM). */
  readonly range: "year" | "period";
  readonly filters: readonly ReportFilterDef[];
};

const ALL = { value: "", label: "Tümü" } as const;
const SALE = { value: "sale", label: "Satılık" } as const;
const RENT = { value: "rent", label: "Kiralık" } as const;

/** Portfolio statuses accepted by Reonix store/update (`in:` on the portfolio requests). */
const PORTFOLIO_STATUS = [
  ALL,
  { value: "prospect", label: "Potansiyel" },
  { value: "active", label: "Aktif" },
  { value: "closed", label: "Kapandı" },
  { value: "pending_activation_approval", label: "Aktivasyon onayında" },
  { value: "pending_closing_approval", label: "Kapanış onayında" },
  { value: "revisions_requested", label: "Düzeltme istendi" },
  { value: "incomplete_data", label: "Eksik veri" },
] as const;

/** Demand statuses written by DemandController, DemandClosingController, and ExpireDemandsCommand. */
const DEMAND_STATUS = [
  ALL,
  { value: "active", label: "Aktif" },
  { value: "pending_closing_approval", label: "Kapanış onayında" },
  { value: "closed", label: "Kapandı" },
  { value: "expired", label: "Süresi doldu" },
] as const;

/** Contact::TYPES. Musteri `stage` is one of these JSON contact types. */
const CONTACT_STAGE = [
  ALL,
  { value: "buyer", label: "Alıcı" },
  { value: "seller", label: "Satıcı" },
  { value: "contractor", label: "Müteahhit" },
  { value: "tenant", label: "Kiracı" },
  { value: "landlord", label: "Ev Sahibi" },
  { value: "portfolio_seeker", label: "Portföy Arayanı" },
  { value: "other", label: "Diğer" },
] as const;

const DATE_FROM: ReportFilterDef = { key: "date_from", label: "Başlangıç", control: "date", defaultValue: "" };
const DATE_TO: ReportFilterDef = { key: "date_to", label: "Bitiş", control: "date", defaultValue: "" };
const OFFICE: ReportFilterDef = { key: "office_id", label: "Ofis", control: "office", defaultValue: "" };

/**
 * HQ report catalogue. A new report is one object here plus the matching Reonix registry entry.
 * Filter keys must stay inside the StartKey proxy whitelist.
 */
export const REPORT_DEFS = [
  {
    slug: "ciro-islem",
    title: "Ciro/İşlem Raporları",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      { key: "portfolio_type", label: "Portföy tipi", control: "select", options: [ALL, SALE, RENT], defaultValue: "" },
      {
        key: "report_type",
        label: "Görünüm",
        control: "select",
        options: [
          { value: "office", label: "Ofis" },
          { value: "consultant", label: "Danışman" },
        ],
        defaultValue: "office",
      },
    ],
  },
  {
    slug: "kapama",
    title: "Kapama İşlemleri",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      {
        key: "status",
        label: "Durum",
        control: "select",
        options: [
          ALL,
          { value: "success", label: "Başarılı" },
          { value: "failure", label: "Başarısız" },
        ],
        defaultValue: "",
      },
      {
        key: "closing_type",
        label: "Kapama tipi",
        control: "select",
        options: [
          ALL,
          { value: "own", label: "Kendi sattı/kiraladı" },
          { value: "other", label: "Diğer" },
        ],
        defaultValue: "",
      },
    ],
  },
  {
    slug: "odeme",
    title: "Ödeme Raporları",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      {
        key: "type",
        label: "Tür",
        control: "select",
        options: [
          ALL,
          { value: "charge", label: "Borç" },
          { value: "collection", label: "Tahsilat" },
          { value: "adjustment", label: "Düzeltme" },
        ],
        defaultValue: "",
      },
    ],
  },
  {
    slug: "huni",
    title: "Müşteri Aşamaları",
    range: "year",
    filters: [DATE_FROM, DATE_TO, OFFICE],
  },
  {
    slug: "hedef",
    title: "Hedef (Ofis Karnesi)",
    range: "period",
    filters: [
      { key: "period", label: "Dönem", control: "month", defaultValue: "" },
      OFFICE,
    ],
  },
  {
    slug: "ofis-kullanim",
    title: "Ofis Kullanım Raporu",
    range: "year",
    filters: [DATE_FROM, DATE_TO],
  },
  {
    slug: "portfoy",
    title: "Portföy Raporları",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      { key: "status", label: "Durum", control: "select", options: PORTFOLIO_STATUS, defaultValue: "" },
      { key: "listing_type", label: "İlan tipi", control: "select", options: [ALL, SALE, RENT], defaultValue: "" },
      { key: "city_id", label: "İl", control: "city", defaultValue: "" },
    ],
  },
  {
    slug: "musteri",
    title: "Müşteri Raporları",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      { key: "stage", label: "Aşama", control: "select", options: CONTACT_STAGE, defaultValue: "" },
    ],
  },
  {
    slug: "talep",
    title: "Talep Raporu",
    range: "year",
    filters: [
      DATE_FROM,
      DATE_TO,
      OFFICE,
      { key: "status", label: "Durum", control: "select", options: DEMAND_STATUS, defaultValue: "" },
    ],
  },
] as const satisfies readonly ReportDef[];

export type ReportSlug = (typeof REPORT_DEFS)[number]["slug"];

export const DEFAULT_REPORT: ReportSlug = "ciro-islem";
