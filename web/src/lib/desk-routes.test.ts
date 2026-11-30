import assert from "node:assert/strict";
import test from "node:test";

import {
  countPendingStatus,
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
  assert.equal(deskPath("ofisler"), "/portal/desk/ofisler");
  assert.equal(deskPath("ofisler", 12), "/portal/desk/ofisler/12");
  assert.equal(deskPath("ofisler", "12"), "/portal/desk/ofisler/12");
  assert.equal(deskPath("danismanlar"), "/portal/desk/danismanlar");
  assert.equal(deskPath("danismanlar", 4), "/portal/desk/danismanlar");
  assert.equal(deskPath("portfoyler"), "/portal/desk/portfoyler");
  assert.equal(deskPath("portfoyler", 4), "/portal/desk/portfoyler");
  assert.deepEqual(parseDeskParts([]), { section: "panel", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["panel"]), { section: "panel", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["basvurular"]), { section: "basvurular", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["ofisler"]), { section: "ofisler", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["ofisler", "9"]), { section: "ofisler", officeId: "9", officeTab: "genel" });
  assert.deepEqual(parseDeskParts(["danismanlar"]), { section: "danismanlar", officeId: null, officeTab: null });
  assert.deepEqual(parseDeskParts(["portfoyler"]), { section: "portfoyler", officeId: null, officeTab: null });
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
  assert.equal(parseDeskParts(["unknown"]), null);
});

test("old admin hash anchors redirect to desk routes", () => {
  assert.equal(deskPathFromHash("#panel"), "/portal/desk/panel");
  assert.equal(deskPathFromHash("basvurular"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#basvuru"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#ofisler"), "/portal/desk/ofisler");
  assert.equal(deskPathFromHash("#danisman"), "/portal/desk/basvurular");
  assert.equal(deskPathFromHash("#paket"), "/portal/desk/ofisler");
  assert.equal(deskPathFromHash("#missing"), "/portal/desk/panel");
  assert.equal(deskPathFromHash(""), "/portal/desk/panel");
});

test("old network paths map onto the merged desk", () => {
  assert.equal(deskPathFromNetworkParts([]), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkParts(["summary"]), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkParts(["offices"]), "/portal/desk/ofisler");
  assert.equal(deskPathFromNetworkParts(["consultants"]), "/portal/desk/danismanlar");
  assert.equal(deskPathFromNetworkPath("/portal/network/summary"), "/portal/desk/panel");
  assert.equal(deskPathFromNetworkPath("/portal/network/offices/"), "/portal/desk/ofisler");
  assert.equal(deskPathFromNetworkPath("/portal/network/consultants"), "/portal/desk/danismanlar");
  assert.equal(deskPathFromNetworkPath("/portal/network/consultants/"), "/portal/desk/danismanlar");
  assert.equal(deskPathFromNetworkPath("/portal/office"), null);
});

test("pending counters add HQ and application queues", () => {
  assert.equal(countPendingStatus([{ status: "new" }, { status: "pending" }, { status: "done" }]), 2);
  assert.equal(countPendingStatus(null), 0);
  assert.equal(pendingCounterTotal({ hq: 3, officeApplications: 1, consultantApplications: 2 }), 6);
});
