import { isoToTurkishDate, turkishDateToIso } from "./portfolio-actions.ts";

export { isoToTurkishDate, turkishDateToIso };

export type Row = Record<string, unknown>;
export const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const yes = (v: unknown): boolean => v === true || v === 1 || v === "1" || v === "true";

export const CONTACT_TYPE_TABS = [
  { id: "all", label: "Tümü" },
  { id: "buyer", label: "Alıcı" },
  { id: "seller", label: "Satıcı" },
  { id: "tenant", label: "Kiracı" },
  { id: "landlord", label: "Ev Sahibi" },
  { id: "contractor", label: "Müteahhit" },
  { id: "portfolio_seeker", label: "Portföy Arayanı" },
  { id: "other", label: "Diğer" },
] as const;
export type ContactTypeId = (typeof CONTACT_TYPE_TABS)[number]["id"];

export const CONTACT_TYPE_CHOICES = CONTACT_TYPE_TABS.filter((t) => t.id !== "all");

export function contactTypeLabel(type: string): string {
  return CONTACT_TYPE_TABS.find((t) => t.id === type)?.label ?? type;
}

export function contactTypes(row: Row | null | undefined): string[] {
  const list = row?.contact_types;
  return Array.isArray(list) ? list.filter((t): t is string => typeof t === "string") : [];
}

export function isOwnerContact(row: Row | null | undefined): boolean {
  const types = contactTypes(row);
  return types.includes("seller") || types.includes("landlord");
}

export function contactName(row: Row | null | undefined): string {
  return (str(row?.first_name) + " " + str(row?.last_name)).trim();
}

export function contactInitials(first: unknown, last: unknown): string {
  return ((str(first)[0] ?? "") + (str(last)[0] ?? "")).toLocaleUpperCase("tr");
}

export function creatorName(row: Row | null | undefined): string {
  const c = isRow(row?.creator) ? row.creator : null;
  if (!c) return "";
  return str(c.name).trim() || (str(c.first_name) + " " + str(c.last_name)).trim() || str(c.email);
}

const MANAGERS = ["owner", "manager", "office_manager"];

export function canSeeContactOwner(role: string, isSuperAdmin: boolean): boolean {
  return isSuperAdmin || MANAGERS.includes(role);
}

export function canReassignContact(role: string): boolean {
  return MANAGERS.includes(role);
}

export function canDeleteContact(role: string, row: Row, userId: number): boolean {
  if (MANAGERS.includes(role)) return true;
  return Number(row.created_by) === userId && userId > 0;
}

/** Liste sorgusu: Reonix gibi search + type; Startkey'e özel süzgeçler ayrıca eklenir. */
export function contactListQuery(search: string, type: string, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (type && type !== "all") params.set("type", type);
  for (const [key, value] of Object.entries(extra)) {
    if (key === "type" || key === "q" || key === "search") continue;
    if (value.trim()) params.set(key, value.trim());
  }
  const q = params.toString();
  return q ? "contacts?" + q : "contacts";
}

export type ImportantDate = { label: string; date: string; repeat: boolean };
export type CustomDraft = { key: string; label: string; field_type: string; value: string; definition_id?: number };

export type ContactFormValues = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  contact_types: string[];
  notes: string;
  is_foreign_national: boolean;
  company_name: string;
  birth_date: string;
  profession: string;
  marital_status: string;
  children_count: string;
  city_id: string;
  district_id: string;
  neighborhood_id: string;
  site_name: string;
};

export function emptyContactForm(seedPhone = ""): ContactFormValues {
  const isPhone = /^[0-9\s+\-()]+$/.test(seedPhone);
  const parts = seedPhone.trim().split(/\s+/);
  return {
    first_name: !isPhone && seedPhone ? parts[0] ?? "" : "",
    last_name: !isPhone && seedPhone ? parts.slice(1).join(" ") : "",
    phone: isPhone ? seedPhone : "",
    email: "",
    contact_types: [],
    notes: "",
    is_foreign_national: false,
    company_name: "",
    birth_date: "",
    profession: "",
    marital_status: "",
    children_count: "0",
    city_id: "",
    district_id: "",
    neighborhood_id: "",
    site_name: "",
  };
}

export function contactFormFromRecord(row: Row): { values: ContactFormValues; dates: ImportantDate[]; custom: CustomDraft[] } {
  const id = (v: unknown) => (v == null || v === "" ? "" : String(v));
  const values: ContactFormValues = {
    ...emptyContactForm(),
    first_name: str(row.first_name),
    last_name: str(row.last_name),
    phone: str(row.phone),
    email: str(row.email),
    contact_types: contactTypes(row),
    notes: str(row.notes),
    is_foreign_national: yes(row.is_foreign_national),
    company_name: str(row.company_name),
    birth_date: str(row.birth_date).slice(0, 10),
    profession: str(row.profession),
    marital_status: str(row.marital_status),
    children_count: row.children_count == null ? "0" : String(row.children_count),
    city_id: id(row.city_id),
    district_id: id(row.district_id),
    neighborhood_id: id(row.neighborhood_id),
    site_name: str(row.site_name),
  };
  const dates = Array.isArray(row.important_dates)
    ? row.important_dates.filter(isRow).map((d) => ({ label: str(d.label), date: str(d.date).slice(0, 10), repeat: d.repeat === undefined ? true : yes(d.repeat) }))
    : [];
  const fields = isRow(row.custom_fields) ? row.custom_fields : {};
  const meta = Array.isArray(row.custom_field_meta) ? row.custom_field_meta.filter(isRow) : [];
  const custom = Object.entries(fields).map(([key, value]) => {
    const m = meta.find((x) => str(x.field_key) === key);
    return {
      key,
      label: m ? str(m.label) || key.replace(/_/g, " ") : key.replace(/_/g, " "),
      field_type: m ? str(m.field_type) || "text" : typeof value === "boolean" ? "boolean" : "text",
      value: value == null ? "" : typeof value === "boolean" ? (value ? "true" : "false") : String(value),
    };
  });
  return { values, dates, custom };
}

export function missingContactLabels(v: ContactFormValues, editing: boolean): string[] {
  const missing: string[] = [];
  if (!v.first_name.trim()) missing.push("Ad");
  if (!v.last_name.trim()) missing.push("Soyad");
  if (!editing && !v.phone.trim()) missing.push("Telefon");
  return missing;
}

const idOrNull = (v: string) => (/^[1-9]\d*$/.test(v) ? Number(v) : null);

/** Reonix kişi formuyla aynı gövde. Tarihler ISO gider. */
export function contactPayload(v: ContactFormValues, dates: ImportantDate[], custom: CustomDraft[]): Row {
  const custom_fields: Row = {};
  const custom_field_meta: Row[] = [];
  for (const d of custom) {
    let parsed: unknown = d.value;
    if (d.field_type === "number") parsed = d.value === "" ? null : Number(d.value);
    else if (d.field_type === "boolean") parsed = d.value === "true" || d.value === "1";
    custom_fields[d.key] = parsed;
    custom_field_meta.push({ field_key: d.key, label: d.label, field_type: d.field_type });
  }
  const children = Number(v.children_count);
  return {
    first_name: v.first_name.trim(),
    last_name: v.last_name.trim(),
    phone: v.phone.trim(),
    email: v.email.trim() || null,
    contact_types: v.contact_types.length > 0 ? v.contact_types : ["other"],
    notes: v.notes,
    is_foreign_national: v.is_foreign_national,
    company_name: v.company_name,
    birth_date: v.birth_date || null,
    profession: v.profession,
    marital_status: v.marital_status || null,
    children_count: Number.isFinite(children) && children >= 0 ? children : 0,
    site_name: v.site_name,
    city_id: idOrNull(v.city_id),
    district_id: idOrNull(v.district_id),
    neighborhood_id: idOrNull(v.neighborhood_id),
    important_dates: dates,
    custom_fields,
    custom_field_meta,
  };
}

export const DOCUMENT_CATEGORIES = [
  { value: "identity", label: "Kimlik" },
  { value: "power_of_attorney", label: "Vekaletname" },
  { value: "income_proof", label: "Gelir Belgesi" },
  { value: "commitment", label: "Taahhütname" },
  { value: "other", label: "Diğer" },
] as const;

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export function documentFileError(file: { name: string; size: number }): string | null {
  if (!/\.(pdf|jpe?g|png|webp)$/i.test(file.name)) return file.name + ": yalnız PDF, JPEG, PNG veya WebP yüklenebilir.";
  if (file.size > DOCUMENT_MAX_BYTES) return file.name + ": dosya 10 MB sınırını aşıyor.";
  return null;
}

export function formatFileSize(size: unknown): string {
  const n = Number(size);
  if (!Number.isFinite(n) || n <= 0) return "0 KB";
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + " KB";
  return (n / (1024 * 1024)).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " MB";
}

export type BillingType = "individual" | "self_employed" | "company";
export const BILLING_TYPES: { value: BillingType; label: string }[] = [
  { value: "individual", label: "Bireysel" },
  { value: "self_employed", label: "Serbest Meslek Erbabı" },
  { value: "company", label: "Şirket / Tüzel Kişi" },
];
export const E_INVOICE_TYPES = [
  { value: "none", label: "Yok" },
  { value: "e_invoice", label: "E-Fatura" },
  { value: "e_arsiv", label: "E-Arşiv" },
] as const;

export function billingMissing(form: Row): string[] {
  const type = str(form.profile_type) || "individual";
  const missing: string[] = [];
  if (type === "individual") {
    if (!str(form.first_name).trim()) missing.push("Ad");
    if (!str(form.last_name).trim()) missing.push("Soyad");
    if (!/^\d{11}$/.test(str(form.tckn).trim())) missing.push("TCKN (11 haneli)");
  } else {
    if (!str(form.title).trim()) missing.push("Unvan");
    if (type === "company") {
      if (!str(form.tax_number).trim()) missing.push("VKN");
      if (!str(form.tax_office).trim()) missing.push("Vergi dairesi");
    }
  }
  return missing;
}

export function billingName(p: Row): string {
  if (str(p.profile_type) === "individual") return (str(p.first_name) + " " + str(p.last_name)).trim() || "— isimsiz —";
  return str(p.title) || "— ünvansız —";
}

/** GG.AA.YYYY SS:DD, İstanbul saati. */
export function turkishDateTime(value: unknown): string {
  const d = new Date(str(value));
  if (Number.isNaN(d.getTime())) return str(value);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return pick("day") + "." + pick("month") + "." + pick("year") + " " + pick("hour") + ":" + pick("minute");
}

export function closingRows(payload: unknown): Row[] {
  const root = isRow(payload) && isRow(payload.data) ? payload.data : payload;
  const list = isRow(root) && Array.isArray(root.closings) ? root.closings : [];
  return list.filter(isRow);
}

export function intakeMessage(firstName: string, url: string): string {
  return "Merhaba " + firstName + ", evinizin bilgilerini ve fotoğraflarını sistemimize kolayca eklemeniz için hazırladığımız güvenli giriş linkiniz: " + url;
}

export function whatsappShareUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("90") ? digits : digits.startsWith("0") ? "9" + digits : digits.length === 10 ? "90" + digits : digits;
  return "https://wa.me/" + intl + "?text=" + encodeURIComponent(message);
}
