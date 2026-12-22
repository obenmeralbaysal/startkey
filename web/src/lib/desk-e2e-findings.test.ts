import assert from "node:assert/strict";
import test from "node:test";

import { deskRouteFromPathname } from "./desk-route-path.ts";
import { parseDeskParts } from "./desk-routes.ts";
import { officeRows, readOffices, readRoles } from "./desk-office-options.ts";
import { consultantStatusLabel } from "./consultant-status.ts";
import { stripEnglishErrorSuffix } from "../components/corporate/consultant-form.ts";
import { FOLLOW_UPS, NEGATIVE_FOLLOW_UPS } from "../components/portal/desk/p4/catalog.ts";
import { STATUS_FILTERS } from "./p8-integration.ts";

test("desk route follows the address bar after browser forward", () => {
  assert.equal(deskRouteFromPathname("/portal/desk/ofisler", parseDeskParts)?.section, "ofisler");
  assert.equal(deskRouteFromPathname("/portal/desk/panel", parseDeskParts)?.section, "panel");
  assert.equal(deskRouteFromPathname("/portal/desk", parseDeskParts)?.section, "panel");
  assert.equal(deskRouteFromPathname("/portal/login", parseDeskParts), null);
});

test("office lists are read from plain and wrapped payloads", () => {
  const rows = [{ id: 1, name: "Merkez" }, { id: 2, name: "Karşıyaka" }];
  assert.equal(readOffices(rows).length, 2);
  assert.equal(readOffices({ data: rows }).length, 2);
  assert.equal(readOffices({ data: { data: rows } }).length, 2);
  assert.equal(officeRows({ offices: rows }).length, 2);
});

test("role filter shows Turkish labels without raw system codes", () => {
  const roles = readRoles([{ id: 1, name: "agent" }, { id: 2, name: "office_manager" }, { id: 3, name: "owner" }, { id: 4, name: "Saha Ekibi" }]);
  const labels = roles.map((role) => role.label);
  for (const raw of ["agent", "office_manager", "owner"]) assert.equal(labels.includes(raw), false, raw);
  assert.equal(labels.includes("Saha Ekibi"), true);
});

test("consultant status labels are Turkish", () => {
  assert.equal(consultantStatusLabel("new"), "Yeni");
  assert.equal(consultantStatusLabel("accepted"), "Kabul edildi");
  assert.equal(consultantStatusLabel("rejected"), "Reddedildi");
});

test("english validation suffix becomes Turkish", () => {
  assert.equal(stripEnglishErrorSuffix("Ad en fazla 100 karakter olabilir. (and 1 more error)"), "Ad en fazla 100 karakter olabilir. (ve 1 hata daha)");
});

test("follow-up list has a rejected status and negative closings", () => {
  assert.equal(FOLLOW_UPS.some(([key]) => key === "reddedildi"), true);
  assert.deepEqual([...NEGATIVE_FOLLOW_UPS], ["kara_liste", "cop_kutusu", "reddedildi"]);
});

test("integration status filter labels are unique", () => {
  const labels = STATUS_FILTERS.map((item) => item.label);
  assert.equal(new Set(labels).size, labels.length);
});
