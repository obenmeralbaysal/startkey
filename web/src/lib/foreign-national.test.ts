import assert from "node:assert/strict";
import test from "node:test";

import { FOREIGN_NATIONAL_HELP } from "./foreign-national.ts";

test("foreign national help says the mark alone does not open external publishing", () => {
  assert.equal(FOREIGN_NATIONAL_HELP.includes("tek başına dış yayını açmaz"), true);
});

import { contactSavedMessage } from "./foreign-national.ts";

test("foreign national help mentions listed portfolios may be taken down", () => {
  assert.equal(FOREIGN_NATIONAL_HELP.includes("yayından kalkabilir"), true);
});

test("saved message adds affected listing counts only when there is an effect", () => {
  assert.equal(contactSavedMessage({ reevaluated: 0, taken_down: 0 }), "Kişi kaydedildi.");
  assert.equal(contactSavedMessage(null), "Kişi kaydedildi.");
  assert.equal(contactSavedMessage({ reevaluated: 2, taken_down: 0 }), "Kişi kaydedildi. Bu kişinin 2 ilanı yeniden değerlendirildi.");
  assert.equal(contactSavedMessage({ reevaluated: 2, taken_down: 1 }), "Kişi kaydedildi. Bu kişinin 2 ilanı yeniden değerlendirildi; 1 ilan yayından kalktı.");
});
