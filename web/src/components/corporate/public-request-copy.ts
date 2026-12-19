import type { Locale } from "@/lib/locales";

export const CV_MAX_BYTES = 5 * 1024 * 1024;

export function cvTooLarge(bytes: number): boolean {
  return bytes > CV_MAX_BYTES;
}

const careerRoles = ["danisman", "ofis_personeli", "yonetici", "stajyer", "diger"] as const;
const genders = ["kadin", "erkek", "belirtmek_istemiyorum"] as const;

export const PUBLIC_REQUEST_COPY = {
  tr: {
    fullName: "Ad soyad",
    email: "E-posta",
    phone: "Telefon",
    mobile: "Telefon",
    applicationType: "Başvuru türü",
    birthDate: "Doğum tarihi",
    gender: "Cinsiyet",
    message: "Mesaj",
    cv: "CV",
    cvHint: "PDF, DOC, DOCX; en fazla 5 MB",
    ada: "Ada",
    pafta: "Pafta",
    parsel: "Parsel",
    address: "Adres",
    submit: "Gönder",
    fieldRequired: "Bu alan zorunludur.",
    invalid: "Lütfen form alanlarını kontrol edin.",
    success: "Başvurunuz alındı.",
    throttled: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin.",
    failed: "Başvuru tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
    consent: "KVKK metnini okudum ve kabul ediyorum.",
    kvkkLink: "KVKK",
    select: "Seçiniz",
    roles: {
      danisman: "Gayrimenkul Danışmanı",
      ofis_personeli: "Ofis Personeli",
      yonetici: "Yönetici",
      stajyer: "Stajyer",
      diger: "Diğer",
    },
    genders: {
      kadin: "Kadın",
      erkek: "Erkek",
      belirtmek_istemiyorum: "Belirtmek İstemiyorum",
    },
  },
  en: {
    fullName: "Full name",
    email: "Email",
    phone: "Phone",
    mobile: "Phone",
    applicationType: "Application type",
    birthDate: "Date of birth",
    gender: "Gender",
    message: "Message",
    cv: "CV",
    cvHint: "PDF, DOC, DOCX; up to 5 MB",
    ada: "Block",
    pafta: "Sheet",
    parsel: "Parcel",
    address: "Address",
    submit: "Send",
    fieldRequired: "This field is required.",
    invalid: "Please check the form fields.",
    success: "Your application has been received.",
    throttled: "Too many attempts. Please try again later.",
    failed: "The application could not be completed. Please try again later.",
    consent: "I have read and accept the KVKK notice.",
    kvkkLink: "KVKK",
    select: "Select",
    roles: {
      danisman: "Real estate consultant",
      ofis_personeli: "Office staff",
      yonetici: "Manager",
      stajyer: "Intern",
      diger: "Other",
    },
    genders: {
      kadin: "Female",
      erkek: "Male",
      belirtmek_istemiyorum: "Prefer not to say",
    },
  },
  de: {
    fullName: "Vor- und Nachname",
    email: "E-Mail",
    phone: "Telefon",
    mobile: "Telefon",
    applicationType: "Art der Bewerbung",
    birthDate: "Geburtsdatum",
    gender: "Geschlecht",
    message: "Nachricht",
    cv: "Lebenslauf",
    cvHint: "PDF, DOC, DOCX; höchstens 5 MB",
    ada: "Block",
    pafta: "Karte",
    parsel: "Parzelle",
    address: "Adresse",
    submit: "Senden",
    fieldRequired: "Dieses Feld ist erforderlich.",
    invalid: "Bitte überprüfen Sie die Formularfelder.",
    success: "Ihre Anmeldung ist eingegangen.",
    throttled: "Zu viele Versuche. Bitte versuchen Sie es später erneut.",
    failed: "Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es später erneut.",
    consent: "Ich habe den KVKK-Text gelesen und akzeptiere ihn.",
    kvkkLink: "KVKK",
    select: "Bitte wählen",
    roles: {
      danisman: "Immobilienberater",
      ofis_personeli: "Büropersonal",
      yonetici: "Leitung",
      stajyer: "Praktikant",
      diger: "Sonstiges",
    },
    genders: {
      kadin: "Weiblich",
      erkek: "Männlich",
      belirtmek_istemiyorum: "Keine Angabe",
    },
  },
} as const satisfies Record<Locale, {
  fullName: string;
  email: string;
  phone: string;
  mobile: string;
  applicationType: string;
  birthDate: string;
  gender: string;
  message: string;
  cv: string;
  cvHint: string;
  ada: string;
  pafta: string;
  parsel: string;
  address: string;
  submit: string;
  fieldRequired: string;
  invalid: string;
  success: string;
  throttled: string;
  failed: string;
  consent: string;
  kvkkLink: string;
  select: string;
  roles: Record<(typeof careerRoles)[number], string>;
  genders: Record<(typeof genders)[number], string>;
}>;

export type PublicRequestCopy = (typeof PUBLIC_REQUEST_COPY)[Locale];

export function publicRequestCopy(locale: string): PublicRequestCopy {
  if (locale === "en" || locale === "de") return PUBLIC_REQUEST_COPY[locale];
  return PUBLIC_REQUEST_COPY.tr;
}

export function publicRequestApiErrors(body: unknown): Record<string, string> {
  if (!body || typeof body !== "object") return {};
  const errors = (body as { errors?: unknown }).errors;
  if (!errors || typeof errors !== "object" || Array.isArray(errors)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === "string" && message.trim() !== "") out[key] = message.trim();
  }
  return out;
}
