import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { mergeMeta } from "./site-cms.ts";
import { withSiteDocumentTitle } from "./site-document-title.ts";

function homepageTitle(file: string): string {
  const json = JSON.parse(readFileSync(new URL(`../content/${file}`, import.meta.url), "utf8")) as { meta: { title: string } };
  return json.meta.title;
}

function homepageMeta(file: string) {
  const json = JSON.parse(readFileSync(new URL(`../content/${file}`, import.meta.url), "utf8")) as {
    meta: Parameters<typeof mergeMeta>[0];
  };
  return json.meta;
}

test("english and german homepages include the site name", () => {
  assert.equal(homepageTitle("homepage.en.json"), "Startkey Türkiye | Home");
  assert.equal(homepageTitle("homepage.de.json"), "Startkey Türkiye | Startseite");
});

test("the turkish homepage title stays the same", () => {
  assert.equal(homepageTitle("homepage.tr.json"), "Startkey Türkiye | Anasayfa");
});

test("subpage titles gain the site name once", () => {
  assert.equal(withSiteDocumentTitle("| Contact", "en"), "Startkey Türkiye | Contact");
  assert.equal(withSiteDocumentTitle("| Kommunikation", "de"), "Startkey Türkiye | Kommunikation");
  assert.equal(withSiteDocumentTitle("| Our Offices", "en"), "Startkey Türkiye | Our Offices");
  assert.equal(withSiteDocumentTitle("| Unsere buros", "de"), "Startkey Türkiye | Unsere buros");
  assert.equal(withSiteDocumentTitle("| Our Properties", "en"), "Startkey Türkiye | Our Properties");
  assert.equal(withSiteDocumentTitle("Careers", "en"), "Startkey Türkiye | Careers");
  assert.equal(withSiteDocumentTitle("Karriere", "de"), "Startkey Türkiye | Karriere");
  assert.equal(withSiteDocumentTitle("Startkey Türkiye | Akın", "en"), "Startkey Türkiye | Akın");
  assert.equal(withSiteDocumentTitle("Startkey Türkiye | Anasayfa", "tr"), "Startkey Türkiye | Anasayfa");
  assert.equal(withSiteDocumentTitle("Startkey Türkiye | Ofislerimiz", "tr"), "Startkey Türkiye | Ofislerimiz");
  assert.equal(withSiteDocumentTitle("Kariyer", "tr"), "Kariyer");
  assert.equal(withSiteDocumentTitle("Danışmanlarımız", "tr"), "Danışmanlarımız");
});

test("a filled cms seo title is kept by mergeMeta", () => {
  const meta = homepageMeta("homepage.en.json");
  assert.equal(mergeMeta(meta, { title: "| Kept by CMS" }).title, "| Kept by CMS");
  assert.equal(mergeMeta(meta, { title: "" }).title, "Startkey Türkiye | Home");
});
