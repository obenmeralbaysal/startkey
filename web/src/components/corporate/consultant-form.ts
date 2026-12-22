import { APPLICATION_PHONE_MESSAGE, isValidApplicationEmail, isValidApplicationPhone } from "../../lib/application-phone.ts";

export type ConsultantField =
  | "FirstName"
  | "LastName"
  | "Email"
  | "Phone"
  | "OfficeCityId"
  | "OfficeCountyId"
  | "OfficeId"
  | "AppealTypeId"
  | "Notes";

export type ConsultantValues = Record<ConsultantField, string>;

/** Office-select sentinel. It is not an office id. */
export const NATIONWIDE_OFFICE = "nationwide";

/** Office is optional. The other fields stay required. */
export const CONSULTANT_REQUIRED: ConsultantField[] = [
  "FirstName",
  "LastName",
  "Email",
  "Phone",
  "OfficeCityId",
  "AppealTypeId",
];

export function emptyConsultantValues(): ConsultantValues {
  return {
    FirstName: "",
    LastName: "",
    Email: "",
    Phone: "",
    OfficeCityId: "",
    OfficeCountyId: "",
    OfficeId: "",
    AppealTypeId: "",
    Notes: "",
  };
}

export function consultantFieldErrors(
  values: ConsultantValues,
  required: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of CONSULTANT_REQUIRED) {
    if (!values[field].trim()) {
      errors[field] = required[field] ?? "";
    }
  }
  if (!errors.Email && values.Email.trim() && !isValidApplicationEmail(values.Email)) {
    errors.Email = "Geçerli bir e-posta adresi girin.";
  }
  if (!errors.Phone && values.Phone.trim() && !isValidApplicationPhone(values.Phone)) {
    errors.Phone = APPLICATION_PHONE_MESSAGE;
  }
  return errors;
}

/**
 * City changes clear only the district. Office, position and the text fields
 * stay, which is what the uncontrolled selects lost on each re-render.
 */
export function patchConsultantValue(
  values: ConsultantValues,
  field: ConsultantField,
  value: string,
): ConsultantValues {
  const next = { ...values, [field]: value };
  if (field === "OfficeCityId") {
    next.OfficeCountyId = "";
  }
  return next;
}

export function clearConsultantError(errors: Record<string, string>, field: string): Record<string, string> {
  if (!errors[field]) return errors;
  const next = { ...errors };
  delete next[field];
  return next;
}

export function consultantRequestBody(
  values: ConsultantValues,
  locale: string,
  captchaToken: string | null,
): {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city_id: number;
  county_id: number | null;
  office_id: number | null;
  nationwide: boolean;
  position: number;
  notes: string | null;
  locale: string;
  captcha_token: string | null;
} {
  const county = values.OfficeCountyId.trim();
  const office = values.OfficeId.trim();
  const nationwide = office === NATIONWIDE_OFFICE;
  const notes = values.Notes.trim();
  return {
    first_name: values.FirstName.trim(),
    last_name: values.LastName.trim(),
    email: values.Email.trim(),
    phone: values.Phone.trim(),
    city_id: Number(values.OfficeCityId),
    county_id: county ? Number(county) : null,
    office_id: office && !nationwide ? Number(office) : null,
    nationwide,
    position: Number(values.AppealTypeId),
    notes: notes || null,
    locale,
    captcha_token: captchaToken,
  };
}

export function applicationErrorMessage(
  status: number,
  body: { message?: string; code?: string; errors?: { email?: string[]; office_id?: string[] } },
  messages: { invalid: string; throttled: string; failed: string; duplicate: string },
): { message: string; email: string; office: string } {
  if (status === 429) return { message: messages.throttled, email: "", office: "" };
  if (status === 422) {
    const email = body.errors?.email?.[0] ?? "";
    const office = body.errors?.office_id?.[0] ?? "";
    const message = stripEnglishErrorSuffix(body.message) || (body.code === "duplicate_email" ? messages.duplicate : messages.invalid);
    return {
      message,
      email: email || (body.code === "duplicate_email" ? message : ""),
      office: office || (body.code === "office_outside_network" ? message : ""),
    };
  }
  return { message: body.message || messages.failed, email: "", office: "" };
}

/** Laravel appends an English "(and N more errors)" suffix; show a Turkish one instead. */
export function stripEnglishErrorSuffix(message: string | undefined): string {
  if (!message) return "";
  return message.replace(/\s*\(and (\d+) more errors?\)\s*$/i, (_match, count: string) => " (ve " + count + " hata daha)");
}
