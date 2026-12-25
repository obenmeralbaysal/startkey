import assert from "node:assert/strict";
import { test } from "node:test";

import { carryAttributeValues, draftAttributeBody, draftAttributeDefinitions, draftInputKind, draftOptionalDefinitions, draftRequiredAttributeIds, missingDraftAttributes, missingDraftMessage, replacedAttributes } from "./draft-attributes.ts";
import { turkishErrorSuffix } from "../components/portal/office/api-error.ts";
import { readFileSync } from "node:fs";

test("#3166 draft attributes come from draft-stage requirements", () => {
  const ids = draftRequiredAttributeIds({ data: { attributes: [
    { attribute_definition_id: 18, stages: ["draft"] },
    { attribute_definition_id: 99, stages: ["active"] },
  ] } });
  assert.deepEqual([...ids], [18]);
  const defs = draftAttributeDefinitions([
    { id: 18, label: "Metrekare (Brüt)" },
    { id: 99, label: "Aktif alan" },
    { id: 20, label: "Oda Sayısı", is_room_count: true },
  ], ids, "sale", 1);
  assert.deepEqual(defs.map((d) => d.id), [18, 20]);
  assert.equal(missingDraftAttributes(defs, { 18: "120" }).length, 1);
  assert.equal(missingDraftMessage(missingDraftAttributes(defs, {})), "Metrekare (Brüt), Oda Sayısı zorunludur.");
  assert.deepEqual(draftAttributeBody(defs, { 18: "120", 20: "" }), { "18": "120" });
});

test("#3166 English error suffix is shown in Turkish", () => {
  assert.equal(turkishErrorSuffix("Metrekare (Brüt) zorunludur. (and 3 more errors)"), "Metrekare (Brüt) zorunludur. (ve 3 hata daha)");
});

test("#3177 validation notices are treated as errors", () => {
  const shell = readFileSync(new URL("../components/portal/shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /zorunlu/);
  assert.match(shell, /role=\{item\.tone === "error" \? "alert" : "status"\}/);
});

test("kategori özelliklerinin hepsi formda görünür, zorunlu değildir", () => {
  const rows = [
    { id: 21, name: "bina-yasi", label: "Bina Yaşı", input_type: "select", options: ["0", "1"], is_building_age: false, scope: "property", sort_order: 2 },
    { id: 22, name: "bulundugu-kat", label: "Bulunduğu Kat", input_type: "select", options: ["1"], sort_order: 1 },
    { id: 24, name: "isitma", label: "Isıtma", input_type: "multiselect", options: '["Kombi","Klima"]', scope: "both", sort_order: 3 },
    { id: 25, label: "Depozito", input_type: "number", listing_type: "rent" },
    { id: 26, label: "Site alanı", scope: "complex" },
    { id: 27, label: "Başka ofis", office_id: 99 },
    { id: 28, label: "Aidat", parent_id: 29, show_when_value: "true", sort_order: 5 },
    { id: 29, label: "Site içi", input_type: "boolean", sort_order: 4 },
  ];
  const required = draftAttributeDefinitions(rows, new Set(), "sale", 1);
  assert.deepEqual(required, []);
  const ids = (values: Record<number, string>) => draftOptionalDefinitions(rows, required, "sale", 1, values).map((d) => d.id);
  assert.deepEqual(ids({}), [22, 21, 24, 29]);
  assert.deepEqual(ids({ 29: "1" }), [22, 21, 24, 29, 28]);
  assert.equal(draftInputKind(rows[2]), "multiselect");
  assert.deepEqual(draftOptionalDefinitions(rows, [rows[0]], "sale", 1, {}).map((d) => d.id), [22, 24, 29]);
});

test("üst kategoriden gelen oda sayısı zorunlu sayılmaz", () => {
  assert.deepEqual(draftAttributeDefinitions([{ id: 1, is_room_count: true, inherited: true }, { id: 2, is_room_count: true, inherited: false }], new Set(), "sale", 1).map((d) => d.id), [2]);
});

test("kategori değişince ortak özellikler korunur, eskisine ait olanlar silinir", () => {
  const daire = [
    { id: 1, name: "metrekare-brut", input_type: "number" },
    { id: 2, name: "oda-sayisi", input_type: "select", options: ["2+1", "3+1"] },
    { id: 3, name: "bulundugu-kat", input_type: "select", options: ["1", "2"] },
    { id: 4, name: "isitma", input_type: "multiselect", options: ["Kombi", "Klima"] },
    { id: 5, name: "devren", input_type: "boolean" },
    { id: 6, name: "", input_type: "text" },
  ];
  const isYeri = [
    { id: 11, name: "metrekare-brut", input_type: "number" },
    { id: 12, name: "oda-sayisi", input_type: "select", options: ["1", "2"] },
    { id: 14, name: "isitma", input_type: "multiselect", options: ["Klima", "Soba"] },
    { id: 15, name: "devren", input_type: "text" },
    { id: 16, name: "", input_type: "text" },
  ];
  const values = { 1: "120", 2: "3+1", 3: "2", 4: '["Kombi","Klima"]', 5: "1", 6: "x" };
  assert.deepEqual(carryAttributeValues(daire, isYeri, values), { 11: "120", 14: '["Klima"]' });
  assert.deepEqual(carryAttributeValues(daire, [], values), {});
  assert.deepEqual(carryAttributeValues(daire, daire, values), values);
});

test("taslak güncellenirken bırakılan özellik null gider", () => {
  assert.deepEqual(replacedAttributes(["1", "3"], { "1": "120", "11": "5" }), { "1": "120", "3": null, "11": "5" });
  assert.deepEqual(replacedAttributes([], {}), {});
});
