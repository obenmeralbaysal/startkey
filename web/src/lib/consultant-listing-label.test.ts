import assert from "node:assert/strict";
import test from "node:test";

import { applyConsultantListingLabel } from "./consultant-listing-label.ts";

test("the Turkish consultants listing title is Profesyonellerimiz", () => {
  const data = applyConsultantListingLabel("tr", {
    kind: "consultant-list",
    heading: "Danışmanlarımız",
    foundLabel: "1172 Danışman Bulundu",
    breadcrumb: {
      heading: "Danışmanlarımız",
      trail: [
        { href: "/", label: "Anasayfa" },
        { href: null, label: "Danışmanlar" },
      ],
    },
    meta: { title: "Startkey Türkiye | Danışmanlarımız", ogTitle: "Danışmanlar" },
  });
  assert.equal(data.heading, "Profesyonellerimiz");
  assert.equal(data.breadcrumb.heading, "Profesyonellerimiz");
  assert.equal(data.breadcrumb.trail[1].label, "Profesyonellerimiz");
  assert.equal(data.meta?.title, "Startkey Türkiye | Profesyonellerimiz");
  assert.equal(data.meta?.ogTitle, "Profesyonellerimiz");
  assert.equal(data.foundLabel, "1172 Danışman Bulundu");
});

test("english consultant pages and other kinds keep their titles", () => {
  const english = applyConsultantListingLabel("en", {
    kind: "consultant-list",
    heading: "Our Consultants",
    breadcrumb: { heading: "Our Consultants", trail: [] },
  });
  assert.equal(english.heading, "Our Consultants");
  const office = applyConsultantListingLabel("tr", {
    kind: "office-list",
    heading: "Danışmanlar",
    breadcrumb: { heading: "Danışmanlar", trail: [] },
  });
  assert.equal(office.heading, "Danışmanlar");
});
