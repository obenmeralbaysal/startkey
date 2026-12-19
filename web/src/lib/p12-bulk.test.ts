import assert from "node:assert/strict";
import test from "node:test";

import { bulkListPath, bulkPublishBody, canSendOfficeBulk, type BulkDraft } from "./p12-bulk.ts";

const draft = (extra: Partial<BulkDraft> = {}): BulkDraft => ({
  title: "Duyuru",
  body: "Metin",
  scope: "network",
  officeIds: [9, 10],
  roleNames: ["agent"],
  sendAt: "",
  ownOfficeId: 4,
  ...extra,
});

test("an office manager payload cannot target the network or another office", () => {
  assert.equal(canSendOfficeBulk("agent"), false);
  assert.equal(canSendOfficeBulk("office_manager"), true);
  const published = bulkPublishBody("office", draft({ scope: "network", officeIds: [9, 10] }), false);
  assert.equal(published.ok, true);
  if (!published.ok) return;
  assert.equal(published.body.scope, "offices");
  assert.deepEqual(published.body.office_ids, [4]);
  assert.equal("network_id" in published.body, false);
  const preview = bulkPublishBody("office", draft({ scope: "network", officeIds: [2] }), true);
  assert.equal(preview.ok, true);
  if (!preview.ok) return;
  assert.equal(preview.body.scope, "offices");
  assert.deepEqual(preview.body.office_ids, [4]);
  assert.equal(bulkListPath("office", { only_mine: "0", date_from: "2026-12-01", date_to: "" }), "bulk-notifications?only_mine=1&date_from=2026-12-01");
});

test("franchise bulk can target the network or selected offices", () => {
  const network = bulkPublishBody("hq", draft(), false);
  assert.equal(network.ok, true);
  if (!network.ok) return;
  assert.equal(network.body.scope, "network");
  assert.equal("office_ids" in network.body, false);
  const offices = bulkPublishBody("hq", draft({ scope: "offices" }), true);
  assert.equal(offices.ok, true);
  if (!offices.ok) return;
  assert.deepEqual(offices.body.office_ids, [9, 10]);
  assert.equal(bulkListPath("hq", { only_mine: "0", date_from: "", date_to: "2026-12-04" }), "bulk-notifications?only_mine=0&date_to=2026-12-04");
  assert.equal(bulkPublishBody("hq", draft({ scope: "offices", officeIds: [] }), true).ok, false);
});
