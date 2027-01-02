import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  attributePayload,
  changedAttributePayload,
  displayAttributeValue,
  inputKind,
  optionalAttributeDefinitions,
  type AttributeRow,
} from "./attribute-fields.ts";

const pump: AttributeRow = {
  id: 11,
  name: "pump_count",
  label: "Pompa Sayısı",
  input_type: "number",
  scope: "property",
  category_id: 10,
  inherited: true,
  is_required: false,
  listing_type: null,
  office_id: null,
  sort_order: 1,
};

const own: AttributeRow = {
  id: 12,
  label: "Tabela",
  input_type: "text",
  scope: "property",
  category_id: 20,
  inherited: false,
  is_required: false,
  sort_order: 2,
};

const requiredAtActive: AttributeRow = {
  id: 13,
  label: "Zorunlu Alan",
  input_type: "text",
  scope: "property",
  category_id: 10,
  inherited: true,
  is_required: true,
  required_stages_sale: ["active"],
  sort_order: 0,
};

const dated: AttributeRow = {
  id: 14,
  label: "Ruhsat Tarihi",
  input_type: "date",
  scope: "property",
  category_id: 20,
  is_required: false,
  sort_order: 3,
};

const installment: AttributeRow = {
  id: 21,
  label: "Taksitli Satış",
  input_type: "select",
  options: ["Var", "Yok"],
  scope: "property",
  is_required: false,
  sort_order: 4,
};

const downPayment: AttributeRow = {
  id: 22,
  label: "Peşinat",
  input_type: "number",
  parent_id: 21,
  show_when_value: "Var",
  scope: "property",
  is_required: false,
  sort_order: 5,
};

function labels(rows: AttributeRow[]): string[] {
  return rows.map((row) => String(row.label));
}

test("optional definitions are included and required-at-active definitions are excluded", () => {
  const rows = optionalAttributeDefinitions(
    [
      pump,
      own,
      requiredAtActive,
      { id: 30, label: "Site", input_type: "text", scope: "complex", is_required: false },
      { id: 31, label: "Başka ofis", input_type: "text", scope: "property", office_id: 99, is_required: false },
      { id: 32, label: "Kira", input_type: "text", scope: "property", listing_type: "rent", is_required: false },
    ],
    { type: "sale", officeId: 5, values: {} },
  );
  assert.deepEqual(labels(rows), ["Pompa Sayısı", "Tabela"]);
});

test("date definition maps to input kind date", () => {
  assert.equal(inputKind(dated), "date");
  assert.equal(inputKind(installment), "select");
  assert.equal(inputKind({ input_type: "checkbox" }), "checkbox");
  assert.equal(inputKind(pump), "number");
  assert.equal(inputKind(own), "text");
});

test("inherited definition from a parent category is included", () => {
  const rows = optionalAttributeDefinitions([pump, own, requiredAtActive], {
    type: "sale",
    officeId: 5,
    values: {},
  });
  const inherited = rows.find((row) => row.label === "Pompa Sayısı");
  assert.equal(inherited?.category_id, 10);
  assert.equal(inherited?.inherited, true);
  assert.equal(rows.some((row) => row.category_id === 20), true);
  assert.equal(rows.some((row) => row.id === requiredAtActive.id), false);
});

test("Peşinat stays hidden until Taksitli Satış is Var", () => {
  const hidden = optionalAttributeDefinitions([installment, downPayment], {
    type: "sale",
    officeId: 5,
    values: {},
  });
  assert.deepEqual(labels(hidden), ["Taksitli Satış"]);

  const other = optionalAttributeDefinitions([installment, downPayment], {
    type: "sale",
    officeId: 5,
    values: { 21: "Yok" },
  });
  assert.deepEqual(labels(other), ["Taksitli Satış"]);

  const shown = optionalAttributeDefinitions([installment, downPayment], {
    type: "sale",
    officeId: 5,
    values: { 21: "Var" },
  });
  assert.deepEqual(labels(shown), ["Taksitli Satış", "Peşinat"]);
});

test("payload builder drops empty values and sends Y-m-d", () => {
  assert.deepEqual(
    attributePayload(
      [dated, own, pump],
      { 14: "03.12.2026", 12: "", 11: "2" },
    ),
    [
      { definition_id: 14, value: "2026-12-03" },
      { definition_id: 11, value: "2" },
    ],
  );
  assert.deepEqual(attributePayload([dated], { 14: "2026-12-03" }), [
    { definition_id: 14, value: "2026-12-03" },
  ]);
  assert.deepEqual(
    changedAttributePayload(
      [dated, own, pump],
      { 14: "03.12.2026", 12: "", 11: "2" },
      {},
    ),
    [
      { definition_id: 14, value: "2026-12-03" },
      { definition_id: 11, value: "2" },
    ],
  );
});

test("a cleared field is sent as an empty value", () => {
  assert.deepEqual(
    changedAttributePayload([own, pump], { 12: "", 11: "" }, { 12: "Tabela", 11: "2" }),
    [
      { definition_id: 12, value: "" },
      { definition_id: 11, value: "" },
    ],
  );
});

test("closing a child condition sends the parent value that closed it", () => {
  assert.deepEqual(
    changedAttributePayload(
      [installment, downPayment],
      { 21: "Yok", 22: "99" },
      { 21: "Var", 22: "30" },
    ),
    [{ definition_id: 21, value: "Yok" }],
  );
  assert.deepEqual(
    changedAttributePayload(
      [installment, downPayment],
      { 21: "", 22: "99" },
      { 21: "Var", 22: "30" },
    ),
    [{ definition_id: 21, value: "" }],
  );
});

test("unchanged optional attributes produce an empty payload", () => {
  assert.deepEqual(
    changedAttributePayload(
      [installment, downPayment, own, dated],
      { 21: "Var", 22: "30", 12: "Tabela", 14: "2026-12-03" },
      { 21: "Var", 22: "30", 12: "Tabela", 14: "03.12.2026" },
    ),
    [],
  );
});

test("dd.mm.yyyy stored dates display as Y-m-d", () => {
  assert.equal(displayAttributeValue("date", "03.12.2026"), "2026-12-03");
  assert.equal(displayAttributeValue("date", "2026-12-03"), "2026-12-03");
  assert.equal(displayAttributeValue("date", "2026-12-03T00:00:00"), "2026-12-03");
  assert.equal(displayAttributeValue("text", "03.12.2026"), "03.12.2026");
});

test("OptionalAttributes renders a date input and work.tsx mounts it", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const component = readFileSync(join(dir, "OptionalAttributes.tsx"), "utf8");
  const work = readFileSync(join(dir, "../office/work.tsx"), "utf8");
  assert.equal(component.includes('type="date"'), true);
  assert.equal(component.includes("Ek bilgiler (isteğe bağlı)"), true);
  assert.equal(component.includes("include_inherited=1"), true);
  assert.equal(
    work.includes('import { OptionalAttributes } from "@/components/portal/reos-portfolios/OptionalAttributes";'),
    true,
  );
  assert.equal(
    work.includes('<OptionalAttributes id={id} portfolio={portfolio} canWrite={canWritePortfolio}'),
    true,
  );
  assert.equal(work.includes("setEidsRefresh("), true);
  assert.equal(work.includes("refreshKey={eidsRefresh}"), true);
  const completionStart = work.indexOf("<PortfolioCompletion");
  const optionalStart = work.indexOf("<OptionalAttributes");
  const completion = work.slice(completionStart, optionalStart);
  assert.equal(completion.includes("onSaved={refreshDetail}"), true);
  const refreshStart = work.indexOf("const refreshDetail =");
  const refresh = work.slice(refreshStart, work.indexOf("\n", refreshStart));
  assert.equal(refresh.includes("setEidsRefresh("), true);
  assert.equal(refresh.includes("item.reload()"), true);
});

test("optional attribute save reports no change without announcing success", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const component = readFileSync(join(dir, "OptionalAttributes.tsx"), "utf8");
  const saveStart = component.indexOf("function save");
  const saveEnd = component.indexOf("return (", saveStart);
  const save = component.slice(saveStart, saveEnd);
  const emptyAt = save.indexOf("attributes.length === 0");
  const requestAt = save.indexOf("officeCall");
  const savedAt = save.indexOf('notice("Alanlar kaydedildi.")');
  const emptyBranch = save.slice(emptyAt, requestAt);
  assert.equal(save.includes('notice("Değişiklik yok")'), true);
  assert.equal(save.includes('notice("Alanlar kaydedildi.")'), true);
  assert.equal(emptyAt >= 0 && requestAt > emptyAt && savedAt > requestAt, true);
  assert.equal(emptyBranch.includes("Alanlar kaydedildi."), false);
  assert.equal(emptyBranch.includes("return"), true);
  assert.equal(component.includes("changedAttributePayload"), true);
});

test("legacy takas is hidden when takas_kabul is loaded", () => {
  const legacy = { id: 40, name: "takas", label: "Takas", input_type: "boolean", scope: "property", is_required: false, sort_order: 1 };
  const accepted = { id: 41, name: "takas_kabul", label: "Takas Kabul", input_type: "select", options: ["Var", "Yok"], scope: "property", is_required: false, sort_order: 2 };
  const both = optionalAttributeDefinitions([legacy, accepted], { type: "sale", officeId: 5, values: {} });
  assert.deepEqual(labels(both), ["Takas Kabul"]);
  const onlyLegacy = optionalAttributeDefinitions([legacy], { type: "sale", officeId: 5, values: {} });
  assert.deepEqual(labels(onlyLegacy), ["Takas"]);
});

test("conditional child is saved only with its parent and only when the condition matches", () => {
  const ratio = { id: 23, name: "takas_orani", label: "Takas Oranı", input_type: "number", parent_id: 41, show_when_value: "Var", scope: "property", is_required: false };
  const accepted = { id: 41, name: "takas_kabul", label: "Takas Kabul", input_type: "select", options: ["Var", "Yok"], scope: "property", is_required: false };
  const tenant = { id: 51, name: "mevcut_kiraci", label: "Mevcut Kiracı", input_type: "select", options: ["Var", "Yok"], scope: "property", is_required: false };
  const rentEnd = { id: 52, name: "kira_bitis_tarihi", label: "Kira Bitiş", input_type: "date", parent_id: 51, show_when_value: "Var", scope: "property", is_required: false };
  assert.deepEqual(
    attributePayload([installment, downPayment, accepted, ratio], { 21: "Var", 22: "30", 41: "Var", 23: "10" }),
    [
      { definition_id: 21, value: "Var" },
      { definition_id: 22, value: "30" },
      { definition_id: 41, value: "Var" },
      { definition_id: 23, value: "10" },
    ],
  );
  assert.deepEqual(
    attributePayload([installment, downPayment, tenant, rentEnd], { 21: "Yok", 22: "30", 51: "Var", 52: "03.12.2026" }),
    [
      { definition_id: 21, value: "Yok" },
      { definition_id: 51, value: "Var" },
      { definition_id: 52, value: "2026-12-03" },
    ],
  );
});
