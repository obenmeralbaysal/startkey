export type PublishOffice = {
  activation_docs_required?: boolean | null;
};

/** Documents are required unless the office has explicitly turned the setting off. */
export function activationDocsRequired(office: PublishOffice | null | undefined): boolean {
  return office?.activation_docs_required !== false;
}

/** 6B: the confirm modal is only shown when documents are required. */
export function requiresPublishConfirm(office: PublishOffice | null | undefined): boolean {
  return activationDocsRequired(office);
}

export const WEB_PUBLISH_CHANNELS = ["unpublished", "requested", "published"] as const;

export type WebPublishChannel = (typeof WEB_PUBLISH_CHANNELS)[number];

/** What the office can do next. Activation and publish are separate clicks. */
export type ListingAction = "activate" | "publish" | "awaiting" | "published";

export type ListingActionCopy = {
  activate: string;
  publish: string;
  awaiting: string;
  published: string;
};

const CHANNELS = new Set<string>(WEB_PUBLISH_CHANNELS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function channelValue(value: unknown): WebPublishChannel | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return CHANNELS.has(normalized) ? normalized as WebPublishChannel : null;
}

function requestedAt(value: unknown): boolean {
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "number") return Number.isFinite(value);
  return false;
}

function listed(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

/**
 * Web channel, in order: publish_channels.web.status, catalogue_publish_status,
 * catalogue_publish_requested_at, then is_listed. A bare active status is unpublished.
 */
export function webPublishChannel(portfolio: unknown): WebPublishChannel {
  if (!isRecord(portfolio)) return "unpublished";
  const channels = portfolio.publish_channels;
  if (isRecord(channels)) {
    const web = channels.web;
    const fromWeb = isRecord(web) ? channelValue(web.status) : channelValue(web);
    if (fromWeb) return fromWeb;
  }
  const catalogue = channelValue(portfolio.catalogue_publish_status);
  if (catalogue) return catalogue;
  if (requestedAt(portfolio.catalogue_publish_requested_at)) return "requested";
  if (listed(portfolio.is_listed)) return "published";
  return "unpublished";
}

export function portfolioIsActive(portfolio: unknown): boolean {
  if (!isRecord(portfolio)) return false;
  const status = String(portfolio.status ?? "").trim().toLowerCase();
  return status === "active" || status === "aktif";
}

/** Not active → activate. Active uses the web channel; listed/published is not a new request. */
export function listingGateAction(portfolio: unknown): ListingAction {
  if (!portfolioIsActive(portfolio)) return "activate";
  const channel = webPublishChannel(portfolio);
  if (channel === "requested") return "awaiting";
  if (channel === "published") return "published";
  return "publish";
}

export function listingActionLabel(action: ListingAction, copy: ListingActionCopy): string {
  return copy[action];
}
