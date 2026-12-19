import assert from "node:assert/strict";
import test from "node:test";

import { ekipHref, ekipNeedsDefaultTab, ekipTabFromPath, legacyConsultantsTarget } from "./routes.ts";

test("ekipTabFromPath reads the section segment", () => {
  assert.equal(ekipTabFromPath("/portal/desk/ekip"), "kullanicilar");
  assert.equal(ekipTabFromPath("/portal/desk/ekip/"), "kullanicilar");
  assert.equal(ekipTabFromPath("/portal/desk/ekip/roller"), "roller");
  assert.equal(ekipTabFromPath("/portal/desk/ekip/UNVANLAR"), "unvanlar");
  assert.equal(ekipTabFromPath("/portal/desk/ekip/portfoy-aktarimi?office_id=4"), "portfoy-aktarimi");
  assert.equal(ekipTabFromPath("/portal/desk/ofisler"), "kullanicilar");
  assert.equal(ekipNeedsDefaultTab("/portal/desk/ekip"), true);
  assert.equal(ekipNeedsDefaultTab("/portal/desk/ekip/"), true);
  assert.equal(ekipNeedsDefaultTab("/portal/desk/ekip/kullanicilar"), false);
});

test("ekipHref keeps office_id and user filters only on kullanicilar", () => {
  assert.equal(ekipHref("kullanicilar", {}), "/portal/desk/ekip/kullanicilar");
  const users = new URL(ekipHref("kullanicilar", { office_id: "4", q: "ada", role: "agent", status: "passive", page: "2", from_user_id: "9", lang: "en" }), "http://local");
  assert.equal(users.pathname, "/portal/desk/ekip/kullanicilar");
  assert.equal(users.searchParams.get("office_id"), "4");
  assert.equal(users.searchParams.get("q"), "ada");
  assert.equal(users.searchParams.get("role"), "agent");
  assert.equal(users.searchParams.get("status"), "passive");
  assert.equal(users.searchParams.get("page"), "2");
  assert.equal(users.searchParams.get("from_user_id"), null);
  assert.equal(users.searchParams.get("lang"), "en");
  assert.equal(ekipHref("roller", { office_id: "4", q: "ada", role: "agent", status: "passive" }), "/portal/desk/ekip/roller?office_id=4");
  assert.equal(ekipHref("unvanlar", { q: "ada" }), "/portal/desk/ekip/unvanlar");
  assert.equal(
    ekipHref("portfoy-aktarimi", { office_id: "4", from_user_id: "9", q: "ada", lang: "de" }),
    "/portal/desk/ekip/portfoy-aktarimi?office_id=4&from_user_id=9&lang=de",
  );
});

test("legacyConsultantsTarget keeps every query param", () => {
  assert.equal(legacyConsultantsTarget({}), "/portal/desk/ekip/kullanicilar");
  assert.equal(
    legacyConsultantsTarget({ q: "ada", office_id: "3", lang: "de", extra: "1" }),
    "/portal/desk/ekip/kullanicilar?q=ada&office_id=3&lang=de&extra=1",
  );
  assert.equal(legacyConsultantsTarget({ q: ["a", "b"] }), "/portal/desk/ekip/kullanicilar?q=a&q=b");
});
