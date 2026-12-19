import assert from "node:assert/strict";
import test from "node:test";

import { badgeLabel, bellItems, bellReadPath, unreadCount } from "./p12-bell.ts";

test("opening the bell does not mark a notification read", () => {
  assert.equal(bellReadPath("open", "4"), null);
  assert.equal(bellReadPath("close", "4"), null);
  assert.equal(bellReadPath("refresh", "4"), null);
  assert.equal(bellReadPath("activate", "4"), "notifications/4/read");
  assert.equal(bellReadPath("activate", " 12 "), "notifications/12/read");
  assert.equal(bellReadPath("activate", "abc"), null);
  assert.equal(bellReadPath("activate", ""), null);
});

test("the badge uses unread_count and ignores how many rows are listed", () => {
  const payload = {
    unread_count: 3,
    notifications: [
      { id: 1, title: "Bir", read_at: null },
      { id: 2, title: "İki", read_at: "2026-12-04T08:00:00Z" },
    ],
  };
  assert.equal(unreadCount(payload), 3);
  assert.equal(badgeLabel(unreadCount(payload)), "3");
  assert.equal(badgeLabel(12), "9+");
  assert.equal(badgeLabel(0), null);
  assert.equal(unreadCount({ count: 2 }), 2);
  assert.deepEqual(bellItems(payload).map((item) => item.unread), [true, false]);
  assert.equal(bellItems(payload)[0]?.href, "");
});
