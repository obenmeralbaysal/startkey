import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyDemandDraft, parseDemandAttributes, type DemandAttributeValue } from "./demand-form.ts";
import {
  applyVoiceChoice,
  categoryTree,
  demandProblems,
  fitDemandAttributes,
  groupedNumber,
  nextDemandStep,
  parseGrouped,
  placeComplex,
  searchLeafCategories,
  visibleDemandAttributes,
  voiceNotes,
  voiceQuestions,
  withCurrent,
  withoutEmptyLocks,
} from "./demand-wizard.ts";

const DEFS = parseDemandAttributes([
  { id: 1, name: "oda", label: "Oda Sayısı", input_type: "select", options: '["2+1","3+1"]', is_room_count: true, demand_sort_order: 1 },
  { id: 2, name: "yas", label: "Bina Yaşı", input_type: "number", is_building_age: true, demand_sort_order: 2 },
  { id: 3, name: "brut", label: "Brüt m²", input_type: "number", demand_sort_order: 3 },
  { id: 4, name: "site", label: "Site İçinde", input_type: "boolean", system_trigger: "BIND_TRUE_ON_COMPLEX_SELECTED", demand_sort_order: 4 },
  { id: 5, name: "aidat", label: "Aidat", input_type: "number", parent_id: 4, show_when_value: "true", demand_sort_order: 5 },
  { id: 6, name: "tapu", label: "Site Adı", input_type: "text", system_trigger: "HIDE_ON_COMPLEX_SELECTED", demand_sort_order: 6 },
]);
const place = (city: number, district: number | null = null, neighborhood: number | null = null, complex: number | null = null) =>
  ({ city_id: city, district_id: district, neighborhood_id: neighborhood, complex_id: complex });
const value = (id: number, part: Partial<DemandAttributeValue>): DemandAttributeValue =>
  ({ definition_id: id, value: null, min_value: null, max_value: null, is_deal_breaker: false, ...part });

test("the form opens on the first unanswered step", () => {
  const draft = emptyDemandDraft();
  assert.equal(nextDemandStep(draft, false), "contact");
  assert.equal(nextDemandStep({ ...draft, contact_id: 1 }, false), "category");
  assert.equal(nextDemandStep({ ...draft, contact_id: 1, category_ids: [2] }, false), "details");
  assert.equal(nextDemandStep({ ...draft, category_ids: [2] }, true), "details");
});

test("search lists only last-level categories with their path", () => {
  const tree = categoryTree([{ id: 1, name: "Konut", children: [{ id: 2, name: "Daire", children: [] }, { id: 3, name: "Villa" }] }, { id: 4, name: "Arsa" }]);
  assert.deepEqual(searchLeafCategories(tree, "konut da").map((row) => [row.id, row.path]), [[2, "Konut › Daire"]]);
  assert.deepEqual(searchLeafCategories(tree, "konut").map((row) => row.id), [2, 3]);
  assert.deepEqual(searchLeafCategories(tree, " "), []);
});

test("missing and wrong answers are named, with the step they belong to", () => {
  const empty = demandProblems(emptyDemandDraft(), []);
  assert.deepEqual(empty.map((row) => row.label), ["Müşteri", "Kategori", "Fiyat", "Konum"]);
  assert.deepEqual(empty.map((row) => row.step), ["contact", "category", "details", "details"]);
  const full = {
    ...emptyDemandDraft(), contact_id: 1, category_ids: [2], max_price: 100, locations: [place(34)],
    attributes: [value(1, { value: ["2+1"] }), value(2, { max_value: 5 })],
  };
  assert.deepEqual(demandProblems(full, DEFS), []);
  assert.deepEqual(demandProblems({ ...full, attributes: [] }, DEFS).map((row) => row.message), ["Oda Sayısı zorunludur.", "Bina Yaşı zorunludur."]);
  assert.deepEqual(demandProblems({ ...full, min_price: 200, min_size: 90, max_size: 80 }, DEFS).map((row) => row.field), ["price", "size"]);
  assert.deepEqual(demandProblems({ ...full, attributes: [value(1, { value: ["2+1"] }), value(2, { min_value: 9, max_value: 5 })] }, DEFS).map((row) => row.field), ["attribute-2"]);
  assert.deepEqual(demandProblems({ ...full, contact_id: null }, DEFS, { editing: true }), []);
});

test("a pool demand needs the contact's e-mail only when it is known to be empty", () => {
  const draft = { ...emptyDemandDraft(), contact_id: 1, category_ids: [2], min_price: 1, locations: [place(34)], is_pool: true };
  assert.deepEqual(demandProblems(draft, [], { editing: false, contactEmail: "" }).map((row) => row.field), ["pool"]);
  assert.deepEqual(demandProblems(draft, [], { editing: false, contactEmail: "a@b.c" }), []);
  assert.deepEqual(demandProblems(draft, [], { editing: false }), []);
});

test("child fields follow the parent, m² has its own range, and a complex hides or sets fields", () => {
  assert.deepEqual(visibleDemandAttributes(DEFS, [], false).map((def) => def.id), [1, 2, 4, 6]);
  assert.deepEqual(visibleDemandAttributes(DEFS, [value(4, { value: "true" })], false).map((def) => def.id), [1, 2, 4, 5, 6]);
  const fitted = fitDemandAttributes(DEFS, [value(6, { value: "Örnek" })], true);
  assert.deepEqual(fitted, [value(4, { value: "true" })]);
  assert.equal(fitDemandAttributes(DEFS, fitted, true), fitted);
  assert.deepEqual(fitDemandAttributes(DEFS, [value(4, { value: "false" }), value(5, { max_value: 10 })], false), [value(4, { value: "false" })]);
});

test("spoken answers take the shape of their field and unknown fields are dropped", () => {
  const spoken = [value(1, { value: "3+1" }), value(2, { value: "10" }), value(4, { value: "1" }), value(99, { value: "x" })];
  assert.deepEqual(fitDemandAttributes(DEFS, spoken, false), [
    value(1, { value: ["3+1"] }), value(2, { max_value: 10 }), value(4, { value: "true" }),
  ]);
  assert.equal(fitDemandAttributes(DEFS, spoken, false, true).length, 4);
});

test("a deal breaker is dropped when its range is emptied", () => {
  const draft = withoutEmptyLocks({ ...emptyDemandDraft(), price_is_deal_breaker: true, size_is_deal_breaker: true, max_size: 90 });
  assert.equal(draft.price_is_deal_breaker, false);
  assert.equal(draft.size_is_deal_breaker, true);
});

test("ambiguous speech becomes a question and the answer fills the form", () => {
  const questions = voiceQuestions({
    ambiguities: [
      { field: "contact", question: "Hangisi?", candidates: [{ id: 1, label: "Ada" }] },
      { field: "category", spoken: "daire", candidates: [{ id: 5, label: "Konut › Daire" }] },
      { field: "location", question: "Hangi Merkez?", candidates: [{ id: 3, label: "Bolu / Merkez", city_id: 14, district_id: 3 }] },
      { field: "complex", question: "Hangi site?", candidates: [{ id: 8, label: "Örnek Sitesi", city_id: 14, district_id: 3, neighborhood_id: 6 }] },
      { field: "location", candidates: [] },
    ],
  });
  assert.deepEqual(questions.map((row) => row.field), ["category", "location", "complex"]);
  assert.equal(questions[0].question, "«daire» için hangisi?");
  let draft = emptyDemandDraft();
  for (const row of questions) draft = applyVoiceChoice(draft, row.field, row.choices[0]);
  assert.deepEqual(draft.category_ids, [5]);
  assert.deepEqual(draft.locations, [place(14, 3), place(14, 3, 6, 8)]);
  assert.deepEqual(voiceNotes({ warnings: ["Uyarı"], skipped: ["Kategori eşleşmedi: x", "Uyarı"] }), ["Uyarı", "Kategori eşleşmedi: x"]);
});

test("a complex refines the row of its neighborhood", () => {
  assert.deepEqual(placeComplex([place(1, 2, 3), place(1, 2, 4)], place(1, 2, 3, 9)), [place(1, 2, 3, 9), place(1, 2, 4)]);
  assert.deepEqual(placeComplex([place(1, 2, 3, 9)], place(1, 2, 3, 9)), [place(1, 2, 3, 9)]);
});

test("amounts are grouped while typing and a stored option stays selectable", () => {
  assert.equal(groupedNumber(8500000), "8.500.000");
  assert.equal(parseGrouped("8.500.0001"), 85000001);
  assert.equal(parseGrouped("1.250,50"), 1250);
  assert.equal(parseGrouped("abc"), null);
  assert.deepEqual(withCurrent([{ value: 5, label: "a" }], 7, (n) => `%${n}`).map((row) => row.label), ["a", "%7"]);
});
