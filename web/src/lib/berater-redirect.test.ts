import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server.js";

import { middleware } from "../middleware.ts";

function locationOf(path: string): URL | null {
  const response = middleware(new NextRequest(`http://localhost${path}`));
  const location = response.headers.get("location");
  return location ? new URL(location) : null;
}

test("/de/berater redirects permanently and keeps the query string", () => {
  const plain = middleware(new NextRequest("http://localhost/de/berater"));
  assert.equal(plain.status, 301);
  const plainUrl = new URL(plain.headers.get("location") ?? "");
  assert.equal(plainUrl.pathname, "/de/immobilienmakleren");
  assert.equal(plainUrl.search, "");

  const kept = middleware(new NextRequest("http://localhost/de/berater?city=berlin&x=1"));
  assert.equal(kept.status, 301);
  const keptUrl = new URL(kept.headers.get("location") ?? "");
  assert.equal(keptUrl.pathname, "/de/immobilienmakleren");
  assert.equal(keptUrl.search, "?city=berlin&x=1");

  const slash = middleware(new NextRequest("http://localhost/de/berater/"));
  assert.equal(slash.status, 301);
  assert.equal(new URL(slash.headers.get("location") ?? "").pathname, "/de/immobilienmakleren");
});

test("the berater rule does not redirect the destination or other consultant paths", () => {
  for (const path of ["/de/immobilienmakleren", "/de/danisman-liste", "/tr/berater"]) {
    const response = middleware(new NextRequest(`http://localhost${path}`));
    assert.notEqual(response.status, 301);
    assert.equal(locationOf(path), null);
  }
});
