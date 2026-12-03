import assert from "node:assert/strict";
import test from "node:test";

import {
  INVOICE_QUERY_KEYS,
  canChangeCollectionStatus,
  compactIban,
  defaultPeriod,
  filtersToQuery,
  formatDate,
  formatIban,
  formatMoney,
  isValidTrIban,
  paymentPrefill,
  statementTotalsMatch,
} from "./finance.ts";

const SAMPLE_IBAN = "TR330006100519786457841326";

test("TR IBAN accepts spaces and checks mod-97", () => {
  assert.equal(isValidTrIban("TR33 0006 1005 1978 6457 8413 26"), true);
  assert.equal(isValidTrIban(SAMPLE_IBAN.toLowerCase()), true);
  assert.equal(isValidTrIban("TR330006100519786457841327"), false);
  assert.equal(isValidTrIban("DE330006100519786457841326"), false);
  assert.equal(isValidTrIban("TR33000610051978645784132"), false);
  assert.equal(compactIban("tr33 0006"), "TR330006");
  assert.equal(formatIban(SAMPLE_IBAN), "TR33 0006 1005 1978 6457 8413 26");
});

test("payment prefill is the smaller of invoice remaining and cari open debt", () => {
  assert.equal(paymentPrefill(100, 40), 40);
  assert.equal(paymentPrefill(40, 100), 40);
  assert.equal(paymentPrefill(80.5, 80.5), 80.5);
  assert.equal(paymentPrefill(25, 0), 0);
  assert.equal(paymentPrefill(25, -10), 0);
  assert.equal(paymentPrefill(0, 40), 0);
});

test("money and dates use Turkish grouping", () => {
  assert.equal(formatMoney(1250.5).replace(/\u00a0/g, " "), "₺1.250,50");
  assert.equal(formatMoney(Number.NaN).replace(/\u00a0/g, " "), "₺0,00");
  assert.equal(formatDate("2026-01-05"), "05.01.2026");
  assert.equal(formatDate(""), "—");
  assert.equal(formatDate(null), "—");
});

test("default statement period is the year start through today", () => {
  assert.deepEqual(defaultPeriod(new Date(2026, 2, 15)), { date_from: "2026-01-01", date_to: "2026-03-15" });
});

test("statement totals follow debit minus credit", () => {
  assert.equal(statementTotalsMatch({
    opening_balance: 100,
    closing_balance: 80,
    totals: { debit: 50, credit: 70 },
    rows: [
      { debit: 50, credit: 0, balance: 150 },
      { debit: 0, credit: 70, balance: 80 },
    ],
  }), true);
  assert.equal(statementTotalsMatch({
    opening_balance: 100,
    closing_balance: 90,
    rows: [{ debit: 0, credit: 10, balance: 80 }],
  }), false);
});

test("invoice filters become a whitelisted query", () => {
  const query = filtersToQuery({
    office_id: "4",
    status: "open",
    date_from: "",
    date_to: "2026-03-01",
    amount_min: "10",
    amount_max: "",
    include_passive: "0",
    extra: "no",
  }, INVOICE_QUERY_KEYS, { page: "2" });
  const params = new URLSearchParams(query.slice(1));
  assert.equal(params.get("office_id"), "4");
  assert.equal(params.get("status"), "open");
  assert.equal(params.get("date_to"), "2026-03-01");
  assert.equal(params.get("amount_min"), "10");
  assert.equal(params.get("page"), "2");
  assert.equal(params.has("date_from"), false);
  assert.equal(params.has("include_passive"), false);
  assert.equal(params.has("extra"), false);
  assert.equal(filtersToQuery({ include_passive: "1" }, ["include_passive"]), "?include_passive=1");
});

test("çek and senet collection status only moves forward from beklemede", () => {
  assert.equal(canChangeCollectionStatus("beklemede", "tahsil_edildi"), true);
  assert.equal(canChangeCollectionStatus("beklemede", "karsiliksiz"), true);
  assert.equal(canChangeCollectionStatus("beklemede", "beklemede"), false);
  assert.equal(canChangeCollectionStatus("tahsil_edildi", "beklemede"), false);
  assert.equal(canChangeCollectionStatus("karsiliksiz", "tahsil_edildi"), false);
  assert.equal(canChangeCollectionStatus("portfoyde", "tahsil_edildi"), false);
});
