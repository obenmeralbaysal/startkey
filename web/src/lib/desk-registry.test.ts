import assert from "node:assert/strict";
import test from "node:test";

import { MENU } from "./desk-shell.ts";
import {
  DESK_SECTION_DEFS,
  OFFICE_TAB_DEFS,
  deskPathWith,
  parseDeskPartsWith,
  type DeskSectionDef,
} from "./desk-registry.ts";
import { OFFICE_TABS, deskPath, parseDeskParts } from "./desk-routes.ts";

test("desk sections and aliases are unique", () => {
  const ids = DESK_SECTION_DEFS.map((item) => item.section);
  assert.equal(new Set(ids).size, ids.length);
  const aliases = DESK_SECTION_DEFS.flatMap((item) => item.aliases.filter((alias) => alias !== item.section));
  assert.equal(new Set(aliases).size, aliases.length);
  for (const alias of aliases) assert.equal(ids.includes(alias), false);
  const tabs = OFFICE_TAB_DEFS.map((item) => item.id);
  assert.equal(new Set(tabs).size, tabs.length);
});

test("menu matches section defs in order", () => {
  assert.deepEqual(
    MENU.map((item) => ({ section: item.section, label: item.label, icon: item.icon, adminOnly: item.adminOnly })),
    DESK_SECTION_DEFS.map((item) => ({ section: item.section, label: item.label, icon: item.icon, adminOnly: item.adminOnly })),
  );
});

test("desk path and parse round-trip every section", () => {
  for (const def of DESK_SECTION_DEFS) {
    const parts = deskPath(def.section).replace(/^\/portal\/desk\//, "").split("/").filter(Boolean);
    assert.deepEqual(parseDeskParts(parts), { section: def.section, officeId: null, officeTab: null });
  }
  assert.deepEqual(parseDeskParts(deskPath("ofisler", 9, "gorseller").replace(/^\/portal\/desk\//, "").split("/")), {
    section: "ofisler",
    officeId: "9",
    officeTab: "gorseller",
  });
  assert.deepEqual(parseDeskParts(deskPath("aidat", 12).replace(/^\/portal\/desk\//, "").split("/")), {
    section: "aidat",
    officeId: "12",
    officeTab: null,
  });
});

test("ekip tabs replace the danismanlar section", () => {
  assert.equal(DESK_SECTION_DEFS.some((item) => item.section === "danismanlar"), false);
  const ekip = DESK_SECTION_DEFS.find((item) => item.section === "ekip");
  assert.ok(ekip);
  assert.deepEqual(ekip.tabs, ["kullanicilar", "portfoy-aktarimi", "unvanlar", "roller"]);
  assert.deepEqual(ekip.aliases, ["danismanlar", "consultants"]);
  assert.equal(deskPath("ekip"), "/portal/desk/ekip/kullanicilar");
  assert.deepEqual(parseDeskParts(["ekip", "roller"]), { section: "ekip", officeId: null, officeTab: null });
  assert.equal(parseDeskParts(["ekip", "x"]), null);
  assert.equal(parseDeskParts(["danismanlar"]), null);
});

test("office tabs keep the current order", () => {
  assert.deepEqual([...OFFICE_TABS], ["genel", "danismanlar", "gorseller", "paket", "aidat"]);
  assert.deepEqual(OFFICE_TAB_DEFS.map((item) => item.label), ["Genel bilgi", "Danışmanlar", "Görseller", "Paket-limit", "Aidat"]);
});

test("portfolio tools stay off the desk menu", () => {
  assert.equal(DESK_SECTION_DEFS.some((item) => item.section === "portfoy-yonetimi" || item.label === "Portföy Yönetimi"), false);
});

test("a synthetic sub none section parses without registry edits", () => {
  const defs: DeskSectionDef[] = [
    { section: "sentetik", label: "Sentetik", icon: "chart", adminOnly: false, aliases: ["syn"], sub: "none" },
  ];
  assert.deepEqual(parseDeskPartsWith(defs, ["sentetik"]), { section: "sentetik", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskPartsWith(defs, ["syn"]), { section: "sentetik", officeId: null, officeTab: null });
  assert.equal(parseDeskPartsWith(defs, ["sentetik", "ek"]), null);
  assert.equal(deskPathWith(defs, "sentetik"), "/portal/desk/sentetik");
});

test("id-or-tab keeps the section root and accepts an id or a named tab", () => {
  const defs: DeskSectionDef[] = [
    { section: "kayit", label: "Kayıt", icon: "inbox", adminOnly: false, aliases: [], sub: "id-or-tab", pathTabs: ["ek"] },
  ];
  assert.equal(deskPathWith(defs, "kayit"), "/portal/desk/kayit");
  assert.equal(deskPathWith(defs, "kayit", 4), "/portal/desk/kayit/4");
  assert.equal(deskPathWith(defs, "kayit", null, "ek"), "/portal/desk/kayit/ek");
  assert.equal(deskPathWith(defs, "kayit", "ek"), "/portal/desk/kayit");
  assert.deepEqual(parseDeskPartsWith(defs, ["kayit"]), { section: "kayit", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskPartsWith(defs, ["kayit", "4"]), { section: "kayit", officeId: "4", officeTab: null });
  assert.deepEqual(parseDeskPartsWith(defs, ["kayit", "ek"]), { section: "kayit", officeId: null, officeTab: null, namedTab: "ek" });
  assert.equal(parseDeskPartsWith(defs, ["kayit", "yok"]), null);
  assert.equal(parseDeskPartsWith(defs, ["kayit", "4", "ek"]), null);
  assert.equal(parseDeskPartsWith(defs, ["kayit", "ek", "4"]), null);
});

test("desk menu order is Raporlar, Finans, Aidat and Aidat has its own icon", () => {
  const ids = DESK_SECTION_DEFS.map((item) => item.section);
  const start = ids.indexOf("raporlar");
  assert.deepEqual(ids.slice(start, start + 3), ["raporlar", "finans", "aidat"]);
  assert.deepEqual(ids.slice(-4), ["aidat", "gelen-kutusu", "yorumlar", "website"]);
  const icon = (section: string) => DESK_SECTION_DEFS.find((item) => item.section === section)?.icon;
  assert.notEqual(icon("finans"), icon("aidat"));
  for (const section of ["raporlar", "finans", "aidat"]) {
    assert.equal(DESK_SECTION_DEFS.find((item) => item.section === section)?.adminOnly, true);
  }
});
