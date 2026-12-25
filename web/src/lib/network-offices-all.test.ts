import assert from "node:assert/strict";
import { test } from "node:test";

import { loadAllNetworkOffices, NETWORK_OFFICES_PAGE_SIZE } from "./network-offices-all.ts";

test("#3187 office picker reads every network office, including offices after the first page", async () => {
  const offices = Array.from({ length: 94 }, (_, index) => ({ id: index + 1, name: "Ofis " + (index + 1) }));
  offices[93] = { id: 258, name: "TEST StartKey Portal Fixture Office" };
  const calls: string[] = [];
  // Old backend: per_page is capped at 20, so the picker must follow total_pages.
  const rows = await loadAllNetworkOffices(async (url) => {
    calls.push(url);
    const page = Number(new URL(url, "http://x").searchParams.get("page") ?? "1");
    return { data: offices.slice((page - 1) * 20, page * 20), pagination: { current_page: page, per_page: 20, total_items: 94, total_pages: 5 } };
  });
  assert.equal(rows.length, 94);
  assert.ok(rows.some((row) => (row as { id: number }).id === 258));
  assert.equal(calls.length, 5);
  assert.ok(calls[0].includes("per_page=" + NETWORK_OFFICES_PAGE_SIZE));

  const single = await loadAllNetworkOffices(async () => ({ data: offices, pagination: { current_page: 1, per_page: 500, total_items: 94, total_pages: 1 } }));
  assert.equal(single.length, 94);
});
