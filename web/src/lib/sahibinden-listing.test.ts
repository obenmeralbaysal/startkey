import assert from "node:assert/strict";
import test from "node:test";

import {
  classifySahibindenImportFailure,
  parseSahibindenListing,
  portfolioDraftFromImport,
  sahibindenApplyBody,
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
    attributes: {},
    imageUrls: [],
    listingUrl: "",
    source: null,
  });
});

test("import payload keeps attributes and photo URLs for apply", () => {
  const draft = portfolioDraftFromImport({
    data: {
      title: "Levazım daire",
      portfolio_type: "sale",
      price: 8500000,
      category_id: 8,
      city_id: 34,
      district_id: 3401,
      neighborhood_id: 340101,
      attributes: { "21": "3+1", "18": "120", "19": "105", "40": "Açık (Amerikan)", "33": "5", "28": "Kat Mülkiyeti" },
      image_urls: [
        { url: "https://i0.shbdn.com/photos/1.jpg" },
        "https://i0.shbdn.com/photos/2.jpg",
        { src: "https://i0.shbdn.com/photos/3.jpg" },
      ],
      source: { listing_id: "1310352887", url: "https://www.sahibinden.com/ilan/1310352887" },
    },
  });
  assert.equal(draft.attributes["21"], "3+1");
  assert.equal(draft.attributes["18"], "120");
  assert.equal(draft.attributes["40"], "Açık (Amerikan)");
  assert.equal(draft.attributes["33"], "5");
  assert.equal(draft.attributes["28"], "Kat Mülkiyeti");
  assert.deepEqual(draft.imageUrls, [
    "https://i0.shbdn.com/photos/1.jpg",
    "https://i0.shbdn.com/photos/2.jpg",
    "https://i0.shbdn.com/photos/3.jpg",
  ]);
  assert.equal(draft.listingUrl, "https://www.sahibinden.com/ilan/1310352887");
  const body = sahibindenApplyBody(draft);
  assert.ok(body);
  assert.equal(body.url, "https://www.sahibinden.com/ilan/1310352887");
  assert.deepEqual(body.draft.attributes, draft.attributes);
  assert.deepEqual(body.draft.image_urls, draft.imageUrls);
  assert.equal(sahibindenApplyBody({
    title: "", contactId: "", categoryId: "", type: "sale", price: "",
    cityId: "", districtId: "", neighborhoodId: "",
    attributes: {}, imageUrls: [], listingUrl: "", source: null,
  }), null);
});
