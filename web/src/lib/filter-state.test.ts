import assert from "node:assert/strict";
import test from "node:test";

import { decodeFilters, encodeFilters, filterStorageKey, readStoredFilters, resolveFilters } from "./filter-state.ts";

const defaults = { city: "", status: "open" };

test("storage key and url encode omit defaults", () => {
  assert.equal(filterStorageKey("demands"), "sk:filters:demands");
  const params = encodeFilters({ city: "34", status: "open" }, defaults);
  assert.equal(params.toString(), "city=34");
  assert.deepEqual(decodeFilters(params, defaults), { city: "34" });
});

test("url wins over stored values key by key", () => {
  const stored = { city: "06", status: "closed" };
  const url = decodeFilters(new URLSearchParams("status=open"), defaults);
  assert.deepEqual(resolveFilters(defaults, stored, url), { city: "06", status: "open" });
  assert.deepEqual(resolveFilters(defaults, stored, {}), { city: "06", status: "closed" });
  assert.deepEqual(resolveFilters(defaults, {}, {}), defaults);
});

test("stored json keeps string fields and merge drops unknown keys", () => {
  assert.deepEqual(readStoredFilters(JSON.stringify({ city: "35", extra: "no", status: 1 })), { city: "35", extra: "no" });
  assert.deepEqual(resolveFilters(defaults, { city: "35", extra: "no" }, {}), { city: "35", status: "open" });
  assert.deepEqual(readStoredFilters("{"), {});
  assert.deepEqual(readStoredFilters(null), {});
});
