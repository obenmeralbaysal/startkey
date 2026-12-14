import assert from "node:assert/strict";
import test from "node:test";

import { canonicalPageUrl, rewriteShareMarkup, shareUrls } from "./share-url.ts";

test("share links encode the absolute page URL", () => {
  const pageUrl = canonicalPageUrl("https://startkey.example", "/tr/sayfa/hakkimizda#paylas");
  assert.equal(pageUrl, "https://startkey.example/tr/sayfa/hakkimizda");
  const links = shareUrls(pageUrl);
  const encoded = encodeURIComponent(pageUrl);
  assert.equal(links.facebook, `https://www.facebook.com/sharer/sharer.php?u=${encoded}`);
  assert.equal(links.x, `https://twitter.com/share?url=${encoded}`);
  assert.equal(links.linkedin, `https://www.linkedin.com/shareArticle?mini=true&url=${encoded}`);
  assert.equal(links.whatsapp, `https://web.whatsapp.com/send?text=${encoded}`);
});

test("stored share buttons pick up the canonical URL and a safe rel", () => {
  const html = `<a target="_blank" href="https://www.facebook.com/share.php?u=/tr/sayfa/hakkimizda"><i class="ri-facebook-fill"></i></a>`;
  const rewritten = rewriteShareMarkup(html, "https://startkey.example/tr/sayfa/hakkimizda");
  assert.match(rewritten, /href="https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=https%3A%2F%2Fstartkey\.example%2Ftr%2Fsayfa%2Fhakkimizda"/);
  assert.match(rewritten, /rel="noopener noreferrer"/);
  assert.match(rewritten, /target="_blank"/);
});
