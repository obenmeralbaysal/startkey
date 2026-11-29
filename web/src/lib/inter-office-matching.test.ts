import assert from "node:assert/strict";
import test from "node:test";

import { contactHidden, officeLabelOf, sortOwnOfficeFirst } from "./inter-office-matching.ts";

test("own office has no label; other offices are tagged Ofis: X", () => {
  assert.equal(officeLabelOf({ office_id: 1, office_name: "Kadıköy", is_own_office: true }, 1), null);
  assert.equal(officeLabelOf({ office_id: 2, office_name: "Beşiktaş" }, 1), "Ofis: Beşiktaş");
  assert.equal(officeLabelOf({ office_id: 2, office_label: "Ofis: Beşiktaş" }, 1), "Ofis: Beşiktaş");
});

test("other-office contacts stay hidden", () => {
  assert.equal(contactHidden({ office_id: 1, contact: { phone: "1" } }, 1), false);
  assert.equal(contactHidden({ office_id: 2, contact: { phone: "1" } }, 1), true);
  assert.equal(contactHidden({ office_id: 1, contact_hidden: true }, 1), true);
});

test("own office matches sort first, then by score", () => {
  const rows = sortOwnOfficeFirst([
    { id: 2, office_id: 2, match_score: 90 },
    { id: 1, office_id: 1, match_score: 40 },
    { id: 3, office_id: 1, match_score: 70 },
  ], 1);
  assert.deepEqual(rows.map((row) => row.id), [3, 1, 2]);
});
