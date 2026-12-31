import assert from "node:assert/strict";
import test from "node:test";

import {
  activationErrorLabels, cardDirections, cardOwner, cardPhotos, cardPlace, cardPrice, cardRights, daysOnMarket, eidsLeft, mapPins, missingForNextStage, portfolioStage,
  type CardViewer,
} from "./portfolio-card.ts";

const NOW = Date.parse("2026-12-25T22:30:00Z"); // 26 December in Istanbul
const viewer: CardViewer = { role: "agent", userId: 3, isSuperAdmin: false, officeId: 7, canVerifyClosings: false };

test("a returned listing stays in the stage it was sent from", () => {
  assert.equal(portfolioStage({ status: "incomplete_data" }), "prospect");
  assert.equal(portfolioStage({ status: "pending_closing_approval" }), "active");
  assert.equal(portfolioStage({ status: "revisions_requested", compliance_stage: "activate" }), "prospect");
  assert.equal(portfolioStage({ status: "revisions_requested", compliance_stage: "close_rent" }), "active");
  assert.equal(portfolioStage({ status: "revisions_requested", pending_closing_payload: { price: 1 } }), "active");
  assert.equal(portfolioStage({ status: "revisions_requested" }), "prospect");
});

test("a closed card shows the realised price or says there is none", () => {
  assert.deepEqual(cardPrice({ status: "active", price: "100", display_price: "90" }), { amount: 100, caption: null });
  assert.deepEqual(cardPrice({ status: "closed", type: "sale", price: "100", display_price: "90", price_is_realized: true }), { amount: 90, caption: "realizedSale" });
  assert.deepEqual(cardPrice({ status: "closed", type: "rent", price: "100", closing_price: "80", price_source: "closing" }), { amount: 80, caption: "realizedRent" });
  assert.deepEqual(cardPrice({ status: "closed", price: "100" }), { amount: 100, caption: "listingOnly" });
});

test("EİDS days are counted on the Istanbul calendar", () => {
  assert.deepEqual(eidsLeft({ eids_expires_at: "2026-12-27" }, NOW), { tone: "critical", days: 1 });
  assert.deepEqual(eidsLeft({ eids_expires_at: "2026-12-26" }, NOW), { tone: "critical", days: 0 });
  assert.equal(eidsLeft({ eids_expires_at: "2026-12-25" }, NOW)?.tone, "expired");
  assert.equal(eidsLeft({ remaining_days: 30 }, NOW)?.tone, "warning");
  assert.equal(eidsLeft({ remaining_days: 31 }, NOW)?.tone, "healthy");
  assert.equal(eidsLeft({ eids_status: "exempt", remaining_days: 3 }, NOW), null);
  assert.equal(eidsLeft({ eids_hidden: true, remaining_days: 3 }, NOW), null);
  assert.equal(eidsLeft({}, NOW), null);
});

test("missing fields are named, and a ready portfolio has none", () => {
  assert.deepEqual(missingForNextStage({ completeness: { next_stage: "active", is_ready: false, missing_labels: ["Fiyat", "İlçe"] } }), { stage: "active", labels: ["Fiyat", "İlçe"] });
  assert.equal(missingForNextStage({ completeness: { next_stage: "closing", is_ready: true, missing_labels: ["Fiyat"] } }), null);
  assert.equal(missingForNextStage({}), null);
  assert.deepEqual(activationErrorLabels({ status: "incomplete_data", activation_errors: ["Fiyat", { label: "Mahalle" }, {}] }), ["Fiyat", "Mahalle"]);
  assert.deepEqual(activationErrorLabels({ status: "active", activation_errors: ["Fiyat"] }), []);
});

test("owner, place, photos, and directions come from the row", () => {
  assert.equal(cardOwner({ contact: { first_name: "Örnek", last_name: "Malik", is_masked: false } }), "Örnek Malik");
  assert.equal(cardOwner({ contact: { first_name: "Örnek", last_name: "Malik", is_masked: true } }), "Ö. M.");
  assert.equal(cardPlace({ province: "İstanbul", district_name: "Kadıköy", neighborhood: "Moda" }), "İstanbul / Kadıköy / Moda");
  assert.deepEqual(cardPhotos([{ id: 1, url: "/a" }, { id: 2, url: "/b", is_showcase: true }, { id: 3, type: "video", url: "/c" }]).map((item) => item.url), ["/b", "/a"]);
  assert.match(cardDirections({ latitude: "40.9", longitude: "29.1" }), /maps\/dir/);
  assert.match(cardDirections({ province: "İstanbul", district: "Kadıköy" }), /maps\/search/);
  assert.equal(cardDirections({}), "");
  assert.equal(daysOnMarket({ active_duration_days: 4 }, NOW), 4);
  assert.deepEqual(mapPins([{ id: 1, title: "A", status: "active", latitude: 40, longitude: 29 }, { id: 2, latitude: 0, longitude: 0 }]).map((pin) => [pin.id, pin.stage]), [["1", "active"]]);
});

test("a consultant works on their own listing only; managers edit but do not move its stage", () => {
  const own = { id: 1, status: "active", created_by: 3, office_id: 7 };
  const other = { ...own, created_by: 9 };
  assert.deepEqual(cardRights(own, viewer), { own: true, edit: true, stage: true, share: true, reassign: false, approve: false, closing: null });
  assert.deepEqual(cardRights(other, viewer), { own: false, edit: false, stage: false, share: false, reassign: false, approve: false, closing: null });
  const manager = cardRights({ ...other, status: "pending_activation_approval" }, { ...viewer, role: "manager" });
  assert.deepEqual([manager.edit, manager.stage, manager.reassign, manager.approve], [true, false, true, true]);
  assert.equal(cardRights({ ...own, status: "closed" }, viewer).stage, false);
  assert.equal(cardRights({ ...own, status: "pending_closing_approval" }, viewer).closing, "wait");
  assert.equal(cardRights({ ...own, status: "pending_closing_approval" }, { ...viewer, canVerifyClosings: true }).closing, "review");
});
