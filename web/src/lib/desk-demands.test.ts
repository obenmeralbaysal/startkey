import assert from "node:assert/strict";
import test from "node:test";

import {
  DESK_DEMAND_FILTER_DEFAULTS,
  budgetText,
  deskDemandQuery,
  deskDemandRows,
  placeLine,
  propertyLabel,
  remainingDaysText,
} from "./desk-demands.ts";

test("desk filters keep the active default and drop blanks", () => {
  const query = deskDemandQuery({
    ...DESK_DEMAND_FILTER_DEFAULTS,
    demand_no: "T-1",
    contact: "",
    include_expired: "1",
  }, 2);
  const params = new URLSearchParams(query);
  assert.equal(params.get("status"), "active");
  assert.equal(params.get("demand_no"), "T-1");
  assert.equal(params.get("include_expired"), "1");
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("per_page"), "20");
  assert.equal(params.has("contact"), false);
});

test("property label and remaining days use the card wording", () => {
  assert.equal(propertyLabel({ property_label: "Konut - Satılık" }), "Konut - Satılık");
  assert.equal(propertyLabel({ type: "konut", transaction: "sale" }), "Konut - Satılık");
  assert.equal(propertyLabel({}), "—");
  assert.equal(remainingDaysText(12), "12 Gün Kaldı");
  assert.equal(remainingDaysText(0), "0 Gün Kaldı");
  assert.equal(remainingDaysText(-1), "Süre doldu");
  assert.equal(remainingDaysText(null), "—");
});

test("place, budget, and rows follow the desk envelope", () => {
  assert.equal(placeLine("İstanbul", "Kadıköy", "Caferağa"), "İstanbul / Kadıköy / Caferağa");
  assert.equal(budgetText(1000, 2000, "TRY").includes("TRY"), true);
  const rows = deskDemandRows({ status: "success", data: { rows: [{ id: 3, demand_no: "T-3" }], meta: { page: 1 } } });
  assert.equal(rows[0]?.demand_no, "T-3");
});
