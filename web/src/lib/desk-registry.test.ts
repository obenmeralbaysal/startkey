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

test("office tabs keep the current order", () => {
  assert.deepEqual([...OFFICE_TABS], ["genel", "danismanlar", "gorseller", "paket", "aidat"]);
  assert.deepEqual(OFFICE_TAB_DEFS.map((item) => item.label), ["Genel bilgi", "Danışmanlar", "Görseller", "Paket-limit", "Aidat"]);
});

test("portfoy yonetimi is the admin desk section", () => {
  const last = DESK_SECTION_DEFS[DESK_SECTION_DEFS.length - 1];
  assert.equal(last?.section, "portfoy-yonetimi");
  assert.equal(last?.label, "Portföy Yönetimi");
  assert.equal(last?.icon, "tag");
  assert.equal(last?.adminOnly, true);
  assert.deepEqual([...(last?.aliases ?? [])], []);
  assert.equal(last?.sub, "none");
  assert.equal(deskPath("portfoy-yonetimi"), "/portal/desk/portfoy-yonetimi");
  assert.equal(parseDeskParts(["portfoy-yonetimi", "ek"]), null);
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
