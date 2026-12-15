import assert from "node:assert/strict";
import test from "node:test";

import { shouldShowSitePopup } from "./site-popup.ts";

const formKinds = ["contact", "franchise", "consultant-application", "career", "appraisal", "training-detail"];
const openKinds = ["cms-page", "article-list", "article-detail", "office-list", "office-detail", "consultant-list", "listing-list", "training-list", "people-list"];

test("the site popup stays closed on form page kinds", () => {
  for (const kind of formKinds) {
    assert.equal(shouldShowSitePopup({ kind, pathname: "/tr" }), false, kind);
  }
});

test("the site popup stays open on other page kinds", () => {
  for (const kind of openKinds) {
    assert.equal(shouldShowSitePopup({ kind, pathname: "/tr/bloglar" }), true, kind);
  }
  assert.equal(shouldShowSitePopup({ kind: null, pathname: "/tr" }), true);
  assert.equal(shouldShowSitePopup({ pathname: "/en" }), true);
  assert.equal(shouldShowSitePopup({ pathname: "/de" }), true);
  assert.equal(shouldShowSitePopup({ pathname: "/" }), true);
});

test("form paths stay closed with or without a language prefix", () => {
  const closed = [
    "/tr/iletisim",
    "/en/contact",
    "/de/kontakt",
    "/iletisim",
    "/en/franchise-form",
    "/franchise-basvuru",
    "/de/consultant-form",
    "/kariyer",
    "/en/careers",
    "/de/karriere",
    "/tr/ekspertiz-talebi",
    "/appraisal-request",
    "/tr/egitim-detay/387",
    "/en/education-detail/12",
    "/de/egitim-detay",
    "/en/contact/",
  ];
  for (const pathname of closed) {
    assert.equal(shouldShowSitePopup({ pathname }), false, pathname);
  }
});

test("list and home paths stay open", () => {
  const open = ["/tr/egitimlerimiz", "/en/our-educations", "/de/blogs", "/tr/ofisler", "/en/property", "/en/agents"];
  for (const pathname of open) {
    assert.equal(shouldShowSitePopup({ kind: "training-list", pathname }), true, pathname);
  }
});
