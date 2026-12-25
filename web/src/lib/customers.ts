export const SCORE_PENDING_TITLE = "Puan kuralı henüz belirlenmedi";
export const SCORE_PENDING_NOTE = "Puan kuralı henüz belirlenmedi.";

export const CONTACT_STAGES = [
  { key: "genel_veri_havuzu", label: "Genel Veri Havuzu" },
  { key: "takip_edilmesi_gerekli", label: "Takip Edilmesi Gerekli" },
  { key: "potansiyel", label: "Potansiyel" },
  { key: "sicak", label: "Sıcak" },
  { key: "satis_kapama", label: "Satış Kapama" },
  { key: "pazarlik_fiyatlama", label: "Pazarlık&Fiyatlama" },
  { key: "evraklar_toplama", label: "Evraklar Toplama" },
  { key: "satis_imza", label: "Satış&İmza" },
  { key: "protokol_imzalama", label: "Protokol İmzalama" },
  { key: "opsiyon_konulma", label: "Opsiyon Konulma" },
  { key: "kapora_alinma", label: "Kapora Alınma" },
] as const;

export type ContactStage = (typeof CONTACT_STAGES)[number]["key"];

export const CONTACT_TYPES = [
  { value: "buyer", label: "Alıcı" },
  { value: "seller", label: "Satıcı" },
  { value: "contractor", label: "Müteahhit" },
  { value: "tenant", label: "Kiracı" },
  { value: "landlord", label: "Ev Sahibi" },
  { value: "portfolio_seeker", label: "Portföy Arayanı" },
  { value: "other", label: "Diğer" },
] as const;

export const GENDERS = [
  { value: "kadin", label: "Kadın" },
  { value: "erkek", label: "Erkek" },
  { value: "belirtilmemis", label: "Belirtilmemiş" },
] as const;

export const CONTACT_LANGUAGES = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "İngilizce" },
  { value: "ru", label: "Rusça" },
  { value: "ar", label: "Arapça" },
  { value: "de", label: "Almanca" },
] as const;

export const MARITAL_STATUSES = [
  { value: "single", label: "Bekar" },
  { value: "married", label: "Evli" },
  { value: "other", label: "Diğer" },
] as const;

export const CUSTOM_FIELD_TYPES = [
  { value: "text", label: "Metin" },
  { value: "number", label: "Sayı" },
  { value: "boolean", label: "Evet / Hayır" },
  { value: "date", label: "Tarih" },
] as const;

export type ImportantDate = { label: string; date: string; repeat: boolean };
export type CustomField = { key: string; label: string; type: string; options: string[]; value: string };

const REQUIRED_CONTACT_FIELDS = [
  { name: "first_name", label: "Ad" },
  { name: "last_name", label: "Soyad" },
  { name: "phone", label: "Telefon" },
] as const;

export const INCOME_CURRENCIES = ["TRY", "USD", "EUR", "GBP"] as const;

export type CustomerFilters = {
  q: string;
  id: string;
  first_name: string;
  last_name: string;
  type: string;
  source_type: string;
  stage: string;
  nationality: string;
  city_id: string;
  district_id: string;
  neighborhood_id: string;
  email: string;
  phone: string;
  contact_language: string;
  income_min: string;
  income_max: string;
  income_currency: string;
  investment_budget_min: string;
  investment_budget_max: string;
  rent_budget_min: string;
  rent_budget_max: string;
  assigned_to: string;
  gender: string;
  age_min: string;
  age_max: string;
  children_min: string;
  children_max: string;
};

export const CUSTOMER_FILTER_DEFAULTS: CustomerFilters = {
  q: "",
  id: "",
  first_name: "",
  last_name: "",
  type: "",
  source_type: "",
  stage: "",
  nationality: "",
  city_id: "",
  district_id: "",
  neighborhood_id: "",
  email: "",
  phone: "",
  contact_language: "",
  income_min: "",
  income_max: "",
  income_currency: "",
  investment_budget_min: "",
  investment_budget_max: "",
  rent_budget_min: "",
  rent_budget_max: "",
  assigned_to: "",
  gender: "",
  age_min: "",
  age_max: "",
  children_min: "",
  children_max: "",
};

const QUERY_KEYS = Object.keys(CUSTOMER_FILTER_DEFAULTS) as (keyof CustomerFilters)[];

export function stageLabel(key: unknown): string {
  const found = CONTACT_STAGES.find((stage) => stage.key === key);
  return found ? found.label : "";
}

const ADDED_ON = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatAddedOn(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "—";
  const date = new Date(value.trim());
  if (Number.isNaN(date.getTime())) return "—";
  const parts = ADDED_ON.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const day = pick("day");
  const month = pick("month");
  const year = pick("year");
  if (!/^\d{2}$/.test(day) || !/^\d{2}$/.test(month) || !/^\d{4}$/.test(year)) return "—";
  return `${day}.${month}.${year}`;
}

export function customerFilterQuery(values: CustomerFilters): string {
  const params = new URLSearchParams();
  for (const key of QUERY_KEYS) {
    const value = values[key].trim();
    if (value) params.set(key, value);
  }
  return params.toString();
}

export function customerFiltersActive(values: CustomerFilters): boolean {
  return QUERY_KEYS.some((key) => values[key].trim() !== "");
}

export function scoreDisplay(score: unknown): { text: string; title: string } {
  if (score == null || score === "") return { text: "—", title: SCORE_PENDING_TITLE };
  const n = typeof score === "number" ? score : Number(score);
  if (!Number.isInteger(n) || n < 0 || n > 100) return { text: "—", title: SCORE_PENDING_TITLE };
  return { text: String(n), title: "" };
}

export type ImportPhase = "choose" | "preview" | "done";

export function importPhase(input: { batchId: string; committed: boolean }): ImportPhase {
  if (input.committed) return "done";
  if (input.batchId.trim() !== "") return "preview";
  return "choose";
}

export type ImportIssue = { row: number; label: string; message: string };

export function importFieldLabel(field: string, columns: readonly string[]): string {
  const trimmed = field.trim();
  if (!trimmed) return "";
  const exact = columns.find((column) => column === trimmed);
  if (exact) return exact;
  const folded = trimmed.toLocaleLowerCase("tr");
  return columns.find((column) => column.toLocaleLowerCase("tr") === folded) ?? trimmed;
}

export function importIssues(errors: unknown, columns: readonly string[]): ImportIssue[] {
  if (!Array.isArray(errors)) return [];
  const issues: ImportIssue[] = [];
  for (const item of errors) {
    if (item == null || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const row = typeof record.row === "number" ? record.row : Number(record.row);
    if (!Number.isInteger(row) || row < 1) continue;
    const field = typeof record.field === "string" ? record.field : "";
    const message = typeof record.message === "string" ? record.message.trim() : "";
    const label = importFieldLabel(field, columns);
    if (!label && !message) continue;
    issues.push({ row, label, message });
  }
  return issues.sort((left, right) => left.row - right.row);
}

export function importIssueText(issue: { label: string; message: string }): string {
  if (issue.label && issue.message) return `${issue.label}: ${issue.message}`;
  return issue.label || issue.message;
}

export function importIssueLine(issue: ImportIssue): string {
  return `Satır ${issue.row} — ${importIssueText(issue)}`;
}

export type StageCount = { key: string; label: string; count: number };

export function stageCounts(payload: unknown): StageCount[] {
  const rows = stagePayload(payload);
  return CONTACT_STAGES.map((stage) => {
    const found = rows.find((row) => row.key === stage.key);
    return { key: stage.key, label: stage.label, count: found?.count ?? 0 };
  });
}

export function scoreNote(payload: unknown): string {
  const score = scorePayload(payload);
  return typeof score?.note === "string" && score.note.trim() ? score.note : SCORE_PENDING_NOTE;
}

export function missingContactFields(form: FormData): { name: string; label: string }[] {
  return REQUIRED_CONTACT_FIELDS.filter((field) => textField(form, field.name) === "");
}

/** A Reonix field definition as an empty form field. */
export function customField(row: unknown): CustomField | null {
  const source = record(row);
  if (typeof source?.field_key !== "string" || source.field_key === "") return null;
  return {
    key: source.field_key,
    label: typeof source.field_label === "string" && source.field_label ? source.field_label : source.field_key,
    type: typeof source.field_type === "string" ? source.field_type : "text",
    options: Array.isArray(source.options) ? source.options.filter((item): item is string => typeof item === "string") : [],
    value: "",
  };
}

export function contactBody(form: FormData): Record<string, unknown> {
  const body: Record<string, unknown> = {
    first_name: textField(form, "first_name"),
    last_name: textField(form, "last_name"),
    phone: textField(form, "phone"),
    email: textField(form, "email") || null,
  };
  const stage = textField(form, "stage");
  if (CONTACT_STAGES.some((item) => item.key === stage)) body.stage = stage;
  const gender = textField(form, "gender");
  if (GENDERS.some((item) => item.value === gender)) body.gender = gender;
  const nationality = textField(form, "nationality").toUpperCase();
  if (/^[A-Z]{2}$/.test(nationality)) body.nationality = nationality;
  const language = textField(form, "contact_language").toLowerCase();
  if (CONTACT_LANGUAGES.some((item) => item.value === language)) body.contact_language = language;
  const currency = textField(form, "income_currency").toUpperCase();
  if ((INCOME_CURRENCIES as readonly string[]).includes(currency)) body.income_currency = currency;
  for (const key of ["income_min", "income_max", "investment_budget_min", "investment_budget_max", "rent_budget_min", "rent_budget_max"] as const) {
    const raw = textField(form, key);
    if (raw === "") continue;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) body[key] = n;
  }
  const types = form.getAll("contact_types").filter((item) => CONTACT_TYPES.some((type) => type.value === item));
  body.contact_types = types.length > 0 ? types : ["other"];
  body.is_foreign_national = form.get("is_foreign_national") === "1";
  for (const key of ["notes", "company_name", "birth_date", "profession", "site_name", "source_type"] as const) {
    const value = textField(form, key);
    if (value) body[key] = value;
  }
  const marital = textField(form, "marital_status");
  if (MARITAL_STATUSES.some((item) => item.value === marital)) body.marital_status = marital;
  const children = textField(form, "children_count");
  if (/^\d+$/.test(children)) body.children_count = Number(children);
  for (const key of ["city_id", "district_id", "neighborhood_id"] as const) {
    const value = textField(form, key);
    if (/^[1-9]\d*$/.test(value)) body[key] = Number(value);
  }
  const dates = (jsonRows(form, "important_dates") as ImportantDate[])
    .map((row) => ({ label: String(row.label ?? "").trim(), date: String(row.date ?? ""), repeat: row.repeat === true }))
    .filter((row) => row.label !== "" && row.date !== "");
  if (dates.length > 0) body.important_dates = dates;
  const custom = (jsonRows(form, "custom_fields") as CustomField[]).filter((row) => row.key && String(row.value ?? "").trim() !== "");
  if (custom.length > 0) {
    body.custom_fields = Object.fromEntries(custom.map((row) => [row.key, row.type === "number" ? Number(row.value) : row.type === "boolean" ? row.value === "true" : row.value.trim()]));
    body.custom_field_meta = custom.map((row) => ({ field_key: row.key, label: row.label, field_type: row.type }));
  }
  return body;
}

function jsonRows(form: FormData, key: string): unknown[] {
  try {
    const value: unknown = JSON.parse(textField(form, key) || "[]");
    return Array.isArray(value) ? value.filter((row) => record(row) !== null) : [];
  } catch {
    return [];
  }
}

function textField(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function stagePayload(payload: unknown): { key: string; count: number }[] {
  const source = record(payload);
  const data = record(source?.data) ?? source;
  const stages = data?.stages;
  if (!Array.isArray(stages)) return [];
  return stages.flatMap((row) => {
    const item = record(row);
    if (!item || typeof item.key !== "string") return [];
    const count = typeof item.count === "number" ? item.count : Number(item.count);
    return [{ key: item.key, count: Number.isFinite(count) ? count : 0 }];
  });
}

function scorePayload(payload: unknown): { note?: unknown } | null {
  const source = record(payload);
  const data = record(source?.data) ?? source;
  const score = data?.score;
  return record(score);
}

function record(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export type CustomerListRowView = {
  id: string;
  name: string;
  stage: string;
  customerNo: string;
  addedOn: string;
  office: string;
  consultant: string;
  email: string;
  phone: string;
};

function cleanField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asObj(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function personDisplay(value: unknown): string {
  const obj = asObj(value);
  if (!obj) return "";
  const full = `${cleanField(obj.first_name)} ${cleanField(obj.last_name)}`.trim();
  return full || cleanField(obj.name);
}

export function formatCustomerListRow(row: Record<string, unknown>): CustomerListRowView {
  const id = row.id != null ? String(row.id) : "";
  const fullName = `${cleanField(row.first_name)} ${cleanField(row.last_name)}`.trim() || cleanField(row.name) || "—";
  const stage = cleanField(row.stage_label) || stageLabel(row.stage) || "—";
  const customerNo =
    cleanField(row.customer_no)
    || cleanField(row.contact_no)
    || (typeof row.customer_no === "number" ? String(row.customer_no) : "")
    || (typeof row.contact_no === "number" ? String(row.contact_no) : "")
    || id
    || "—";
  const officeObj = asObj(row.office);
  const office = cleanField(row.office_name) || (officeObj ? cleanField(officeObj.name) : "") || cleanField(row.office) || "—";
  const consultant =
    cleanField(row.consultant_name)
    || cleanField(row.assigned_name)
    || cleanField(row.agent_name)
    || personDisplay(row.assigned_to)
    || personDisplay(row.creator)
    || "—";
  const email = cleanField(row.email) || "—";
  const phone = cleanField(row.phone) || "—";

  return {
    id,
    name: fullName,
    stage,
    customerNo,
    addedOn: formatAddedOn(row.created_at),
    office,
    consultant,
    email,
    phone,
  };
}
