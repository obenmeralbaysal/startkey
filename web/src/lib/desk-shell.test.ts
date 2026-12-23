import assert from "node:assert/strict";
import test from "node:test";

import { canReadDeskDemands, hqDeskAccount, hqDeskLinks, portalDeskHref } from "./desk-shell.ts";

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

test("franchise staff sees Marka Talepleri in the HQ menu and no other admin-only item", () => {
  const links = hqDeskLinks({
    lang: "tr",
    canSeeHq: false,
    role: "franchise_staff",
    contentLabel: "İçerik",
    current: "talepler",
  });
  const labels = links.map((link) => link.label);
  assert.equal(labels.includes("Marka Talepleri"), true);
  assert.equal(links.find((link) => link.label === "Marka Talepleri")?.current, true);
  for (const hidden of ["Ekip Yönetimi", "Ofis/Bölge Yönetimi", "Portföyler", "Toplu Bildirim", "Raporlar", "Finans", "Aidat", "Gelen Kutusu", "Danışman Müşteri Yorumları", "Website Yönetimi"]) {
    assert.equal(labels.includes(hidden), false, hidden);
  }
  const sections = labels;
  const raporlar = sections.indexOf("Raporlar");
  assert.equal(raporlar, -1);
  assert.equal(sections.at(-1), "Ofis");
  // #3171: franchise_staff cannot read content, so İçerik and Başvurular are hidden.
  assert.equal(sections.includes("İçerik"), false);
  assert.equal(sections.includes("Başvurular"), false);
  assert.equal(sections.at(-2), "Kulüpler");
  assert.ok(sections.indexOf("Marka Talepleri") < sections.indexOf("Eğitim/Seminer"));

  const withoutRole = hqDeskLinks({ lang: "tr", canSeeHq: false, contentLabel: "İçerik", current: "panel" }).map((link) => link.label);
  assert.equal(withoutRole.includes("Marka Talepleri"), false);
});

test("HQ admins keep the full menu in order: Raporlar, Finans, Aidat, Website last", () => {
  const labels = hqDeskLinks({ lang: "tr", canSeeHq: true, role: "franchise_admin", contentLabel: "İçerik", current: "panel" }).map((link) => link.label);
  assert.equal(labels.includes("Marka Talepleri"), true);
  const start = labels.indexOf("Raporlar");
  assert.deepEqual(labels.slice(start, start + 3), ["Raporlar", "Finans", "Aidat"]);
  assert.deepEqual(labels.slice(-3), ["Website Yönetimi", "İçerik", "Ofis"]);
});

test("Marka Talepleri screen is readable by HQ admins and franchise staff only", () => {
  assert.equal(canReadDeskDemands({ canSeeHq: true, role: "franchise_admin" }), true);
  assert.equal(canReadDeskDemands({ canSeeHq: false, role: "franchise_staff" }), true);
  assert.equal(canReadDeskDemands({ canSeeHq: false, role: "owner" }), false);
  assert.equal(canReadDeskDemands({ canSeeHq: false, role: "office_manager" }), false);
  assert.equal(canReadDeskDemands({ canSeeHq: false, role: "agent" }), false);
  assert.equal(canReadDeskDemands({ canSeeHq: false, role: "" }), false);

  const staff = hqDeskAccount(
    { role: "franchise_staff", context: "network" },
    { role: "franchise_staff", context: "network" },
  );
  assert.ok(staff);
  assert.equal(staff.canSeeHq, false);
  assert.equal(canReadDeskDemands(staff), true);

  assert.equal(hqDeskAccount({ role: "franchise_staff", context: "office" }, { role: "franchise_staff", context: "office" }), null);
  assert.equal(hqDeskAccount({ role: "office_manager" }, { role: "office_manager" }), null);
  assert.equal(hqDeskAccount({ role: "agent", context: "office" }, { role: "agent" }), null);
});
