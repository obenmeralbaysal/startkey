/** Pure EİDS section helpers. The list trusts the API flags; the warning helper matches the 30-day rule. */

export const EIDS_WARN_DAYS = 30;

export const EIDS_SECTION_BANNER =
  "EİDS Durumu: Zorunlu – Portföyün bir sonraki adımında EİDS Yetkilendirmesine dahil edilecektir.";

export const UAVT_HELPER = "Elle girilen kod; otomatik sorgulanmaz.";

export const TAPU_TIPI_HINT = "Tapu Tipi, Ek bilgiler bölümündeki Tapu Tipi alanından seçilir.";

export const RESTART_CONFIRM = "EİDS süreci yeniden başlatılsın mı?";

export type VarYok = "" | "var" | "yok";

export type YesNo = "" | "evet" | "hayir";

export type EidsDraft = {
  eids_tapu_durumu: VarYok;
  eids_owner_edevlet_access: VarYok;
  eids_brand_site_publish: YesNo;
  eids_authority_contract_upload: YesNo;
  eids_code: string;
  eids_expires_at: string;
  zemin_sistem_no: string;
  yevmiye_no: string;
  yapi_kayit_belge_no: string;
  uavt_code: string;
  tapu_tipi: string;
};

export type MissingField = { field: string; label: string; message: string };

const REQUIRED: readonly MissingField[] = [
  { field: "eids_tapu_durumu", label: "Tapu Durumu (EİDS)", message: "Tapu Durumu (EİDS) seçilmelidir." },
  { field: "tapu_tipi", label: "Tapu Tipi", message: "Tapu Tipi seçilmelidir." },
  { field: "eids_owner_edevlet_access", label: "Mülk Sahibinin E-DEVLET Erişimi", message: "Mülk Sahibinin E-DEVLET Erişimi seçilmelidir." },
  { field: "eids_brand_site_publish", label: "Marka websitesinde yayınlanacak mı?", message: "Marka websitesinde yayınlanacak mı? seçilmelidir." },
  { field: "tasinmaz_kimlik_no", label: "Taşınmaz Kimlik No", message: "Taşınmaz Kimlik No girilmelidir." },
];

export function emptyEidsDraft(): EidsDraft {
  return {
    eids_tapu_durumu: "",
    eids_owner_edevlet_access: "",
    eids_brand_site_publish: "",
    eids_authority_contract_upload: "",
    eids_code: "",
    eids_expires_at: "",
    zemin_sistem_no: "",
    yevmiye_no: "",
    yapi_kayit_belge_no: "",
    uavt_code: "",
    tapu_tipi: "",
  };
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function varYok(value: unknown): VarYok {
  return value === "var" || value === "yok" ? value : "";
}

function yesNo(value: unknown): YesNo {
  if (value === true || value === 1 || value === "1" || value === "true") return "evet";
  if (value === false || value === 0 || value === "0" || value === "false") return "hayir";
  return "";
}

function text(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function blockRecord(payload: unknown): Record<string, unknown> | null {
  const body = record(payload);
  if (!body) return null;
  const data = record(body.data);
  return data ?? body;
}

export function draftFromBlock(block: Record<string, unknown>): EidsDraft {
  const code = text(block.eids_code) || text(block.tasinmaz_kimlik_no);
  return {
    eids_tapu_durumu: varYok(block.eids_tapu_durumu),
    eids_owner_edevlet_access: varYok(block.eids_owner_edevlet_access),
    eids_brand_site_publish: yesNo(block.eids_brand_site_publish),
    eids_authority_contract_upload: yesNo(block.eids_authority_contract_upload),
    eids_code: code,
    eids_expires_at: dateInput(block.eids_expires_at),
    zemin_sistem_no: text(block.zemin_sistem_no),
    yevmiye_no: text(block.yevmiye_no),
    yapi_kayit_belge_no: text(block.yapi_kayit_belge_no),
    uavt_code: text(block.uavt_code),
    tapu_tipi: text(block.tapu_tipi),
  };
}

export function dateInput(value: unknown): string {
  const raw = text(value).trim();
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  if (iso) return iso[1];
  const dmy = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(raw);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "";
}

/** Legacy `GET portfolios/{id}` hides another consultant's EİDS fields. */
export function eidsHidden(portfolio: Record<string, unknown> | null): boolean {
  return portfolio?.eids_hidden === true;
}

/**
 * Legacy `PUT portfolios/{id}` keys for Hızlı Yayın.
 * Hidden portfolios send nothing. Empty or unchanged code/date are omitted so a past end date is not re-sent.
 */
export function completionEidsBody(
  form: { code: string; expiry: string },
  portfolio: Record<string, unknown> | null,
): Record<string, unknown> {
  if (eidsHidden(portfolio)) return {};
  const body: Record<string, unknown> = {};
  const code = form.code.trim();
  const storedCode = text(portfolio?.eids_code).trim();
  if (code !== "" && code !== storedCode) {
    body.eids_code = code;
  }
  const expiry = dateInput(form.expiry);
  const storedExpiry = dateInput(portfolio?.eids_expires_at);
  if (expiry !== "" && expiry !== storedExpiry) {
    body.eids_expires_at = expiry;
  }
  return body;
}

export function formatEidsDate(value: unknown): string {
  const iso = dateInput(value);
  if (iso === "") return "—";
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!parts) return "—";
  return `${parts[3]}.${parts[2]}.${parts[1]}`;
}

function nullableText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function nullableYes(value: YesNo): boolean | null {
  if (value === "evet") return true;
  if (value === "hayir") return false;
  return null;
}

function nullableDate(value: string): string | null {
  const iso = dateInput(value);
  return iso === "" ? null : iso;
}

/** Dedicated `PUT .../eids` body. `eids_expires_at` is included only when it changed (Y-m-d, or null when cleared). */
export function eidsPutBody(draft: EidsDraft, loaded: EidsDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    eids_tapu_durumu: draft.eids_tapu_durumu || null,
    eids_owner_edevlet_access: draft.eids_owner_edevlet_access || null,
    eids_brand_site_publish: nullableYes(draft.eids_brand_site_publish),
    eids_authority_contract_upload: nullableYes(draft.eids_authority_contract_upload),
    eids_code: nullableText(draft.eids_code),
    zemin_sistem_no: nullableText(draft.zemin_sistem_no),
    yevmiye_no: nullableText(draft.yevmiye_no),
    yapi_kayit_belge_no: nullableText(draft.yapi_kayit_belge_no),
    uavt_code: nullableText(draft.uavt_code),
  };
  const nextExpires = nullableDate(draft.eids_expires_at);
  if (nextExpires !== nullableDate(loaded.eids_expires_at)) {
    body.eids_expires_at = nextExpires;
  }
  return body;
}

export function draftMissing(draft: EidsDraft): MissingField[] {
  return REQUIRED.filter((item) => {
    if (item.field === "eids_tapu_durumu") return draft.eids_tapu_durumu === "";
    if (item.field === "tapu_tipi") return draft.tapu_tipi.trim() === "";
    if (item.field === "eids_owner_edevlet_access") return draft.eids_owner_edevlet_access === "";
    if (item.field === "eids_brand_site_publish") return draft.eids_brand_site_publish === "";
    return draft.eids_code.trim() === "";
  });
}

export function missingSummary(missing: unknown): string {
  if (!Array.isArray(missing)) return "";
  const parts: string[] = [];
  for (const item of missing) {
    const row = record(item);
    const message = row ? text(row.message).trim() : "";
    if (message !== "") parts.push(message);
  }
  return parts.join(" ");
}

function sameDraft(left: EidsDraft, right: EidsDraft): boolean {
  return (Object.keys(left) as (keyof EidsDraft)[]).every((key) => left[key] === right[key]);
}

/** Keep the API `missing` list until the form changes, then use the same Turkish messages. */
export function sectionMissing(draft: EidsDraft, loaded: EidsDraft, apiMissing: unknown): string {
  if (sameDraft(draft, loaded)) return missingSummary(apiMissing);
  return missingSummary(draftMissing(draft));
}

export function showRestart(block: Record<string, unknown> | null): boolean {
  if (!block) return false;
  if (typeof block.can_restart === "boolean") return block.can_restart;
  return true;
}

export function eidsAccessMessage(status: number, message: string): string {
  const text = message.trim();
  if (status === 404) return text || "Portföy bulunamadı.";
  if (status === 403) return text || "Bu portföyün EİDS bilgisini görme yetkiniz yok.";
  return text || "EİDS bilgisi alınamadı.";
}

/** 422 with field errors shows the first field text. Otherwise 422 and 409 stay verbatim. */
export function refusalMessage(status: number, message: string, fields?: Record<string, string>): string {
  if (status === 422 && fields) {
    for (const value of Object.values(fields)) {
      const fieldText = value.trim();
      if (fieldText !== "") return fieldText;
    }
  }
  const text = message.trim();
  if (text !== "") return text;
  if (status === 422 || status === 409) return "İşlem reddedildi.";
  return "Kayıt tamamlanamadı.";
}

export function inExpiryWarning(daysLeft: number | null, expired: boolean, exempt: boolean): boolean {
  if (exempt || expired || daysLeft == null || !Number.isFinite(daysLeft)) return false;
  return daysLeft >= 0 && daysLeft <= EIDS_WARN_DAYS;
}

export type EidsRowView = {
  authorized: boolean;
  warningText: string;
  expired: boolean;
  date: string;
};

export function eidsRowView(row: Record<string, unknown>): EidsRowView {
  const authorized = row.eids_authorized === true;
  const expired = row.eids_expired === true;
  const warning = row.eids_expiry_warning === true && !expired;
  const days = typeof row.eids_days_left === "number" && Number.isFinite(row.eids_days_left)
    ? Math.max(0, Math.trunc(row.eids_days_left))
    : null;
  return {
    authorized,
    expired,
    warningText: warning ? (days == null ? "Yetki süresi bitiyor" : `Yetki ${days} gün sonra bitiyor`) : "",
    date: formatEidsDate(row.eids_expires_at),
  };
}

export function eidsWarningCount(payload: unknown): number {
  const body = record(payload);
  if (!body) return 0;
  const read = (source: unknown) => {
    const row = record(source);
    const value = row?.eids_warning_count;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  };
  const count = read(body.meta) ?? read(body.counts);
  return count != null && count > 0 ? count : 0;
}

function eidsExportLabel(row: Record<string, unknown>, authorized: unknown): string {
  if (eidsHidden(row)) return "—";
  const pill = eidsStatePill(row);
  if (pill) return pill;
  if (row.eids_status === "exempt" && eidsDisplayState(row) === null && row.publish_badge !== "exempt") {
    // Eski sunucu yanıtı: muaf durumdaki kayıt «Evet» sayılmaz.
    return "Eski muaf kayıt";
  }
  return authorized === true ? "Evet" : authorized === false ? "Hayır" : "—";
}

export function eidsExportFields(row: Record<string, unknown>): Record<string, string> {
  const view = eidsRowView(row);
  const authorized = row.eids_authorized;
  return {
    eids_authorized_label: eidsExportLabel(row, authorized),
    eids_expires_label: view.date,
    eids_expiry_state: view.expired ? "Yetki süresi doldu" : view.warningText,
  };
}

export type EidsDisplayState = "authorized" | "exempt" | "legacy_exempt" | "none";

/**
 * Ofis içi EİDS gösterim durumu. Değer Reonix yanıtından okunur (eids_display_state);
 * alan yoksa eski yanıtlarda yalnız karar rozeti «exempt» ise «Muaf» gösterilir.
 * Gizlenmiş satırda (başka danışman) null.
 */
export function eidsDisplayState(row: Record<string, unknown>): EidsDisplayState | null {
  if (eidsHidden(row)) return null;
  const state = row.eids_display_state;
  if (state === "authorized" || state === "exempt" || state === "legacy_exempt" || state === "none") return state;
  if (row.publish_badge === "exempt") return "exempt";
  return null;
}

/** Liste/kart pili: «Muaf» veya «Eski muaf kayıt»; diğerlerinde null (✓ gösterimi sürer). */
export function eidsStatePill(row: Record<string, unknown>): "Muaf" | "Eski muaf kayıt" | null {
  const state = eidsDisplayState(row);
  if (state === "exempt") return "Muaf";
  if (state === "legacy_exempt") return "Eski muaf kayıt";
  return null;
}

export const EIDS_STATE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["", "Hepsi"],
  ["authorized", "Yetkili"],
  ["exempt", "Muaf"],
  ["legacy_exempt", "Eski muaf kayıt"],
  ["none", "Yetkisiz"],
];
