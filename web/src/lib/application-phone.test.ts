import assert from "node:assert/strict";
import test from "node:test";

import { createSubmitLock, isValidApplicationEmail, isValidApplicationPhone } from "./application-phone.ts";

test("application phone rejects short or malformed numbers", () => {
  for (const bad of ["123", "+90123", "0532 123", "abcdefghij", "1234567890", "0532 123 45 6a"]) {
    assert.equal(isValidApplicationPhone(bad), false, bad);
  }
});

test("application phone accepts Turkish formats and international numbers", () => {
  for (const good of ["05321234567", "5321234567", "+90 532 123 45 67", "905321234567", "0212 345 67 89", "+49 30 12345678"]) {
    assert.equal(isValidApplicationPhone(good), true, good);
  }
});

test("application email check", () => {
  assert.equal(isValidApplicationEmail("ali@example.com"), true);
  assert.equal(isValidApplicationEmail("ali.example.com"), false);
  assert.equal(isValidApplicationEmail("ali@example"), false);
});

test("submit lock drops the second submit until released", () => {
  const lock = createSubmitLock();
  assert.equal(lock.acquire(), true);
  assert.equal(lock.acquire(), false);
  lock.release();
  assert.equal(lock.acquire(), true);
});
