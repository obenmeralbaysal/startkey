import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyDemandVoiceDraft,
  demandAttributeSchemaPath,
  demandFormBlocks,
  demandPayload,
  emptyDemandDraft,
  officeDemandQuery,
  parseDemandAttributes,
  toggleCategoryId,
} from "./demand-form.ts";

test("empty draft posts no required fields and is never blocked", () => {
  const draft = emptyDemandDraft();
  assert.deepEqual(demandFormBlocks(draft), []);
  assert.deepEqual(demandPayload(draft), {
    match_network: false,
    price_tolerance_percent: 10,
    m2_tolerance_percent: 10,
    duration_days: 30,
  });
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
  assert.equal(body.size_is_deal_breaker, undefined);
  assert.equal(body.match_network, true);
  assert.deepEqual(body.attributes, [
    { definition_id: 412, value: ["2+1"], min_value: null, max_value: null, is_deal_breaker: true },
  ]);
});

test("city only is a wide match and still submits", () => {
  const body = demandPayload({
    ...emptyDemandDraft(),
    locations: [{ city_id: 34, district_id: null, neighborhood_id: null, complex_id: null }],
  });
  assert.deepEqual(body.locations, [{ city_id: 34 }]);
  assert.equal(body.contact_id, undefined);
  assert.equal(body.type, undefined);
  assert.deepEqual(demandFormBlocks({ ...emptyDemandDraft(), locations: [{ city_id: 34, district_id: null, neighborhood_id: null, complex_id: null }] }), []);
});

test("voice draft fills the form without requiring missing fields", () => {
  const filled = applyDemandVoiceDraft(emptyDemandDraft(), {
    contact_id: 4,
    portfolio_type: "sale",
    category_ids: [11],
    locations: [{ city_id: 34, district_id: 12 }],
    min_price: "1500000",
    notes: "dikte",
    attributes: { "87": "Doğalgaz" },
  });
  assert.equal(filled.contact_id, 4);
  assert.equal(filled.type, "sale");
  assert.deepEqual(filled.category_ids, [11]);
  assert.deepEqual(filled.locations, [{ city_id: 34, district_id: 12, neighborhood_id: null, complex_id: null }]);
  assert.equal(filled.min_price, 1500000);
  assert.equal(filled.notes, "dikte");
  assert.equal(filled.attributes[0]?.definition_id, 87);
  assert.deepEqual(demandFormBlocks(filled), []);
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
  assert.equal(officeDemandQuery({ purpose: "kullanim", roi_years: "4", pets: "", max_building_age: "10+" }), "demands?purpose=kullanim&roi_years=4&max_building_age=10%2B");
});

test("attribute schema path uses demand context and parses definitions", () => {
  assert.equal(demandAttributeSchemaPath(42), "categories/42/attributes?context=demand");
  const defs = parseDemandAttributes({
    data: [
      { id: 1, label: "Oda", input_type: "select", options: [{ label: "2+1" }, "3+1"] },
      { id: 2, name: "m²", type: "range" },
    ],
  });
  assert.equal(defs[0]?.kind, "choice");
  assert.deepEqual(defs[0]?.options, ["2+1", "3+1"]);
  assert.equal(defs[1]?.kind, "range");
  assert.deepEqual(toggleCategoryId([1], 2), [1, 2]);
  assert.deepEqual(toggleCategoryId([1, 2], 1), [2]);
});
