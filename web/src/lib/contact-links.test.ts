import assert from "node:assert/strict";
import test from "node:test";

import { contactDemandRows, contactPortfolioRows } from "./contact-links.ts";

const payload = { data: {
  portfolios: [{ id: 12, title: "Örnek daire", status: "active", portfolio_type: "sale", price: "4500000.00", currency: "TRY" }, { id: 13, title: "", status: "draft", price: null }, { title: "id yok" }],
  demands: [{ id: 5, status: "active", listing_type: "rent", created_at: "2026-12-01T21:30:00Z" }],
} };

test("linked listings open the listing", () => {
  const list = contactPortfolioRows(payload);
  assert.deepEqual(list.map((row) => row.href), ["/portal/office/portfolios/12", "/portal/office/portfolios/13"]);
  assert.match(list[0].detail, /4\.500\.000 TL/);
  assert.equal(list[1].title, "Portföy #13");
});

test("linked demands open the demand with an Istanbul date", () => {
  const [row] = contactDemandRows(payload);
  assert.equal(row.href, "/portal/office/demands/5");
  assert.match(row.detail, /^02\.12\.2026/);
});

test("a missing payload is an empty list", () => {
  assert.deepEqual(contactPortfolioRows(null), []);
  assert.deepEqual(contactDemandRows({ data: {} }), []);
});
