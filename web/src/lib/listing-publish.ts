/** Labels and messages for the web listing control. The portfolio state stays on the upstream payload. */

export type ListingView = "off" | "pending" | "live";

export type ListingAction = "publish" | "unpublish";

export const LISTING_STATUS_LABEL: Record<ListingView, string> = {
  off: "Yayında değil",
  pending: "Yayın onayı bekliyor",
  live: "Yayında",
};

export const LISTING_BUTTON_LABEL = {
  publish: "Yayına gönder",
  unpublish: "Yayından kaldır",
  withdraw: "Yayın talebini kaldır",
} as const;

export const LISTING_RESULT = {
  requested: "Yayın talebi iletildi.",
  published: "Web sitesinde yayınlandı.",
  removed: "Web sitesinden kaldırıldı.",
} as const;

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as RecordValue;
}

export function isListedFlag(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

/** `publish_channels.web.status` wins. `requested` stays pending even if `is_listed` is set. */
export function listingView(row: unknown): ListingView {
  const record = asRecord(row);
  const web = asRecord(asRecord(record?.publish_channels)?.web);
  const status = web?.status;
  if (status === "requested") return "pending";
  if (status === "published" || isListedFlag(record?.is_listed)) return "live";
  return "off";
}

export function listingStatusLabel(view: ListingView): string {
  return LISTING_STATUS_LABEL[view];
}

/** Pending approval is withdrawn with unpublish. The label is not a second publish. */
export function listingButton(view: ListingView): { action: ListingAction; label: string } {
  if (view === "live") return { action: "unpublish", label: LISTING_BUTTON_LABEL.unpublish };
  if (view === "pending") return { action: "unpublish", label: LISTING_BUTTON_LABEL.withdraw };
  return { action: "publish", label: LISTING_BUTTON_LABEL.publish };
}

function responseData(payload: unknown): unknown {
  const body = asRecord(payload);
  return asRecord(body?.data) ?? body;
}

/** Prefer the upstream `message`. Otherwise choose from the returned channel. */
export function listingSuccessMessage(payload: unknown, action: ListingAction): string {
  const message = asRecord(payload)?.message;
  if (typeof message === "string" && message.trim() !== "") return message.trim();
  if (action === "unpublish") return LISTING_RESULT.removed;
  return listingView(responseData(payload)) === "pending" ? LISTING_RESULT.requested : LISTING_RESULT.published;
}

function firstText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    const text = firstText(item);
    if (text) return text;
  }
  return "";
}

/** 422: `errors.is_listed[0]`, then `message`. */
export function listingErrorMessage(payload: unknown, fallback = "Yayın tamamlanamadı."): string {
  const body = asRecord(payload);
  if (!body) return fallback;
  const listed = firstText(asRecord(body.errors)?.is_listed);
  if (listed) return listed;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  return message || fallback;
}
