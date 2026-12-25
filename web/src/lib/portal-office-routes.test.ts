import assert from "node:assert/strict";
import test from "node:test";

import { officeSectionRedirect } from "./portal-office-routes.ts";

test("retired office paths redirect to the new screens", () => {
  assert.equal(officeSectionRedirect(["sahibinden"]), "/portal/office/portfolios/new");
  assert.equal(officeSectionRedirect(["sahibinden", "import"]), "/portal/office/portfolios/new");
  assert.equal(officeSectionRedirect(["portfolios", "new"]), null);
  assert.equal(officeSectionRedirect(["team"]), "/portal/office/settings/team");
  assert.equal(officeSectionRedirect(["team", "4"]), "/portal/office/settings/team");
  assert.equal(officeSectionRedirect(["team"], "en"), "/portal/office/settings/team?lang=en");
  assert.equal(officeSectionRedirect(["team"], "de"), "/portal/office/settings/team?lang=de");
  assert.equal(officeSectionRedirect(["team"], "tr"), "/portal/office/settings/team");
  assert.equal(officeSectionRedirect(["settings", "team"]), null);
  assert.equal(officeSectionRedirect(["sahibinden"], "en"), "/portal/office/portfolios/new?lang=en");
});

test("hidden branch and integration pages open the office settings", () => {
  const settings = "/portal/office/settings/office";
  for (const parts of [
    ["branches"],
    ["branches", "4"],
    ["settings", "integrations"],
    ["settings", "integrations", "sahibinden"],
    ["settings", "sellers"],
    ["settings", "whatsapp"],
    ["settings", "email"],
  ]) {
    assert.equal(officeSectionRedirect(parts), settings, parts.join("/"));
  }
  assert.equal(officeSectionRedirect(["branches"], "en"), settings + "?lang=en");
  for (const parts of [["settings"], ["settings", "office"], ["settings", "requests"], ["entegrasyon"]]) {
    assert.equal(officeSectionRedirect(parts), null, parts.join("/"));
  }
});
