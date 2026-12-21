import assert from "node:assert/strict";
import test from "node:test";

import {
  EXPENSE_DEFAULTS, activeFilterCount, categoryLabel, deleteConfirmText, expenseExportQuery, expenseQuery, fmtDate, fmtMoney, parseAmount, vatFromInclusive,
} from "./expense-ledger.ts";

test("varsayılan dönem bu ay, sıralama tarih azalan", () => {
  const q = new URLSearchParams(expenseQuery(EXPENSE_DEFAULTS));
  assert.equal(q.get("period"), "this_month");
  assert.equal(q.get("sort"), "date");
  assert.equal(q.get("dir"), "desc");
  assert.equal(q.has("from"), false);
});

test("özel dönem tarihleri ve çoklu kategori gönderilir", () => {
  const q = new URLSearchParams(expenseQuery({ ...EXPENSE_DEFAULTS, period: "custom", from: "2026-01-01", to: "2026-03-31", category_ids: "1,3", payment_status: "pending" }, 2));
  assert.equal(q.get("from"), "2026-01-01");
  assert.deepEqual(q.getAll("category_ids[]"), ["1", "3"]);
  assert.equal(q.get("payment_status"), "pending");
  assert.equal(q.get("page"), "2");
  assert.equal(new URLSearchParams(expenseExportQuery(EXPENSE_DEFAULTS)).has("page"), false);
});

test("biçimleme ve Türkçe tutar", () => {
  assert.equal(fmtDate("2026-12-12"), "12.12.2026");
  assert.ok(fmtMoney(25000).includes("25.000,00"));
  assert.equal(parseAmount("25.000,50"), 25000.5);
  assert.equal(parseAmount("abc"), null);
  assert.equal(vatFromInclusive(1200, 20), 200);
  assert.equal(categoryLabel({ name: "Kira", is_active: false }), "Kira (pasif)");
  assert.match(deleteConfirmText({ spent_on: "2026-12-12", category_name: "Kira", amount: 25000 }), /^Bu gider kaydı silinecek: 12\.12\.2026 · Kira · 25\.000,00/);
  assert.equal(activeFilterCount({ ...EXPENSE_DEFAULTS, period: "this_year", q: "kira" }), 1);
});

test("çekmece, kategori, onay ve mobil filtre katmanları document.body portalında; tüm çağrılar proxy üzerinden", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/portal/office/screens/expense-ledger.tsx", import.meta.url), "utf8");
  const portals = src.split("createPortal(").length - 1;
  assert.ok(portals >= 5);
  assert.equal(src.split("document.body,").length - 1 >= portals, true);
  assert.ok(src.includes('typeof document !== "undefined"'));
  assert.ok(src.includes(".exp-drawer-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1000"));
  assert.ok(src.includes("z-index:1001"));
  assert.ok(src.includes("z-index:1002"));
  assert.ok(src.includes(".exp-range-field{grid-column:span 2;min-width:0}"));
  src.split("createPortal(").slice(1).forEach((p) => assert.ok(p.slice(0, 400).includes("<style>{EXP_CSS}</style>")));
  assert.ok(src.includes('officeCall("reports/expenses?"'));
  assert.ok(src.includes('"/api/v1/portal/office/" + path'));
  assert.ok(src.includes('"/api/v1/portal/office/reports/expenses/export?"'));
  const banned = new RegExp("\\b" + ["r", "e", "o", "s"].join("") + "\\b|re" + "bit", "i");
  assert.equal(banned.test(src), false);
  assert.equal(banned.test(readFileSync(new URL("./expense-ledger.ts", import.meta.url), "utf8")), false);
});

test("mobil «+ Gider Ekle» düğmesi document.body portalında, çekmece altında ve katman açıkken gizli", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/portal/office/screens/expense-ledger.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\{canWrite \? \(\s*<button[^>]*exp-fab/);
  assert.match(src, /canWrite && !overlayOpen && typeof document !== "undefined" \? createPortal\(\s*<div className="exp-portal exp-fab-portal">\s*<style>\{EXP_CSS\}<\/style>\s*<button[^>]*exp-fab[\s\S]*?document\.body,/);
  assert.ok(src.includes("const overlayOpen = drawer !== null || categoriesOpen || confirmDelete !== null || mobileFilters;"));
  assert.ok(src.includes(".exp-fab{display:inline-flex;align-items:center;position:fixed;right:16px;bottom:80px;z-index:950"));
  assert.ok(src.includes(".exp-more{display:none}.exp-fab{display:none}"));
  assert.ok(src.includes("width:16px!important;height:16px!important"));
  assert.ok(src.includes("appearance:auto!important;position:static!important"));
});
