import assert from "node:assert/strict";
import { test } from "node:test";

import { collectConfirmMessage, openDebtOf, overpayWarning, prepaidCredit } from "./overpay.ts";

test("open debt is zero when the office is in credit or at zero", () => {
  assert.equal(openDebtOf(1000), 1000);
  assert.equal(openDebtOf(0), 0);
  assert.equal(openDebtOf(-500), 0);
  assert.equal(openDebtOf(Number.NaN), 0);
});

test("prepaid credit is only the amount above open debt", () => {
  assert.equal(prepaidCredit(1000, 1000), 0);
  assert.equal(prepaidCredit(999.99, 1000), 0);
  assert.equal(prepaidCredit(1500, 1000), 500);
  assert.equal(prepaidCredit(12000, 0), 12000);
  assert.equal(prepaidCredit(200, -50), 200);
  assert.equal(prepaidCredit(0, 1000), 0);
});

test("overpay warns but does not block, and an exact payment has no warning", () => {
  assert.equal(overpayWarning(1000, 1000), null);
  const warning = overpayWarning(1500, 1000, "TRY");
  assert.ok(warning);
  assert.match(warning, /açık borçtan fazla/);
  assert.match(warning, /peşin bakiye/);
  assert.match(warning, /kaydedilir/);
  const confirm = collectConfirmMessage(1500, 1000, "TRY");
  assert.match(confirm, /tahsilatı kaydedilecek/);
  assert.match(confirm, /peşin bakiye/);
  assert.equal(collectConfirmMessage(1000, 1000, "TRY").includes("peşin bakiye"), false);
});
