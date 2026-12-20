import assert from "node:assert/strict";
import test from "node:test";

import { tabSwitchQuery } from "./report-tabs.ts";

test("sekme geçişinde diğer sekmenin sort/period parametreleri URL'de kalmaz", () => {
  assert.equal(tabSwitchQuery("closings"), "");
  assert.equal(tabSwitchQuery("performance"), "view=performance");
});
