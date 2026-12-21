import assert from "node:assert/strict";
import test from "node:test";

import { reportTabFromView, tabSwitchQuery } from "./report-tabs.ts";

test("sekme geçişinde diğer sekmenin sort/period parametreleri URL'de kalmaz", () => {
  assert.equal(tabSwitchQuery("closings"), "");
  assert.equal(tabSwitchQuery("performance"), "view=performance");
  assert.equal(tabSwitchQuery("advisors"), "view=advisors");
  assert.equal(tabSwitchQuery("expenses"), "view=expenses");
});

test("dört sekme view parametresinden tanınır", () => {
  assert.equal(reportTabFromView(null), "closings");
  assert.equal(reportTabFromView("performance"), "performance");
  assert.equal(reportTabFromView("advisors"), "advisors");
  assert.equal(reportTabFromView("expenses"), "expenses");
  assert.equal(reportTabFromView("bilinmeyen"), "closings");
});
