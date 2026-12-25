import assert from "node:assert/strict";
import test from "node:test";

import {
  BULK_ROLE_OPTIONS,
  bulkListPath,
  bulkPublishBody,
  bulkRoleSelected,
  canSendOfficeBulk,
  toggleBulkRole,
  type BulkDraft,
} from "./p12-bulk.ts";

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

const ADVISOR_ROLES = ["agent", "consultant", "advisor"];
const advisor = BULK_ROLE_OPTIONS.filter((option) => option.label.startsWith("Danışman"));

test("the role list shows one advisor option and still covers every role name", () => {
  assert.deepEqual(advisor.map((option) => option.label), ["Danışman"]);
  const labels = BULK_ROLE_OPTIONS.map((option) => option.label);
  assert.equal(new Set(labels).size, labels.length);
  assert.deepEqual(
    BULK_ROLE_OPTIONS.flatMap((option) => option.roles).sort(),
    ["advisor", "agent", "broker", "consultant", "franchise_admin", "franchise_staff", "manager", "office_manager", "owner"],
  );
});

test("choosing the advisor option targets all advisor roles in preview and send", () => {
  const roleNames = toggleBulkRole(["owner"], advisor[0]);
  for (const mode of ["hq", "office"] as const) {
    for (const preview of [true, false]) {
      const built = bulkPublishBody(mode, draft({ roleNames }), preview);
      assert.equal(built.ok, true);
      if (built.ok) assert.deepEqual(built.body.role_names, ["owner", ...ADVISOR_ROLES]);
    }
  }
  assert.deepEqual(toggleBulkRole(roleNames, advisor[0]), ["owner"]);
});

test("a value holding only one advisor role is shown as selected, sent in full and cleared at once", () => {
  for (const role of ADVISOR_ROLES) {
    assert.equal(bulkRoleSelected([role], advisor[0]), true);
    const built = bulkPublishBody("hq", draft({ roleNames: [role] }), false);
    assert.equal(built.ok, true);
    if (built.ok) assert.deepEqual(built.body.role_names, ADVISOR_ROLES);
    assert.deepEqual(toggleBulkRole([role], advisor[0]), []);
  }
});

test("no selected role leaves the audience unfiltered and unknown roles are dropped", () => {
  for (const roleNames of [[], ["bilinmeyen"]]) {
    const built = bulkPublishBody("hq", draft({ roleNames }), false);
    assert.equal(built.ok, true);
    if (built.ok) assert.equal("role_names" in built.body, false);
  }
});
