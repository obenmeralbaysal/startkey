import assert from "node:assert/strict";
import test from "node:test";

import {
  classifySahibindenImportFailure,
  importedDraftFields,
  importStillRunning,
  parseSahibindenListing,
  pendingImportToken,
  portfolioDraftFromImport,
  SAHIBINDEN_IMPORT_ERROR_TEXT,
} from "./sahibinden-listing.ts";

test("a sahibinden listing URL or number is accepted", () => {
  assert.deepEqual(parseSahibindenListing(" 1234567890 "), { ok: true, url: "1234567890" });
  assert.deepEqual(
    parseSahibindenListing("https://www.sahibinden.com/ilan/emlak-konut-1234567890/detay"),
    { ok: true, url: "https://www.sahibinden.com/ilan/emlak-konut-1234567890/detay" },
  );
  assert.deepEqual(
    parseSahibindenListing("sahibinden.com/ilan/emlak-konut-1234567890/detay"),
    { ok: true, url: "https://sahibinden.com/ilan/emlak-konut-1234567890/detay" },
  );
  assert.equal(parseSahibindenListing("").ok, false);
  assert.equal(parseSahibindenListing("12345").ok, false);
  assert.equal(parseSahibindenListing("https://example.com/ilan/1234567890/detay").ok, false);
  assert.equal(parseSahibindenListing("https://sahibinden.com.evil.com/ilan/1").ok, false);
  assert.equal(parseSahibindenListing("https://www.sahibinden.com/").ok, false);
  assert.equal(SAHIBINDEN_IMPORT_ERROR_TEXT.invalid.length > 0, true);
});

test("import failures map to a visible error", () => {
  assert.equal(classifySahibindenImportFailure(404, ""), "not-found");
  assert.equal(classifySahibindenImportFailure(422, "İlan bulunamadı"), "not-found");
  assert.equal(classifySahibindenImportFailure(403, ""), "forbidden");
  assert.equal(classifySahibindenImportFailure(429, ""), "rate-limit");
  assert.equal(classifySahibindenImportFailure(422, "Çok fazla deneme"), "rate-limit");
  assert.equal(classifySahibindenImportFailure(504, ""), "upstream");
  assert.equal(classifySahibindenImportFailure(0, "Failed to fetch"), "upstream");
  assert.equal(classifySahibindenImportFailure(422, "Servis yanıt vermedi"), "upstream");
});

test("import payload fills the manual portfolio fields", () => {
  assert.deepEqual(portfolioDraftFromImport({
    data: {
      title: "Kadıköy daire",
      type: "rent",
      price: "1.250.000 TL",
      contact_id: 9,
      category: { id: 4 },
      city_id: "34",
      district_id: 12,
      neighborhood_id: 80,
    },
  }), {
    title: "Kadıköy daire",
    contactId: "9",
    categoryId: "4",
    type: "rent",
    price: "1250000",
    cityId: "34",
    districtId: "12",
    neighborhoodId: "80",
    description: "",
    currency: "",
    addressDetail: "",
    latitude: null,
    longitude: null,
    attributes: {},
    imageUrls: [],
    duplicateOf: "",
    owner: { firstName: "", lastName: "", phone: "" },
  });
});

test("the whole listing reaches the draft, not only the form fields", () => {
  const draft = portfolioDraftFromImport({ status: "success", data: {
    title: "Levazım'da Eşyalı 3+1 Kiralık Daire",
    price: 145000,
    currency: "TRY",
    portfolio_type: "rent",
    category_id: 7,
    city_id: 34,
    district_id: 3401,
    neighborhood_id: 340101,
    description: "Metroya yakın.",
    address_detail: "Levazım Mh.",
    latitude: 41.07,
    longitude: 29.02,
    attributes: { 11: "3+1", 12: 165, 13: ["Açık", "Kapalı"], 14: null, x: "1" },
    image_urls: ["https://i0.shbdn.com/a.jpg", "", 4],
    duplicate_of: 55,
  } });
  assert.equal(draft.type, "rent");
  assert.deepEqual(draft.attributes, { 11: "3+1", 12: "165", 13: '["Açık","Kapalı"]' });
  assert.deepEqual(draft.imageUrls, ["https://i0.shbdn.com/a.jpg"]);
  assert.equal(draft.duplicateOf, "55");
  assert.deepEqual(importedDraftFields(draft), { description: "Metroya yakın.", currency: "TRY", address_detail: "Levazım Mh.", latitude: 41.07, longitude: 29.02 });
});

test("a running import is polled, a finished one is not", () => {
  assert.equal(pendingImportToken({ data: { state: "running", import_token: "abc" } }), "abc");
  assert.equal(importStillRunning({ data: { state: "running" } }), true);
  assert.equal(importStillRunning({ data: { title: "İlan" } }), false);
  assert.equal(pendingImportToken({ data: { title: "İlan" } }), "");
});

test("an unconfigured service says the form was not filled", () => {
  assert.equal(classifySahibindenImportFailure(503, "Sahibinden içe aktarma yapılandırılmamış."), "unavailable");
  assert.match(SAHIBINDEN_IMPORT_ERROR_TEXT.unavailable, /doldurulmadı/);
  assert.match(SAHIBINDEN_IMPORT_ERROR_TEXT.upstream, /doldurulmadı/);
});
