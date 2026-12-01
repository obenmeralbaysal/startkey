export const PROFILE_FIELDS = [
  "name",
  "legal_title",
  "tax_office",
  "tax_number",
  "phone",
  "email",
  "address",
  "office_code",
  "founded_at",
  "region_id",
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

export type ProfileDraft = Record<ProfileField, string>;

export function localToday(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function normaliseOfficeCode(value: string): string {
  return value.trim().toUpperCase();
}

/** Empty is allowed. A value must be OF plus 3–8 digits. */
export function officeCodeError(value: string): string | null {
  const code = normaliseOfficeCode(value);
  if (code === "") return null;
  if (!/^OF\d{3,8}$/.test(code)) return "Ofis kodu OF ile başlar ve 3–8 rakam içerir.";
  return null;
}

/** Empty is allowed. Accepts a Türkiye mobile or trunk-prefix number, at most 40 characters. */
export function trPhoneError(value: string): string | null {
  const raw = value.trim();
  if (raw === "") return null;
  if (raw.length > 40) return "Telefon en fazla 40 karakter olabilir.";
  const compact = raw.replace(/[\s()-]/g, "");
  if (/^(?:\+90|90|0)?5\d{9}$/.test(compact)) return null;
  if (/^(?:\+90|90|0)\d{10}$/.test(compact)) return null;
  return "Geçerli bir Türkiye telefonu girin.";
}

export function emailError(value: string): string | null {
  const raw = value.trim();
  if (raw === "") return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return "Geçerli bir e-posta girin.";
  return null;
}

/** `today` is YYYY-MM-DD. Empty is allowed. A real date on or before today is allowed. */
export function foundedAtError(value: string, today: string): string | null {
  const raw = value.trim();
  if (raw === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "Tarih YYYY-AA-GG biçiminde olmalı.";
  const [year, month, day] = raw.split("-").map((part) => Number(part));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return "Geçerli bir tarih girin.";
  }
  if (raw > today) return "Kuruluş tarihi gelecekte olamaz.";
  return null;
}

export function profileFieldError(field: ProfileField, value: string, today: string): string | null {
  if (field === "name") {
    const name = value.trim();
    if (name === "") return "Ofis adı zorunlu.";
    if (name.length > 150) return "Ofis adı en fazla 150 karakter olabilir.";
    return null;
  }
  if (field === "legal_title" || field === "tax_office") {
    if (value.trim().length > 255) return "En fazla 255 karakter olabilir.";
    return null;
  }
  if (field === "tax_number") {
    const digits = value.trim();
    if (digits === "") return null;
    if (!/^\d{10,11}$/.test(digits)) return "Vergi numarası 10 veya 11 rakam olmalı.";
    return null;
  }
  if (field === "phone") return trPhoneError(value);
  if (field === "email") return emailError(value);
  if (field === "address") {
    if (value.trim().length > 500) return "Adres en fazla 500 karakter olabilir.";
    return null;
  }
  if (field === "office_code") return officeCodeError(value);
  if (field === "founded_at") return foundedAtError(value, today);
  if (field === "region_id") {
    const raw = value.trim();
    if (raw === "") return null;
    if (!/^\d+$/.test(raw) || Number(raw) < 1) return "Bölge seçin.";
    return null;
  }
  return null;
}

export function profileErrors(draft: ProfileDraft, today: string): Partial<Record<ProfileField, string>> {
  const errors: Partial<Record<ProfileField, string>> = {};
  for (const field of PROFILE_FIELDS) {
    const message = profileFieldError(field, draft[field], today);
    if (message) errors[field] = message;
  }
  return errors;
}

export function profilePayload(draft: ProfileDraft, fields: readonly ProfileField[]): Record<string, string | number | null> {
  const payload: Record<string, string | number | null> = {};
  for (const field of fields) {
    const value = draft[field].trim();
    if (field === "office_code") {
      payload.office_code = value === "" ? null : normaliseOfficeCode(value);
      continue;
    }
    if (field === "region_id") {
      payload.region_id = value === "" ? null : Number(value);
      continue;
    }
    if (field === "founded_at" || field === "phone" || field === "email" || field === "tax_number" || field === "legal_title" || field === "tax_office" || field === "address") {
      payload[field] = value === "" ? null : value;
      continue;
    }
    payload[field] = value;
  }
  return payload;
}

export function formatDisplayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value.trim();
  return `${match[3]}.${match[2]}.${match[1]}`;
}
