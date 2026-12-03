export const TRAINING_FILTERS = {
  country: "",
  city: "",
  district: "",
  status: "",
  date_from: "",
  date_to: "",
  q: "",
} as const;

export const AWARD_TABS = [
  { id: "active_published", label: "Aktif Dönem Yayında Olanlar" },
  { id: "active_unpublished", label: "Aktif Dönem Yayında Olmayanlar" },
  { id: "completed", label: "Tamamlanmışlar" },
  { id: "past_completed", label: "Geçmiş Dönem Tamamlananlar" },
  { id: "past_incomplete", label: "Geçmiş Dönem Tamamlanmayanlar" },
] as const;

export const CALC_RULES = [
  { id: "top_gci", label: "Ciro (üst sıra)" },
  { id: "top_closings", label: "İşlem (üst sıra)" },
  { id: "manual", label: "Manuel" },
] as const;

export type EducationRow = Record<string, unknown>;

/** Desk education writes: super admin or franchise_admin. franchise_staff stays read-only. */
export function canWriteEducation(user: unknown): boolean {
  if (educationWriter(user)) return true;
  return educationWriter(nestedEducationUser(user));
}

const KIND_LABEL: Record<string, string> = {
  egitim: "Eğitim",
  seminer: "Seminer",
  aktivite: "Aktivite",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  completed: "Tamamlandı",
  cancelled: "İptal",
};

const PARTICIPANT_LABEL: Record<string, string> = {
  applied: "Başvurdu",
  approved: "Onaylandı",
  attended: "Katıldı",
  rejected: "Reddedildi",
  cancelled: "İptal",
};

const SOURCE_LABEL: Record<string, string> = {
  hq: "Merkez",
  web: "Web",
  inbox: "Gelen kutusu",
  office: "Ofis",
};

export function localeText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;
  if (typeof record.tr === "string" && record.tr.trim()) return record.tr.trim();
  for (const locale of ["en", "de", "ru", "ar"]) {
    if (typeof record[locale] === "string" && record[locale].trim()) return String(record[locale]).trim();
  }
  return "";
}

export function kindLabel(value: unknown): string {
  return typeof value === "string" ? (KIND_LABEL[value] ?? value) : "";
}

export function statusLabel(status: unknown, fromApi?: unknown): string {
  if (typeof fromApi === "string" && fromApi.trim()) return fromApi.trim();
  return typeof status === "string" ? (STATUS_LABEL[status] ?? status) : "";
}

export function participantStatusLabel(value: unknown): string {
  return typeof value === "string" ? (PARTICIPANT_LABEL[value] ?? value) : "";
}

export function sourceLabel(value: unknown): string {
  return typeof value === "string" ? (SOURCE_LABEL[value] ?? value) : "";
}

export function applicationOpenLabel(value: unknown): string {
  if (value === true || value === 1 || value === "1") return "Başvuru açık";
  if (value === false || value === 0 || value === "0") return "Başvuru kapalı";
  return "";
}

export function rowsOf(payload: unknown): EducationRow[] {
  const root = record(payload);
  const data = record(root.data);
  const list = Array.isArray(data.rows) ? data.rows : Array.isArray(root.rows) ? root.rows : Array.isArray(root.data) ? root.data : [];
  return list.filter(isRow);
}

export function pageMeta(payload: unknown): { page: number; perPage: number; total: number } {
  const root = record(payload);
  const data = record(root.data);
  const meta = record(data.meta ?? root.meta ?? root.pagination);
  return {
    page: positive(meta.page ?? meta.current_page, 1),
    perPage: positive(meta.per_page, 20),
    total: positive(meta.total ?? meta.total_items, 0),
  };
}

export function errorMessage(payload: unknown, fallback = "İşlem tamamlanamadı."): string {
  const root = record(payload);
  if (typeof root.message === "string" && root.message.trim()) return root.message.trim();
  const errors = record(root.errors);
  for (const value of Object.values(errors)) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) return value[0].trim();
  }
  return fallback;
}

export function listQuery(filters: Record<string, string>, page: number, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("per_page", "20");
  for (const [key, value] of Object.entries({ ...extra, ...filters })) {
    if (value.trim()) params.set(key, value.trim());
  }
  return params.toString();
}

export function participantExportPath(id: number, filters: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  for (const key of ["status", "q"]) {
    const value = filters[key]?.trim() ?? "";
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return `/api/v1/portal/desk/education/trainings/${id}/participants/export${query ? `?${query}` : ""}`;
}

export function locationText(row: EducationRow): string {
  return [row.country, row.city, row.district].filter((part): part is string => typeof part === "string" && part.trim() !== "").join(" / ");
}

export function scheduleText(row: EducationRow): string {
  const start = stamp(row.starts_at);
  const end = stamp(row.ends_at);
  return [start, end].filter(Boolean).join(" – ");
}

export function toIso(value: string): string {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return `${text}:00`;
  return text;
}

export function fromIsoLocal(value: unknown): string {
  if (typeof value !== "string") return "";
  if (value.length >= 16 && value.includes("T")) return value.slice(0, 16);
  return value.slice(0, 10);
}

export function currentYearPeriod(today = new Date()): { period_start: string; period_end: string } {
  const year = today.getFullYear();
  return { period_start: `${year}-01-01`, period_end: `${year}-12-31` };
}

export function formatIsoDate(today: Date): string {
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export function isManualPeriodLock(row: EducationRow): boolean {
  return row.period_locked === true || row.period_locked === 1 || row.period_locked === "1";
}

export function periodEndIso(row: EducationRow): string {
  const end = typeof row.period_end === "string" ? row.period_end.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : "";
}

export function isPeriodEnded(row: EducationRow, today = new Date()): boolean {
  const end = periodEndIso(row);
  return end !== "" && end < formatIsoDate(today);
}

export function isPeriodLocked(row: EducationRow, today = new Date()): boolean {
  return isManualPeriodLock(row) || isPeriodEnded(row, today);
}

/** Super admin may unlock only a manual lock whose end date has not passed. */
export function canUnlockPeriod(row: EducationRow, today = new Date()): boolean {
  return isManualPeriodLock(row) && !isPeriodEnded(row, today);
}

export function formatTrDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function periodClosedMessage(row: EducationRow, today = new Date()): string {
  if (!isPeriodEnded(row, today)) return "";
  const label = formatTrDate(periodEndIso(row));
  return label ? `Dönem bitti (${label}), değişiklik kapalı.` : "";
}

export function partyName(name: unknown, id: unknown): string {
  if (typeof name === "string" && name.trim()) return name.trim();
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  if (typeof id === "string" && id.trim()) return id.trim();
  return "—";
}

export function memberParty(row: EducationRow): { office: string; user: string } {
  return {
    office: partyName(row.office_name, row.office_id),
    user: partyName(row.user_name, row.user_id),
  };
}

export type AwardGrantView = {
  id: string;
  office: string;
  advisor: string;
  period: string;
  note: string;
};

export function awardGrants(payload: unknown): { present: boolean; grants: AwardGrantView[] } {
  const list = grantList(payload);
  if (!list) return { present: false, grants: [] };
  return { present: true, grants: list.filter(isRow).map(grantView).filter((grant) => grant.id !== "") };
}

const AWARD_GRANT_PAGE_CAP = 100;

export async function collectAwardGrants(
  fetchPage: (page: number, perPage: number) => Promise<unknown>,
  perPage = 100,
): Promise<AwardGrantView[]> {
  const size = Math.min(100, Math.max(1, Math.floor(perPage) || 100));
  const grants: AwardGrantView[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= AWARD_GRANT_PAGE_CAP; page += 1) {
    const payload = await fetchPage(page, size);
    const parsed = awardGrants(payload);
    if (page === 1 && !parsed.present) {
      throw new Error("Hakediş listesi alınamadı.");
    }
    let added = 0;
    for (const grant of parsed.grants) {
      if (seen.has(grant.id)) continue;
      seen.add(grant.id);
      grants.push(grant);
      added += 1;
    }
    const total = pageMeta(payload).total;
    if (added === 0 || total <= 0 || grants.length >= total) break;
  }

  return grants;
}

const DESK_ADVISOR_PAGE_CAP = 50;

/** Same shape as the office AdvisorOption. Kept local so this module stays free of the office client. */
export type DeskAdvisor = { id: number; name: string };

export async function collectDeskAdvisors(
  fetchPage: (page: number, perPage: number) => Promise<unknown>,
  perPage = 50,
): Promise<DeskAdvisor[]> {
  const size = Math.min(50, Math.max(1, Math.floor(perPage) || 50));
  const advisors: DeskAdvisor[] = [];
  const seen = new Set<number>();

  for (let page = 1; page <= DESK_ADVISOR_PAGE_CAP; page += 1) {
    const payload = await fetchPage(page, size);
    let added = 0;
    for (const row of advisorRows(payload)) {
      const option = deskAdvisor(row);
      if (!option || seen.has(option.id)) continue;
      seen.add(option.id);
      advisors.push(option);
      added += 1;
    }
    const total = advisorTotal(payload);
    if (added === 0) break;
    if (total === null) continue;
    if (total <= 0 || advisors.length >= total) break;
  }

  return advisors;
}

export function exportFailureMessage(
  status: number,
  body: string,
  generic = "Excel dosyası hazırlanamadı. Tekrar deneyin.",
): string {
  let message = "";
  try {
    const parsed = JSON.parse(body) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const value = (parsed as Record<string, unknown>).message;
      if (typeof value === "string") message = value.trim();
    }
  } catch {
    message = "";
  }
  if (message) return message;
  if (status === 422) return "Bu eğitimde indirilecek katılımcı yok.";
  return generic;
}

export function videoUrlError(url: string): string | null {
  const value = url.trim();
  if (!value.startsWith("https://")) return "Video adresi https ile başlamalı.";
  if (/[<>]|script/i.test(value)) return "Video adresi geçersiz.";
  return null;
}

export function trainingErrors(input: {
  titleTr: string;
  startsAt: string;
  endsAt: string;
  isOnline: boolean;
  onlineUrl: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.titleTr.trim()) errors.titleTr = "Başlık (TR) gerekli.";
  if (!input.startsAt) errors.startsAt = "Başlangıç tarihi gerekli.";
  if (!input.endsAt) errors.endsAt = "Bitiş tarihi gerekli.";
  if (input.startsAt && input.endsAt && input.endsAt < input.startsAt) errors.endsAt = "Bitiş, başlangıçtan önce olamaz.";
  if (input.isOnline && input.onlineUrl.trim() && !input.onlineUrl.trim().startsWith("https://")) {
    errors.onlineUrl = "Bağlantı https ile başlamalı.";
  }
  return errors;
}

export function isManualAward(row: EducationRow, categories: readonly EducationRow[]): boolean {
  if (row.calc_type === "manual") return true;
  const category = categories.find((item) => String(item.id) === String(row.category_id));
  return category?.calc_type === "manual";
}

export function flattenFields(fields: Record<string, unknown>, prefix = ""): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(fields)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(...flattenFields(value as Record<string, unknown>, name));
      continue;
    }
    if (typeof value === "boolean") {
      out.push([name, value ? "1" : "0"]);
      continue;
    }
    if (value !== undefined && value !== null && String(value) !== "") out.push([name, String(value)]);
  }
  return out;
}

export type OwnTraining = {
  id: string;
  title: string;
  kind: string;
  startsAt: string;
  status: string;
  participation: string;
  online: string;
};

export function ownTrainings(payload: unknown): OwnTraining[] {
  return rowsOf(payload).map((row) => ({
    id: String(row.id ?? ""),
    title: localeText(row.title),
    kind: kindLabel(row.kind),
    startsAt: stamp(row.starts_at),
    status: statusLabel(row.status, row.status_label),
    participation: participantStatusLabel(row.participation_status),
    online: row.is_online === true || row.is_online === 1 ? "Çevrimiçi" : "Yüz yüze",
  }));
}

export type OwnAward = { id: string; title: string; period: string; grantedAt: string; badge: string };

export function ownAwards(payload: unknown): OwnAward[] {
  return rowsOf(payload).map((row) => ({
    id: String(row.id ?? ""),
    title: localeText(row.title_i18n) || localeText(row.title),
    period: typeof row.period === "string" ? row.period : [row.period_start, row.period_end].filter((part) => typeof part === "string" && part).join(" – "),
    grantedAt: stamp(row.granted_at),
    badge: typeof row.badge_icon === "string" ? row.badge_icon : "",
  }));
}

export type OwnClub = { id: string; name: string; kind: string };

export function ownClubs(payload: unknown): OwnClub[] {
  return rowsOf(payload).map((row) => ({
    id: String(row.id ?? ""),
    name: localeText(row.name) || localeText(row.title),
    kind: row.kind === "periodic" ? "Dönemsel" : row.kind === "unlimited" ? "Süresiz" : kindLabel(row.kind),
  }));
}

function educationWriter(user: unknown): boolean {
  if (!user || typeof user !== "object" || Array.isArray(user)) return false;
  const record = user as Record<string, unknown>;
  if (record.is_admin === true) return true;
  return record.role === "franchise_admin" || record.role_slug === "franchise_admin";
}

function nestedEducationUser(user: unknown): unknown {
  if (!user || typeof user !== "object" || Array.isArray(user)) return null;
  const record = user as Record<string, unknown>;
  const data = record.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const nested = data as Record<string, unknown>;
    if (nested.user && typeof nested.user === "object") return nested.user;
  }
  if (record.user && typeof record.user === "object" && !Array.isArray(record.user)) return record.user;
  return null;
}

function record(value: unknown): EducationRow {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as EducationRow;
  return {};
}

function isRow(value: unknown): value is EducationRow {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function positive(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

function stamp(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 16).replace("T", " ") : "";
}

function advisorRows(payload: unknown): EducationRow[] {
  const root = record(payload);
  if (Array.isArray(root.data)) return root.data.filter(isRow);
  const data = record(root.data);
  if (Array.isArray(data.data)) return data.data.filter(isRow);
  if (Array.isArray(data.rows)) return data.rows.filter(isRow);
  if (Array.isArray(root.rows)) return root.rows.filter(isRow);
  return [];
}

function advisorTotal(payload: unknown): number | null {
  const root = record(payload);
  const data = record(root.data);
  const bags = [record(root.pagination), record(data.pagination), record(root.meta), record(data.meta)];
  for (const key of ["total_items", "total"] as const) {
    for (const bag of bags) {
      if (Object.prototype.hasOwnProperty.call(bag, key)) return finiteTotal(bag[key]);
    }
  }
  return null;
}

function finiteTotal(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

function deskAdvisor(row: EducationRow): DeskAdvisor | null {
  const id = advisorId(row.id ?? row.user_id);
  if (id === null) return null;
  const first = typeof row.first_name === "string" ? row.first_name.trim() : "";
  const last = typeof row.last_name === "string" ? row.last_name.trim() : "";
  const person = `${first} ${last}`.trim();
  const email = typeof row.email === "string" ? row.email.trim() : "";
  return { id, name: person || email || String(id) };
}

function advisorId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return Number(value);
  return null;
}

function grantList(payload: unknown): unknown[] | null {
  const root = record(payload);
  if (Array.isArray(root.grants)) return root.grants;
  if (Array.isArray(root.rows)) return root.rows;
  if (Array.isArray(root.data)) return root.data;
  const data = record(root.data);
  if (Array.isArray(data.grants)) return data.grants;
  if (Array.isArray(data.rows)) return data.rows;
  const award = record(data.award ?? root.award);
  if (Array.isArray(award.grants)) return award.grants;
  return null;
}

function grantView(row: EducationRow): AwardGrantView {
  const id = row.id ?? row.grant_id;
  const start = typeof row.period_start === "string" ? row.period_start.slice(0, 10) : "";
  const end = typeof row.period_end === "string" ? row.period_end.slice(0, 10) : "";
  const period = typeof row.period === "string" && row.period.trim()
    ? row.period.trim()
    : [start, end].filter(Boolean).join(" – ") || (typeof row.granted_at === "string" ? row.granted_at.slice(0, 10) : "");
  const note = typeof row.notes === "string" && row.notes.trim()
    ? row.notes.trim()
    : typeof row.note === "string" ? row.note.trim() : "";
  return {
    id: typeof id === "string" || typeof id === "number" ? String(id) : "",
    office: partyName(row.office_name, row.office_id),
    advisor: partyName(row.user_name, row.user_id),
    period,
    note,
  };
}
