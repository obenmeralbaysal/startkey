import assert from "node:assert/strict";
import test from "node:test";

import {
  LISTING_RESULT,
  listingButton,
  listingErrorMessage,
  listingStatusLabel,
  listingSuccessMessage,
  listingView,
} from "./listing-publish.ts";

test("web channel status picks the badge; requested stays pending", () => {
  assert.equal(listingView({ publish_channels: { web: { status: "unpublished" } }, is_listed: false }), "off");
  assert.equal(listingView({ publish_channels: { web: { status: "requested" } }, is_listed: false }), "pending");
  assert.equal(listingView({ publish_channels: { web: { status: "requested" } }, is_listed: true }), "pending");
  assert.equal(listingView({ publish_channels: { web: { status: "published" } }, is_listed: false }), "live");
  assert.equal(listingView({ publish_channels: { web: { status: "unpublished" } }, is_listed: true }), "live");
  assert.equal(listingView({ publish_channels: { web: { status: "unpublished" } }, is_listed: 1 }), "live");
  assert.equal(listingView({ is_listed: true }), "live");
  assert.equal(listingView({}), "off");
  assert.equal(listingView(null), "off");
  assert.equal(listingStatusLabel("off"), "Yayında değil");
  assert.equal(listingStatusLabel("pending"), "Yayın onayı bekliyor");
  assert.equal(listingStatusLabel("live"), "Yayında");
});

test("the button is send, remove, or withdraw; pending is not another send", () => {
  assert.deepEqual(listingButton("off"), { action: "publish", label: "Yayına gönder" });
  assert.deepEqual(listingButton("live"), { action: "unpublish", label: "Yayından kaldır" });
  assert.deepEqual(listingButton("pending"), { action: "unpublish", label: "Yayın talebini kaldır" });
  assert.notEqual(listingButton("pending").label, "Yayına gönder");
  assert.notEqual(listingButton("pending").label, "Talebi geri çek");
});

test("success text uses the upstream message, then the channel", () => {
  const requested = {
    message: "Yayın talebi iletildi.",
    data: { publish_channels: { web: { status: "requested" } }, is_listed: false },
  };
  const published = {
    message: "Web sitesinde yayınlandı.",
    data: { publish_channels: { web: { status: "published" } }, is_listed: true },
  };
  assert.equal(listingSuccessMessage(requested, "publish"), "Yayın talebi iletildi.");
  assert.equal(listingSuccessMessage(published, "publish"), "Web sitesinde yayınlandı.");
  assert.equal(listingSuccessMessage({ message: "Web sitesinden kaldırıldı.", data: {} }, "unpublish"), "Web sitesinden kaldırıldı.");
  assert.equal(listingSuccessMessage({ data: requested.data }, "publish"), LISTING_RESULT.requested);
  assert.equal(listingSuccessMessage({ data: published.data }, "publish"), LISTING_RESULT.published);
  assert.equal(listingSuccessMessage({ data: { publish_channels: { web: { status: "unpublished" } } } }, "unpublish"), LISTING_RESULT.removed);
  assert.equal(listingSuccessMessage({ message: "  Yayın talebi iletildi.  " }, "publish"), "Yayın talebi iletildi.");
  assert.notEqual(listingSuccessMessage({ data: requested.data }, "publish"), "İlan yayına alındı.");
});

test("a 422 prefers errors.is_listed, then message", () => {
  const reason = "Sitede yayın yalnızca aktif ve EİDS yetkili portföylerde açılabilir.";
  assert.equal(
    listingErrorMessage({ message: "The given data was invalid.", errors: { is_listed: [reason] } }),
    reason,
  );
  assert.equal(listingErrorMessage({ message: "Bu portföy siteden kaldırıldı.", errors: {} }), "Bu portföy siteden kaldırıldı.");
  assert.equal(listingErrorMessage({ errors: { is_listed: "Bu portföy siteden kaldırıldı." } }), "Bu portföy siteden kaldırıldı.");
  assert.equal(listingErrorMessage(null), "Yayın tamamlanamadı.");
});
