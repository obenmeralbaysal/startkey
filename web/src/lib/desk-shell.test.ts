import assert from "node:assert/strict";
import test from "node:test";

import { hqDeskAccount, hqDeskLinks, portalDeskHref } from "./desk-shell.ts";

test("hq desk admits admins and franchise readers, and bounces office context", () => {
  const admin = hqDeskAccount(
    { is_admin: true, first_name: "Me" },
    { id: 3, first_name: "Ada", last_name: "Lovelace", email: "ada@startkey.test" },
  );
  assert.ok(admin);
  assert.equal(admin.is_admin, true);
  assert.equal(admin.canSeeHq, true);
  assert.equal(admin.first_name, "Ada");
  assert.equal(admin.email, "ada@startkey.test");
  assert.equal(admin.id, 3);

  const staff = hqDeskAccount(
    { role: "franchise_staff", context: "network" },
    { id: 8, first_name: "Sam", last_name: "Staff", email: "sam@startkey.test", role: "franchise_staff" },
  );
  assert.ok(staff);
  assert.equal(staff.canSeeHq, false);
  assert.equal(staff.role, "franchise_staff");

  const adminRole = hqDeskAccount(
    { role: "franchise_admin", context: "network" },
    { first_name: "Fran", last_name: "Admin", email: "fran@startkey.test", role: "franchise_admin" },
  );
  assert.ok(adminRole);
  assert.equal(adminRole.canSeeHq, true);

  const sessionAdmin = hqDeskAccount({ role: "owner" }, { is_admin: true, email: "hq@startkey.test" });
  assert.ok(sessionAdmin);
  assert.equal(sessionAdmin.canSeeHq, true);
  assert.equal(sessionAdmin.email, "hq@startkey.test");

  assert.equal(hqDeskAccount({ role: "franchise_staff", context: "office" }, { role: "franchise_staff", context: "office" }), null);
  assert.equal(hqDeskAccount({ role: "owner", context: "office" }, { role: "owner" }), null);
  assert.equal(hqDeskAccount(null, null), null);
});

test("franchise staff menu keeps education, awards, and clubs", () => {
  const labels = hqDeskLinks({
    lang: "tr",
    canSeeHq: false,
    contentLabel: "İçerik",
    current: "egitim",
  }).map((link) => link.label);
  assert.equal(labels.includes("Eğitim/Seminer"), true);
  assert.equal(labels.includes("Ödüller"), true);
  assert.equal(labels.includes("Kulüpler"), true);
  assert.equal(labels.includes("Danışmanlar"), false);
});

test("portal desk gate falls back to the HQ panel when landing is missing", () => {
  assert.equal(portalDeskHref(null, "tr"), "/portal/desk/panel");
  assert.equal(portalDeskHref(undefined, "en"), "/portal/desk/panel?lang=en");
  assert.equal(portalDeskHref("/portal/office?lang=de", "en"), "/portal/office?lang=de");
});
