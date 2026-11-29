import assert from "node:assert/strict";
import test from "node:test";

import { demandCloseBody, demandRoute } from "./demand-route.ts";

test("demand ids route to the list, the form, the office pool, a record, or a missing page", () => {
  assert.equal(demandRoute(undefined), "list");
  assert.equal(demandRoute("new"), "create");
  assert.equal(demandRoute("pool"), "pool");
  assert.equal(demandRoute("15"), "detail");
  assert.equal(demandRoute("0"), "missing");
  assert.equal(demandRoute("abc"), "missing");
  assert.equal(demandRoute("12a"), "missing");
  assert.equal(demandRoute("pool/1"), "missing");
});

test("closing a demand posts the chosen result and skips a blank note", () => {
  assert.deepEqual(demandCloseBody("failure", "  not satıldı "), { result: "failure", note: "not satıldı" });
  assert.deepEqual(demandCloseBody("cancelled", " "), { result: "cancelled" });
  assert.deepEqual(demandCloseBody("success", ""), { result: "success" });
  assert.equal(Object.hasOwn(demandCloseBody("cancelled", " "), "note"), false);
});
