import assert from "node:assert/strict";
import { test } from "node:test";

import { capitalizeFirst } from "./capitalize-first.ts";
import { directoryFilterLabels } from "../../lib/directory-filter-labels.ts";

test("announcement bar starts with an upper-case Turkish letter", () => {
  assert.equal(capitalizeFirst("yaklaşan"), "Yaklaşan");
  assert.equal(capitalizeFirst("istanbul"), "İstanbul");
  assert.equal(capitalizeFirst("Yaklaşan"), "Yaklaşan");
});

test("office and consultant filter bars use the reference field labels", () => {
  const office = directoryFilterLabels("tr", "office");
  assert.deepEqual([office.name, office.country, office.city, office.district], ["Ofis Adı", "Ülke", "İl", "İlçe"]);
  const consultant = directoryFilterLabels("tr", "consultant");
  assert.deepEqual([consultant.firstName, consultant.lastName, consultant.office, consultant.city], ["Ad", "Soyad", "Ofis", "İl"]);
});
