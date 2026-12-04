import assert from "node:assert/strict";
import test from "node:test";

import { contactPath, filterConversations, messageBody, nextChatPane } from "./p12-messages.ts";

test("mobile chat shows either the list or the thread", () => {
  assert.equal(nextChatPane(390, true, "thread"), "thread");
  assert.equal(nextChatPane(768, true, null), "thread");
  assert.equal(nextChatPane(390, true, "list"), "list");
  assert.equal(nextChatPane(320, false, "thread"), "list");
  assert.equal(nextChatPane(1024, true, "list"), "split");
});

test("contact search and an empty composer stay explicit", () => {
  assert.equal(contactPath("  "), "messaging/contacts");
  assert.equal(contactPath("Ayşe"), "messaging/contacts?q=Ay%C5%9Fe");
  assert.equal(messageBody("  "), null);
  assert.deepEqual(messageBody(" Merhaba "), { body: "Merhaba" });
  assert.deepEqual(filterConversations([{ title: "Ayşe", preview: "gün" }, { title: "Ofis", preview: "toplu" }], "ayşe").map((row) => row.title), ["Ayşe"]);
});
