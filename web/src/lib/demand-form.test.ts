import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addDemandLocationsWithNotice,
  appendDemandLocations,
  appendWholeDistrict,
  formatDemandDetail,
  formatDemandListRow,
  applyDemandVoiceDraft,
  createIdempotencyKey,
  demandAttributeSchemaPath,
  demandDraftFromRecord,
  demandPayload,
  demandSaveFailureMessage,
  demandSaveHoldMs,
  demandSaveIsUncertain,
  emptyDemandDraft,
  OFFICE_DEMAND_FILTER_DEFAULTS,
  officeDemandPagePath,
  officeDemandQuery,
  formatDemandLocationLabel,
  parseDemandAttributes,
  removeDemandLocation,
  shouldRotateIdempotencyKey,
  toggleCategoryId,
  withIdempotencyKey,
} from "./demand-form.ts";

test("a new draft starts as a 30-day sale with one shared tolerance", () => {
  assert.deepEqual(demandPayload(emptyDemandDraft()), {
    match_network: false,
    type: "sale",
    price_tolerance_percent: 10,
    m2_tolerance_percent: null,
    price_is_deal_breaker: false,
    size_is_deal_breaker: false,
    duration_days: 30,
  });
});

test("a pool demand has no advisor, and an update clears emptied fields", () => {
  const pool = demandPayload({ ...emptyDemandDraft(), is_pool: true });
  assert.equal(pool.is_pool, true);
  assert.equal(pool.assigned_to, null);
  const update = demandPayload({ ...emptyDemandDraft(), is_pool: true, min_price: 5 }, "update");
  assert.equal("is_pool" in update, false);
  assert.equal("duration_days" in update, false);
  assert.equal(update.min_price, 5);
  for (const key of ["max_price", "min_size", "max_size", "purpose", "roi_years", "pets", "max_building_age", "notes"]) assert.equal(update[key], null, key);
  assert.deepEqual(update.attributes, []);
});

test("a saved demand opens with its own values", () => {
  const draft = demandDraftFromRecord({
    contact_id: 4, type: "rent", categories: [{ id: 3 }, { id: 8 }], category_id: 3, match_network: 1,
    locations: [{ city_id: 34, district_id: 1, neighborhood_id: 2, complex_id: null }],
    min_price: "100.00", price_tolerance_percent: 0, m2_tolerance_percent: 5, price_is_deal_breaker: 1,
    demand_attributes: [
      { definition_id: 7, value: '["2+1","3+1"]', min_value: null, max_value: null, is_deal_breaker: 1 },
      { definition_id: 9, value: null, min_value: "2", max_value: null, is_deal_breaker: false },
    ],
  });
  assert.deepEqual(draft.category_ids, [3, 8]);
  assert.equal(draft.type, "rent");
  assert.equal(draft.min_price, 100);
  assert.equal(draft.price_tolerance_percent, 0);
  assert.equal(draft.m2_tolerance_percent, 5);
  assert.equal(draft.price_is_deal_breaker, true);
  assert.equal(draft.match_network, true);
  assert.deepEqual(draft.attributes, [
    { definition_id: 7, value: ["2+1", "3+1"], min_value: null, max_value: null, is_deal_breaker: true },
    { definition_id: 9, value: null, min_value: 2, max_value: null, is_deal_breaker: false },
  ]);
});

test("payload keeps multi category, locations, ranges, deal breakers, and attributes", () => {
  const body = demandPayload({
    ...emptyDemandDraft(true),
    contact_id: 9,
    type: "rent",
    category_ids: [3, 8],
    locations: [
      { city_id: 34, district_id: 1, neighborhood_id: 2, complex_id: 7 },
      { city_id: 6, district_id: null, neighborhood_id: null, complex_id: null },
      { city_id: null, district_id: null, neighborhood_id: null, complex_id: null },
    ],
    min_price: 100,
    max_price: 200,
    min_size: 80,
    max_size: 120,
    price_is_deal_breaker: true,
    notes: "deniz manzara",
    attributes: [
      { definition_id: 412, value: ["2+1"], min_value: null, max_value: null, is_deal_breaker: true },
      { definition_id: 1, value: "", min_value: null, max_value: null, is_deal_breaker: false },
    ],
  });
  assert.equal(body.contact_id, 9);
  assert.equal(body.type, "rent");
  assert.deepEqual(body.category_ids, [3, 8]);
  assert.equal(body.category_id, 3);
  assert.deepEqual(body.locations, [
    { city_id: 34, district_id: 1, neighborhood_id: 2, complex_id: 7 },
    { city_id: 6 },
  ]);
  assert.equal(body.min_price, 100);
  assert.equal(body.max_price, 200);
  assert.equal(body.min_size, 80);
  assert.equal(body.max_size, 120);
  assert.equal(body.price_is_deal_breaker, true);
  assert.equal(body.size_is_deal_breaker, false);
  assert.equal(body.match_network, true);
  assert.deepEqual(body.attributes, [
    { definition_id: 412, value: ["2+1"], min_value: null, max_value: null, is_deal_breaker: true },
  ]);
});

test("city only is a wide match", () => {
  const body = demandPayload({
    ...emptyDemandDraft(),
    locations: [{ city_id: 34, district_id: null, neighborhood_id: null, complex_id: null }],
  });
  assert.deepEqual(body.locations, [{ city_id: 34 }]);
  assert.equal(body.contact_id, undefined);
});

test("voice draft fills the form without requiring missing fields", () => {
  const filled = applyDemandVoiceDraft(emptyDemandDraft(), {
    contact_id: 4,
    portfolio_type: "sale",
    category_ids: [11],
    locations: [{ city_id: 34, district_id: 12 }],
    min_price: "1500000",
    notes: "dikte",
    attributes: { "87": "Doğalgaz", "88": { min: 2, max: null } },
  });
  assert.equal(filled.contact_id, 4);
  assert.equal(filled.type, "sale");
  assert.deepEqual(filled.category_ids, [11]);
  assert.deepEqual(filled.locations, [{ city_id: 34, district_id: 12, neighborhood_id: null, complex_id: null }]);
  assert.equal(filled.min_price, 1500000);
  assert.equal(filled.notes, "dikte");
  assert.equal(filled.attributes[0]?.definition_id, 87);
  assert.equal(filled.attributes[1]?.min_value, 2);
});

test("optional purpose, roi, pets, and building age stay off the payload until set", () => {
  const empty = demandPayload(emptyDemandDraft());
  assert.equal(empty.purpose, undefined);
  assert.equal(empty.roi_years, undefined);
  assert.equal(empty.pets, undefined);
  assert.equal(empty.max_building_age, undefined);
  const body = demandPayload({
    ...emptyDemandDraft(),
    purpose: "yatirim",
    roi_years: 7,
    pets: "hayir",
    max_building_age: 10,
  });
  assert.equal(body.purpose, "yatirim");
  assert.equal(body.roi_years, 7);
  assert.equal(body.pets, "hayir");
  assert.equal(body.max_building_age, 10);
  assert.equal(demandPayload({ ...emptyDemandDraft(), max_building_age: null }).max_building_age, undefined);
  assert.equal(officeDemandQuery({ ...OFFICE_DEMAND_FILTER_DEFAULTS, purpose: "kullanim", roi_years: "4", max_building_age: "10+" }), "demands?purpose=kullanim&roi_years=4");
});

test("demand search, status, and page go to the server", () => {
  assert.equal(officeDemandQuery(OFFICE_DEMAND_FILTER_DEFAULTS), "demands");
  const query = officeDemandQuery({ ...OFFICE_DEMAND_FILTER_DEFAULTS, search: " Ada ", status: "expired" });
  assert.equal(query, "demands?search=Ada&status=expired");
  assert.equal(officeDemandQuery({ ...OFFICE_DEMAND_FILTER_DEFAULTS, status: "other" }), "demands");
  assert.equal(officeDemandPagePath("demands", 1), "demands?page=1&limit=20");
  assert.equal(officeDemandPagePath(query, 3), "demands?search=Ada&status=expired&page=3&limit=20");
});

test("selected neighborhoods are added once each and a repeat is ignored", () => {
  const first = appendDemandLocations([], 34, 1, [10, 11, 10]);
  assert.deepEqual(first, [
    { city_id: 34, district_id: 1, neighborhood_id: 10, complex_id: null },
    { city_id: 34, district_id: 1, neighborhood_id: 11, complex_id: null },
  ]);
  const second = appendDemandLocations(first, 34, 1, [11, 12]);
  assert.equal(second.length, 3);
  assert.equal(second[2]?.neighborhood_id, 12);
  assert.deepEqual(removeDemandLocation(second, 0).map((row) => row.neighborhood_id), [11, 12]);
});

test("the whole district is one null neighborhood row and resolves conflicts with neighborhoods of the same district", () => {
  const once = appendWholeDistrict([], 34, 9);
  assert.deepEqual(once, [{ city_id: 34, district_id: 9, neighborhood_id: null, complex_id: null }]);
  assert.deepEqual(appendWholeDistrict(once, 34, 9), once);
  assert.deepEqual(appendWholeDistrict(once, 34, null), once);

  // Adding a neighborhood in the same district replaces the whole-district row
  const replacedByNeighborhood = addDemandLocationsWithNotice(once, 34, 9, [3], false);
  assert.deepEqual(replacedByNeighborhood.locations, [
    { city_id: 34, district_id: 9, neighborhood_id: 3, complex_id: null },
  ]);
  assert.ok(replacedByNeighborhood.notice.includes("tüm ilçe"));

  // Keep a neighborhood in another district (district 10) untouched when adding whole district 9
  const multi = appendDemandLocations(replacedByNeighborhood.locations, 34, 10, [50]);
  const replacedByWhole = addDemandLocationsWithNotice(multi, 34, 9, [], true);
  assert.deepEqual(replacedByWhole.locations, [
    { city_id: 34, district_id: 10, neighborhood_id: 50, complex_id: null },
    { city_id: 34, district_id: 9, neighborhood_id: null, complex_id: null },
  ]);
  assert.ok(replacedByWhole.notice.includes("tekil mahalleler"));
  assert.equal(formatDemandLocationLabel({ city: "İstanbul", district: "Kadıköy", neighborhood: "", wholeDistrict: true }), "İstanbul / Kadıköy (tüm ilçe)");
});

test("add without a neighborhood stores the city or district and ignores an empty pick", () => {
  assert.deepEqual(appendDemandLocations([], 34, null, []), [
    { city_id: 34, district_id: null, neighborhood_id: null, complex_id: null },
  ]);
  assert.deepEqual(appendDemandLocations([], null, null, []), []);
  const body = demandPayload({
    ...emptyDemandDraft(),
    locations: appendWholeDistrict([], 6, 2),
  });
  assert.deepEqual(body.locations, [{ city_id: 6, district_id: 2 }]);
});

test("idempotency key is attached beside the payload and stays within 64 characters", () => {
  const payload = demandPayload(emptyDemandDraft());
  const body = withIdempotencyKey(payload, " 11111111-1111-4111-8111-111111111111 ");
  assert.equal(body.idempotency_key, "11111111-1111-4111-8111-111111111111");
  assert.equal("idempotency_key" in payload, false);
  assert.equal(String(withIdempotencyKey(payload, "k".repeat(80)).idempotency_key).length, 64);
  assert.equal(createIdempotencyKey(() => "abc"), "abc");
  const fallback = createIdempotencyKey(() => {
    throw new Error("missing");
  });
  assert.match(fallback, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(createIdempotencyKey(() => "").length > 0, true);
});

test("uncertain save holds the button and warns; a 422 validation error does not", () => {
  const server = "Sunucu hatası";
  const uncertain = { status: 500, network: false, json: true };
  assert.equal(demandSaveIsUncertain(uncertain), true);
  assert.equal(demandSaveHoldMs(uncertain), 3000);
  assert.equal(shouldRotateIdempotencyKey(uncertain), false);
  assert.equal(demandSaveFailureMessage(server, true), "Sunucu hatası Talep kaydedilmiş olabilir, listeyi kontrol edin.");
  for (const failure of [
    { status: 0, network: true, json: false },
    { status: 408, network: false, json: true },
    { status: 429, network: false, json: true },
    { status: 422, network: false, json: false },
    { status: 502, network: false, json: false },
  ]) {
    assert.equal(demandSaveIsUncertain(failure), true);
    assert.equal(demandSaveHoldMs(failure), 3000);
    assert.equal(shouldRotateIdempotencyKey(failure), false);
  }
  const validation = { status: 422, network: false, json: true };
  assert.equal(demandSaveIsUncertain(validation), false);
  assert.equal(demandSaveHoldMs(validation), 0);
  assert.equal(shouldRotateIdempotencyKey(validation), true);
  assert.equal(demandSaveFailureMessage("Alan zorunlu.", false), "Alan zorunlu.");
  const proxyDown = { status: 422, network: false, json: true, message: "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin." };
  assert.equal(demandSaveIsUncertain(proxyDown), true);
  assert.equal(demandSaveHoldMs(proxyDown), 3000);
  assert.equal(shouldRotateIdempotencyKey(proxyDown), false);
  const denied = { status: 403, network: false, json: true };
  assert.equal(demandSaveIsUncertain(denied), false);
  assert.equal(demandSaveHoldMs(denied), 0);
  assert.equal(shouldRotateIdempotencyKey(denied), false);
});

test("attribute schema path uses demand context and parses definitions", () => {
  assert.equal(demandAttributeSchemaPath(42), "categories/42/attributes?context=demand");
  assert.equal(demandAttributeSchemaPath(42, "rent"), "categories/42/attributes?context=demand&type=rent");
  const defs = parseDemandAttributes({
    data: [
      { id: 1, label: "Oda", input_type: "select", options: [{ label: "2+1" }, "3+1"] },
      { id: 2, name: "m²", type: "range" },
    ],
  });
  assert.equal(defs[0]?.kind, "multi");
  assert.deepEqual(defs[0]?.options, ["2+1", "3+1"]);
  assert.equal(defs[1]?.kind, "range");
  assert.deepEqual(toggleCategoryId([1], 2), [1, 2]);
  assert.deepEqual(toggleCategoryId([1, 2], 1), [2]);
});

test("demand list and detail formatters produce clean Turkish summaries without technical keys", () => {
  const raw = {
    id: 17,
    office_id: 258,
    idempotency_key: "secret-key-123",
    type: "sale",
    status: "active",
    min_price: 2500000,
    max_price: 4000000,
    min_size: 90,
    max_size: 140,
    notes: "Deniz manzaralı 3+1",
    created_at: "2026-12-19T09:06:45Z",
    contact: { id: 5, first_name: "Ayşe", last_name: "Yılmaz", phone: "0555 111 22 33" },
    assigned_to: { id: 8, first_name: "Can", last_name: "Demir" },
    categories: [{ id: 1, name: "Konut", slug: "konut-slug", path: "/1/", icon_emoji: "🏠" }],
    locations: [
      { city_id: 34, district_id: 1, neighborhood_id: 10, city_name: "İSTANBUL", district_name: "ADALAR", neighborhood_name: "BURGAZADA MAH" },
      { city_id: 34, district_id: 2, neighborhood_id: null, city_name: "İSTANBUL", district_name: "BEŞİKTAŞ" },
    ],
  };

  const row = formatDemandListRow(raw);
  assert.equal(row.id, "17");
  assert.equal(row.title, "#17 · Satılık · Konut");
  assert.equal(row.contact, "Ayşe Yılmaz");
  assert.equal(row.location, "İSTANBUL / ADALAR / BURGAZADA MAH (+1)");
  assert.equal(row.statusLabel, "Aktif");
  assert.ok(row.budget.includes("TL"));

  const detail = formatDemandDetail(raw);
  assert.equal(detail.typeLabel, "Satılık");
  assert.equal(detail.categories, "Konut");
  assert.equal(detail.contactName, "Ayşe Yılmaz");
  assert.equal(detail.consultantName, "Can Demir");
  assert.deepEqual(detail.locations, [
    "İSTANBUL / ADALAR / BURGAZADA MAH",
    "İSTANBUL / BEŞİKTAŞ (tüm ilçe)",
  ]);
  const serialized = JSON.stringify(detail);
  assert.equal(serialized.includes("idempotency_key"), false);
  assert.equal(serialized.includes("konut-slug"), false);
  assert.equal(serialized.includes("icon_emoji"), false);
});
