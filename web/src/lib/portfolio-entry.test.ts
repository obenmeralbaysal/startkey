import assert from "node:assert/strict";
import test from "node:test";

import {
  ENTRY_COPY,
  importAttributesFromPayload,
  intakeOrderOf,
  listingFirst,
  voiceDraftComplete,
  voiceResolvedToDraft,
  withAttributes,
} from "./portfolio-entry.ts";

test("activate and publish copy stay distinct in every locale", () => {
  for (const locale of ["tr", "en", "de"] as const) {
    const copy = ENTRY_COPY[locale];
    assert.notEqual(copy.activateTitle, copy.publishTitle);
    assert.notEqual(copy.goActivate, copy.publishSubmit);
    assert.notEqual(copy.activateConfirmTitle, copy.publishConfirmTitle);
    assert.notEqual(copy.goLiveToast, copy.publishToast);
    assert.equal(copy.awaitingPublish.length > 0, true);
    assert.equal(copy.publishedLabel.length > 0, true);
  }
  assert.equal(ENTRY_COPY.tr.activateTitle, "Aktife al");
  assert.equal(ENTRY_COPY.tr.publishSubmit, "Yayına gönder");
  assert.equal(ENTRY_COPY.tr.awaitingPublish, "Onay bekleniyor");
  assert.equal(ENTRY_COPY.tr.publishConfirmTitle, "Franchise admin onayı için yayına gönderilsin mi?");
  assert.equal(ENTRY_COPY.tr.publishToast, "Yayın isteği gönderildi, franchise admin onayı bekleniyor.");
  assert.equal(ENTRY_COPY.tr.activateTitle.includes("Yayın onayı"), false);
});

test("listingFirst follows the Reonix office setting", () => {
  assert.equal(listingFirst("import_then_prospect"), true);
  assert.equal(listingFirst("approve_then_import"), false);
  assert.equal(listingFirst(undefined), false);
  assert.equal(intakeOrderOf("import_then_prospect"), "import_then_prospect");
  assert.equal(intakeOrderOf(null), "approve_then_import");
});

test("import extras consume attribute lists or maps without remapping labels", () => {
  const fromList = importAttributesFromPayload({
    data: { attributes: [{ definition_id: 11, value: "3+1" }, { definition_id: 12, value: 120 }] },
  });
  assert.deepEqual(fromList, { 11: "3+1", 12: "120" });
  const fromMap = importAttributesFromPayload({ attributes: { 21: "Açık", 22: "" } });
  assert.deepEqual(fromMap, { 21: "Açık" });
});

test("voice drafts map into the form and report completeness", () => {
  const draft = voiceResolvedToDraft({
    contact_id: 9,
    category_id: "4",
    city_id: 34,
    district_id: 1,
    neighborhood_id: 2,
    price: 1000000,
    type: "kiralık",
    title: "Deneme",
    attributes: { 5: "2" },
  });
  assert.equal(draft.type, "rent");
  assert.equal(draft.contactId, "9");
  assert.equal(draft.attributes[5], "2");
  assert.equal(voiceDraftComplete(draft), true);
  assert.equal(voiceDraftComplete({ ...draft, neighborhoodId: "" }), false);
});

test("withAttributes keeps the import draft and merges extras", () => {
  const merged = withAttributes({
    title: "İlan",
    contactId: "1",
    categoryId: "2",
    type: "sale",
    price: "10",
    cityId: "3",
    districtId: "4",
    neighborhoodId: "5",
  }, { 7: "90" });
  assert.equal(merged.title, "İlan");
  assert.equal(merged.attributes[7], "90");
});
