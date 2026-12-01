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
};

export function transferKey(officeId: string, fromUserId: string, toUserId: string): string {
  return `${officeId}|${fromUserId}|${toUserId}`;
}

/** Kaydet stays off until both owners differ and the preview matches this pair. */
export function transferReady(draft: TransferDraft): boolean {
  if (draft.officeId === "" || draft.fromUserId === "" || draft.toUserId === "") return false;
  if (draft.fromUserId === draft.toUserId) return false;
  if (!draft.previewLoaded) return false;
  return draft.previewKey === transferKey(draft.officeId, draft.fromUserId, draft.toUserId);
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
