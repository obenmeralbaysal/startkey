import assert from "node:assert/strict";
import test from "node:test";

import { SITE_IMAGE_MAX_BYTES, siteImageError } from "./site-image.ts";

test("site image rules match the 15 MB jpeg/png/webp server limits", () => {
  assert.equal(siteImageError({ name: "ofis.jpg", size: 80, type: "image/jpeg" }), null);
  assert.equal(siteImageError({ name: "ofis.jpeg", size: 80, type: "image/jpeg" }), null);
  assert.equal(siteImageError({ name: "ofis.png", size: 80, type: "image/png" }), null);
  assert.equal(siteImageError({ name: "ofis.webp", size: 80, type: "image/webp" }), null);
  assert.equal(siteImageError({ name: "ofis.jpg", size: 80, type: "" }), null);
  assert.equal(siteImageError({ name: "ofis.jpg", size: 80, type: "application/octet-stream" }), null);
  assert.equal(siteImageError({ name: "bos.jpg", size: 0, type: "image/jpeg" }), "Boş dosya kabul edilmez.");
  assert.equal(
    siteImageError({ name: "buyuk.jpg", size: SITE_IMAGE_MAX_BYTES + 1, type: "image/jpeg" }),
    "Her görsel en fazla 15 MB olabilir.",
  );
  assert.equal(siteImageError({ name: "not-an-image.txt", size: 20, type: "text/plain" }), "Yalnız jpeg, png veya webp kabul edilir.");
  assert.equal(siteImageError({ name: "ofis.png", size: 20, type: "image/jpeg" }), "Dosya içeriği uzantısıyla uyuşmuyor.");
});
