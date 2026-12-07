import assert from "node:assert/strict";
import test from "node:test";

import { portfolioRedirects } from "./portfolio-redirects.ts";

test("mistyped portfolio paths redirect permanently and keep the locale", () => {
  assert.deepEqual(
    portfolioRedirects.map((rule) => [rule.source, rule.destination, rule.statusCode]),
    [
      ["/:lang(tr|en|de)/portfoyler", "/:lang/portfoy", 301],
      ["/:lang(tr|en|de)/portfoyler/:path*", "/:lang/portfoy/:path*", 301],
      ["/portfoyler", "/tr/portfoy", 301],
      ["/portfoyler/:path*", "/tr/portfoy/:path*", 301],
    ],
  );
  assert.equal(
    portfolioRedirects.some((rule) => rule.source.includes("portal")),
    false,
  );
});
