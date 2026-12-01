import assert from "node:assert/strict";
import test from "node:test";

import {
  activationDocsRequired,
  listingActionLabel,
  listingGateAction,
  requiresPublishConfirm,
  webPublishChannel,
  type ListingActionCopy,
} from "./listing-publish-gate.ts";

const labels: ListingActionCopy = {
  activate: "Aktife al",
  publish: "Yayına gönder",
  awaiting: "Onay bekleniyor",
  published: "Yayında",
};

test("activation documents default to required and can be turned off", () => {
  assert.equal(activationDocsRequired(undefined), true);
  assert.equal(activationDocsRequired({}), true);
  assert.equal(activationDocsRequired({ activation_docs_required: null }), true);
  assert.equal(activationDocsRequired({ activation_docs_required: true }), true);
  assert.equal(activationDocsRequired({ activation_docs_required: false }), false);
  assert.equal(requiresPublishConfirm({ activation_docs_required: true }), true);
  assert.equal(requiresPublishConfirm({ activation_docs_required: false }), false);
});

test("web channel prefers publish_channels, then catalogue fields, then is_listed", () => {
  assert.equal(webPublishChannel(undefined), "unpublished");
  assert.equal(webPublishChannel({ status: "active" }), "unpublished");
  assert.equal(webPublishChannel({ status: "active", is_listed: false }), "unpublished");
  assert.equal(webPublishChannel({ status: "prospect", is_listed: true }), "published");
  assert.equal(webPublishChannel({ is_listed: 1 }), "published");
  assert.equal(webPublishChannel({ catalogue_publish_requested_at: "2026-12-01T00:00:00Z" }), "requested");
  assert.equal(webPublishChannel({ catalogue_publish_requested_at: "" }), "unpublished");
  assert.equal(webPublishChannel({ catalogue_publish_status: "published", catalogue_publish_requested_at: "2026-12-01" }), "published");
  assert.equal(webPublishChannel({ catalogue_publish_status: "unpublished" }), "unpublished");
  assert.equal(webPublishChannel({
    publish_channels: { web: { status: "requested" } },
    catalogue_publish_status: "published",
    is_listed: true,
  }), "requested");
  assert.equal(webPublishChannel({ publish_channels: { web: { status: "Published" } } }), "published");
  assert.equal(webPublishChannel({ publish_channels: { web: "unpublished" } }), "unpublished");
});

test("listing action splits activate from publish and does not treat active as requested", () => {
  assert.equal(listingGateAction({ status: "prospect" }), "activate");
  assert.equal(listingGateAction({ status: "active" }), "publish");
  assert.equal(listingGateAction({ status: "aktif" }), "publish");
  assert.equal(listingGateAction({ status: "active", publish_channels: { web: { status: "requested" } } }), "awaiting");
  assert.equal(listingGateAction({ status: "active", catalogue_publish_requested_at: "2026-12-01" }), "awaiting");
  assert.equal(listingGateAction({ status: "active", is_listed: true }), "published");
  assert.equal(listingGateAction({ status: "active", publish_channels: { web: { status: "published" } } }), "published");
  assert.equal(listingGateAction({ status: "draft", is_listed: true }), "activate");
  assert.equal(listingActionLabel("activate", labels), "Aktife al");
  assert.equal(listingActionLabel("publish", labels), "Yayına gönder");
  assert.equal(listingActionLabel("awaiting", labels), "Onay bekleniyor");
  assert.equal(listingActionLabel("published", labels), "Yayında");
  assert.equal(listingActionLabel(listingGateAction({ status: "active" }), labels), "Yayına gönder");
  assert.notEqual(listingActionLabel("activate", labels), listingActionLabel("publish", labels));
});
