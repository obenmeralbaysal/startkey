import assert from "node:assert/strict";
import test from "node:test";

import {
  articleType,
  canReadContent,
  canWriteContent,
  CONTENT_PATH,
  contentHref,
  isContentPath,
  networkAndContentHrefs,
  tabFromParts,
} from "./desk-content.ts";

test("content routes stay under the desk path and default to pages", () => {
  assert.equal(contentHref(), "/portal/desk/icerik?lang=tr");
  assert.equal(contentHref("news", "en"), "/portal/desk/icerik/news?lang=en");
  assert.equal(tabFromParts([]), "pages");
  assert.equal(tabFromParts(["blog"]), "blog");
  assert.equal(tabFromParts(["unknown"]), "pages");
  assert.equal(articleType("pages"), null);
  assert.equal(articleType("announcement"), "announcement");
  assert.equal(isContentPath("/portal/desk/icerik/news"), true);
  assert.equal(isContentPath("/portal/network/summary"), false);
  assert.equal(CONTENT_PATH, "/portal/desk/icerik");
});

test("is_admin and franchise_admin write; staff reads; office roles are denied", () => {
  assert.equal(canWriteContent({ is_admin: true }), true);
  assert.equal(canReadContent({ is_admin: true }), true);
  assert.equal(canWriteContent({ role: "franchise_admin" }), true);
  assert.equal(canReadContent({ role: "franchise_staff" }), true);
  assert.equal(canWriteContent({ role: "franchise_staff" }), false);
  assert.equal(canReadContent({ role: "owner" }), false);
  assert.equal(canWriteContent({ role: "owner" }), false);
  assert.equal(canReadContent(null), false);
});

test("İçerik is an extra href and does not replace the three network sections", () => {
  const hrefs = networkAndContentHrefs("tr");
  assert.equal(hrefs.length, 4);
  assert.ok(hrefs.some((href) => href.includes("/portal/network/summary")));
  assert.ok(hrefs.some((href) => href.includes("/portal/desk/icerik")));
});
