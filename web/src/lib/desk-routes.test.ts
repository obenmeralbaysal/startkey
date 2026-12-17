import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  HASH_TO_SECTION,
  countPendingStatus,
  deskNamedTabPath,
  deskPath,
  deskPathFromHash,
  deskPathFromNetworkParts,
  deskPathFromNetworkPath,
  parseDeskParts,
  pendingCounterTotal,
} from "./desk-routes.ts";

test("desk paths cover panel, applications, office list and detail", () => {
  assert.equal(deskPath("panel"), "/portal/desk/panel");
  assert.equal(deskPath("basvurular"), "/portal/desk/basvurular");
  assert.equal(deskPath("basvurular", 15), "/portal/desk/basvurular/15");
  assert.equal(deskPath("basvurular", "danisman-basvurulari"), "/portal/desk/basvurular");
  assert.equal(deskNamedTabPath("basvurular", "danisman-basvurulari"), "/portal/desk/basvurular/danisman-basvurulari");
  assert.equal(deskPath("ofisler"), "/portal/desk/ofisler");
  assert.equal(deskPath("ofisler", 12), "/portal/desk/ofisler/12");
  assert.equal(deskPath("ofisler", "12"), "/portal/desk/ofisler/12");
  assert.equal(deskPath("ekip"), "/portal/desk/ekip/kullanicilar");
  assert.equal(deskPath("portfoyler"), "/portal/desk/portfoyler");
  assert.equal(deskPath("portfoyler", 4), "/portal/desk/portfoyler");
  assert.equal(deskPath("aidat"), "/portal/desk/aidat");
  assert.equal(deskPath("aidat", 12), "/portal/desk/aidat/12");
  assert.deepEqual(parseDeskParts([]), { section: "panel", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["panel"]), { section: "panel", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["basvurular"]), { section: "basvurular", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["basvurular", "15"]), { section: "basvurular", officeId: "15", officeTab: null });
  assert.deepEqual(parseDeskParts(["basvurular", "danisman-basvurulari"]), {
    section: "basvurular",
    officeId: null,
    officeTab: null,
    namedTab: "danisman-basvurulari",
  });
  assert.equal(parseDeskParts(["basvurular", "15", "ek"]), null);
  assert.equal(parseDeskParts(["basvurular", "danisman-basvurulari", "ek"]), null);
  assert.equal(parseDeskParts(["basvurular", "yok"]), null);
  assert.equal(parseDeskParts(["adaylar"]), null);
  assert.equal(parseDeskParts(["adaylar", "15"]), null);
  assert.deepEqual(parseDeskParts(["ofisler"]), { section: "ofisler", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["ofisler", "9"]), { section: "ofisler", officeId: "9", officeTab: "genel" });
  assert.deepEqual(parseDeskParts(["ekip"]), { section: "ekip", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["ekip", "roller"]), { section: "ekip", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["ekip", "kullanicilar"]), { section: "ekip", officeId: null, officeTab: null });
  assert.equal(parseDeskParts(["ekip", "x"]), null);
  assert.equal(parseDeskParts(["ekip", "roller", "ek"]), null);
  assert.equal(parseDeskParts(["danismanlar"]), null);
  assert.deepEqual(parseDeskParts(["portfoyler"]), { section: "portfoyler", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["aidat"]), { section: "aidat", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["aidat", "12"]), { section: "aidat", officeId: "12", officeTab: null });
  assert.equal(parseDeskParts(["aidat", "x"]), null);
  assert.equal(parseDeskParts(["aidat", "12", "extra"]), null);
  assert.equal(parseDeskParts(["danismanlar", "4"]), null);
  assert.equal(parseDeskParts(["portfoyler", "4"]), null);
  assert.equal(parseDeskParts(["ofisler", "x"]), null);
  assert.deepEqual(parseDeskParts(["ofisler", "9", "gorseller"]), { section: "ofisler", officeId: "9", officeTab: "gorseller" });
  assert.deepEqual(parseDeskParts(["ofisler", "9", "genel"]), { section: "ofisler", officeId: "9", officeTab: "genel" });
  assert.deepEqual(parseDeskParts(["ofisler", "9", "aidat"]), { section: "ofisler", officeId: "9", officeTab: "aidat" });
  assert.equal(parseDeskParts(["ofisler", "9", "unknown"]), null);
  assert.equal(parseDeskParts(["ofisler", "9", "gorseller", "extra"]), null);
  assert.equal(deskPath("ofisler", 12, "genel"), "/portal/desk/ofisler/12");
  assert.equal(deskPath("ofisler", 12, "gorseller"), "/portal/desk/ofisler/12/gorseller");
  assert.equal(deskPath("ofisler", 12, "aidat"), "/portal/desk/ofisler/12/aidat");
  assert.equal(parseDeskParts(["unknown"]), null);
});

test("old admin hash anchors redirect to desk routes", () => {
  assert.equal(deskPathFromHash("#panel"), "/portal/desk/panel");
  assert.equal(deskPathFromHash("basvurular"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#basvuru"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#ofisler"), "/portal/desk/ofisler");
  assert.equal(deskPathFromHash("#danisman"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#danismanlar"), "/portal/desk/ekip/kullanicilar");
  assert.equal(HASH_TO_SECTION.danismanlar, "ekip");
  assert.equal(HASH_TO_SECTION.consultants, "ekip");
  assert.equal(deskPathFromHash("#paket"), "/portal/desk/ofisler");
  assert.equal(deskPathFromHash("#missing"), "/portal/desk/panel");
  assert.equal(deskPathFromHash(""), "/portal/desk/panel");
});

test("old network paths map onto the merged desk", () => {
  assert.equal(deskPathFromNetworkParts([]), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkParts(["summary"]), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkParts(["offices"]), "/portal/desk/ofisler");
  assert.equal(deskPathFromNetworkParts(["consultants"]), "/portal/desk/ekip/kullanicilar");
  assert.equal(deskPathFromNetworkPath("/portal/network/summary"), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkPath("/portal/network/offices/"), "/portal/desk/ofisler");
  assert.equal(deskPathFromNetworkPath("/portal/network/consultants"), "/portal/desk/ekip/kullanicilar");
  assert.equal(deskPathFromNetworkPath("/portal/network/consultants/"), "/portal/desk/ekip/kullanicilar");
  assert.equal(deskPathFromNetworkPath("/portal/office"), null);
});

test("old adaylar desk urls redirect permanently onto basvurular", () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../next.config.ts"), "utf8");
  const redirects = source.slice(source.indexOf("async redirects()"));
  assert.match(redirects, /source:\s*"\/portal\/desk\/adaylar"/);
  assert.match(redirects, /destination:\s*"\/portal\/desk\/basvurular"/);
  assert.match(redirects, /source:\s*"\/portal\/desk\/adaylar\/:id"/);
  assert.match(redirects, /destination:\s*"\/portal\/desk\/basvurular\/:id"/);
  assert.equal((redirects.match(/permanent:\s*true/g) ?? []).length >= 2, true);
  assert.equal(/status\s*:/.test(source), false);
  assert.equal(source.includes("308"), false);
});

test("pending counters add HQ and application queues", () => {
  assert.equal(countPendingStatus([{ status: "new" }, { status: "pending" }, { status: "done" }]), 2);
  assert.equal(countPendingStatus(null), 0);
  assert.equal(pendingCounterTotal({ hq: 3, officeApplications: 1, consultantApplications: 2 }), 6);
});
