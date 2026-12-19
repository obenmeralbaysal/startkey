export type MykDocument = {
  valid_until: string | null;
  original_name: string | null;
};

export type TeamUser = {
  user_id: number;
  office_id: number;
  office_name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: string;
  role_id: number | null;
  title_id: number | null;
  title_name: string;
  branch_id: number | null;
  branch_name: string;
  ttbs_no: string;
  myk_no: string;
  status: "active" | "passive";
  suspended_at: string | null;
  can_publish_without_approval: boolean | null;
  portfolio_count: number;
  myk_document: MykDocument | null;
  has_photo: boolean;
};

export type Inventory = {
  portfolio_count: number;
  active_portfolio_count: number;
  contact_count: number;
  candidates: { user_id: number; name: string }[];
};

export type TitleRow = {
  id: number;
  name: string;
  translations: { tr: string; en: string; de: string; ru: string };
  sort_order: number;
  user_count: number;
};

export type RegionRow = {
  id: number;
  name: string;
  province: string;
  district: string;
  office_ids: number[];
  office_count: number;
};

export function personName(user: Pick<TeamUser, "first_name" | "last_name">): string {
  return [user.first_name, user.last_name].filter((part) => part !== "").join(" ") || "—";
}

export function readUsers(value: unknown): TeamUser[] {
  if (!Array.isArray(value)) return [];
  return value.map(readUser).filter((user): user is TeamUser => user !== null);
}

export function readUser(value: unknown): TeamUser | null {
  const record = asRecord(value);
  const userId = numberOrNull(record.user_id);
  const officeId = numberOrNull(record.office_id);
  if (userId === null || officeId === null) return null;
  const document = asRecord(record.myk_document);
  const hasDocument = record.myk_document && typeof record.myk_document === "object";
  return {
    user_id: userId,
    office_id: officeId,
    office_name: text(record.office_name),
    first_name: text(record.first_name),
    last_name: text(record.last_name),
    email: text(record.email),
    phone: text(record.phone),
    role: text(record.role),
    role_id: numberOrNull(record.role_id),
    title_id: numberOrNull(record.title_id),
    title_name: text(record.title_name),
    branch_id: numberOrNull(record.branch_id),
    branch_name: text(record.branch_name),
    ttbs_no: text(record.ttbs_no),
    myk_no: text(record.myk_no),
    status: record.status === "passive" ? "passive" : "active",
    suspended_at: text(record.suspended_at) || null,
    can_publish_without_approval: record.can_publish_without_approval === true ? true : record.can_publish_without_approval === false ? false : null,
    portfolio_count: numberOrNull(record.portfolio_count) ?? 0,
    myk_document: hasDocument
      ? { valid_until: text(document.valid_until) || null, original_name: text(document.original_name) || null }
      : null,
    has_photo: record.has_photo === true,
  };
}

export function readInventory(value: unknown): Inventory {
  const record = asRecord(value);
  const candidates = Array.isArray(record.candidates) ? record.candidates : [];
  return {
    portfolio_count: numberOrNull(record.portfolio_count) ?? 0,
    active_portfolio_count: numberOrNull(record.active_portfolio_count) ?? 0,
    contact_count: numberOrNull(record.contact_count) ?? 0,
    candidates: candidates.flatMap((item) => {
      const row = asRecord(item);
      const userId = numberOrNull(row.user_id);
      if (userId === null) return [];
      return [{ user_id: userId, name: text(row.name) || "Danışman" }];
    }),
  };
}

export function readTitles(value: unknown): TitleRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const record = asRecord(item);
    const id = numberOrNull(record.id);
    if (id === null) return [];
    const translations = asRecord(record.translations);
    return [{
      id,
      name: text(record.name),
      translations: {
        tr: text(translations.tr),
        en: text(translations.en),
        de: text(translations.de),
        ru: text(translations.ru),
      },
      sort_order: numberOrNull(record.sort_order) ?? 0,
      user_count: numberOrNull(record.user_count) ?? 0,
    }];
  });
}

export function readRegions(value: unknown): RegionRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const record = asRecord(item);
    const id = numberOrNull(record.id);
    if (id === null) return [];
    const officeIds = Array.isArray(record.office_ids)
      ? record.office_ids.map((officeId) => Number(officeId)).filter((officeId) => Number.isFinite(officeId) && officeId > 0)
      : [];
    return [{
      id,
      name: text(record.name),
      province: text(record.province),
      district: text(record.district),
      office_ids: officeIds,
      office_count: numberOrNull(record.office_count) ?? officeIds.length,
    }];
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOrNull(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return null;
  return Math.floor(parsed);
}
