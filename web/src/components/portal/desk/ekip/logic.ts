export type PublishChoice = "office" | "yes" | "no";

export function publishChoiceFromApi(value: boolean | null | undefined): PublishChoice {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "office";
}

export function publishChoiceToApi(value: PublishChoice): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

export function publishPermissionLabel(value: boolean | null | undefined): string {
  if (value === true) return "Var";
  if (value === false) return "Yok";
  return "Ofis kuralı";
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items.slice();
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function moveItemBy<T>(items: readonly T[], index: number, direction: "up" | "down"): T[] {
  const to = direction === "up" ? index - 1 : index + 1;
  return moveItem(items, index, to);
}

export type TransferDraft = {
  officeId: string;
  fromUserId: string;
  toUserId: string;
  previewLoaded: boolean;
  previewKey: string;
  selectedCount: number;
};

export function transferKey(officeId: string, fromUserId: string, toUserId: string): string {
  return `${officeId}|${fromUserId}|${toUserId}`;
}

/** Kaydet stays off until both owners differ, this pair's list is loaded, and at least one portfolio is selected. */
export function transferReady(draft: TransferDraft): boolean {
  if (draft.officeId === "" || draft.fromUserId === "" || draft.toUserId === "") return false;
  if (draft.fromUserId === draft.toUserId) return false;
  if (!draft.previewLoaded) return false;
  if (!(draft.selectedCount > 0)) return false;
  return draft.previewKey === transferKey(draft.officeId, draft.fromUserId, draft.toUserId);
}

export type PortfolioSelection = { all: true; excluded: number[] } | { all: false; included: number[] };

export function allSelected(): PortfolioSelection {
  return { all: true, excluded: [] };
}

export function togglePortfolio(sel: PortfolioSelection, id: number): PortfolioSelection {
  if (sel.all) {
    return sel.excluded.includes(id)
      ? { all: true, excluded: sel.excluded.filter((item) => item !== id) }
      : { all: true, excluded: [...sel.excluded, id] };
  }
  return sel.included.includes(id)
    ? { all: false, included: sel.included.filter((item) => item !== id) }
    : { all: false, included: [...sel.included, id] };
}

export function toggleAll(sel: PortfolioSelection): PortfolioSelection {
  if (selectionIsFull(sel)) return { all: false, included: [] };
  return allSelected();
}

export function isPortfolioChecked(sel: PortfolioSelection, id: number): boolean {
  if (sel.all) return !sel.excluded.includes(id);
  return sel.included.includes(id);
}

export function selectionCount(sel: PortfolioSelection, total: number): number {
  if (sel.all) return Math.max(0, total - sel.excluded.length);
  return sel.included.length;
}

export function selectionIsFull(sel: PortfolioSelection): boolean {
  return sel.all && sel.excluded.length === 0;
}

/** Full selection sends nothing (move all). Explicit sends included ids. All-with-excluded needs every id. */
export function transferPortfolioIds(sel: PortfolioSelection, allIds?: number[]): number[] | null {
  if (selectionIsFull(sel)) return null;
  if (!sel.all) return uniqueSorted(sel.included);
  if (allIds === undefined) return [];
  const excluded = new Set(sel.excluded);
  return uniqueSorted(allIds.filter((id) => !excluded.has(id)));
}

function uniqueSorted(ids: number[]): number[] {
  return [...new Set(ids)].sort((left, right) => left - right);
}

const MYK_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png"]);
const MYK_MAX_BYTES = 10 * 1024 * 1024;

export function mykFileError(file: { name: string; size: number }): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!MYK_EXTENSIONS.has(extension)) return "Belge pdf, jpg veya png olmalı.";
  if (file.size > MYK_MAX_BYTES) return "Belge en fazla 10 MB olabilir.";
  return null;
}

export function mykExpired(validUntil: string | null | undefined, today: string): boolean {
  if (!validUntil) return false;
  return validUntil < today;
}

/** Reonix `desk/team` rejects `per_page` above 50. */
export const TEAM_PAGE_SIZE = 50;

export function teamListParams(input: {
  office_id: string;
  status?: string;
  q?: string;
  page?: number;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (input.office_id !== "") params.set("office_id", input.office_id);
  if (input.status) params.set("status", input.status);
  if (input.q) params.set("q", input.q);
  if (typeof input.page === "number" && Number.isFinite(input.page) && input.page > 0) {
    params.set("page", String(Math.floor(input.page)));
  }
  params.set("per_page", String(TEAM_PAGE_SIZE));
  return params;
}

/** Next page, or null when this page is the last, short, or empty. */
export function nextTeamPage(meta: PageMeta, loadedOnThisPage: number): number | null {
  const pageSize = meta.per_page > 0 ? meta.per_page : TEAM_PAGE_SIZE;
  if (loadedOnThisPage <= 0 || loadedOnThisPage < pageSize) return null;
  if (meta.total_pages > 0 && meta.current_page >= meta.total_pages) return null;
  return meta.current_page + 1;
}

export function actionErrorMessage(errors: Record<string, string>, message: string): string {
  const owner = errors.user_id?.trim() ?? "";
  if (owner !== "") return owner;
  for (const value of Object.values(errors)) {
    const text = value.trim();
    if (text !== "") return text;
  }
  return message;
}

const MEMBERSHIP_FIELD_KEYS = ["role_id", "title_id", "branch_id", "ttbs_no", "myk_no"] as const;

/** Membership keys stay on their controls. last_owner (`user_id`) also sits under Yetkisi and in the banner. */
export function membershipDialogErrors(
  errors: Record<string, string>,
  message: string,
): { banner: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  for (const key of MEMBERSHIP_FIELD_KEYS) {
    const text = errors[key]?.trim() ?? "";
    if (text !== "") fields[key] = text;
  }
  const owner = errors.user_id?.trim() ?? "";
  if (owner !== "" && (fields.role_id ?? "") === "") fields.role_id = owner;

  const membership = new Set<string>(MEMBERSHIP_FIELD_KEYS);
  let banner = owner;
  if (banner === "") {
    for (const [key, value] of Object.entries(errors)) {
      if (key === "user_id" || membership.has(key)) continue;
      const text = value.trim();
      if (text !== "") {
        banner = text;
        break;
      }
    }
  }
  if (banner === "" && Object.keys(fields).length === 0) banner = message;
  return { banner, fields };
}

/** Field note wins. The same sentence is not repeated in the banner. */
export function confirmDialogErrors(
  errors: Record<string, string>,
  message: string,
): { banner: string; field: string } {
  const field = actionErrorMessage(errors, "");
  return { banner: field !== "" ? "" : message, field };
}

export type PageMeta = {
  current_page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
};

export function readPageMeta(body: unknown): PageMeta {
  const record = asRecord(body);
  const source = asRecord(record.meta).current_page != null || asRecord(record.meta).total_items != null
    ? asRecord(record.meta)
    : asRecord(record.pagination);
  return {
    current_page: positive(source.current_page, 1),
    per_page: positive(source.per_page, 20),
    total_items: positive(source.total_items, 0),
    total_pages: positive(source.total_pages, 0),
  };
}

function positive(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}
