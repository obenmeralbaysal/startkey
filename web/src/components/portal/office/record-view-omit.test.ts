import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { recordViewEntries } from "./record-view-keys.ts";

const SKIP = new Set(["password", "token"]);

test("omitKeys hides the raw is_foreign_national row without labelFor", () => {
  const contact = { id: 5, first_name: "Ayşe", is_foreign_national: true, password: "x", notes: null };
  assert.deepEqual(recordViewEntries(contact, SKIP, ["is_foreign_national"]).map(([key]) => key), ["id", "first_name"]);
  assert.deepEqual(recordViewEntries(contact, SKIP).map(([key]) => key), ["id", "first_name", "is_foreign_national"]);
});

test("RecordView applies omitKeys on the plain path and passes it to nested records", () => {
  const ui = readFileSync(new URL("./ui.tsx", import.meta.url), "utf8");
  assert.ok(ui.includes("const entries = recordViewEntries(value, SKIP, omitKeys);"));
  assert.ok(ui.includes("<RecordView value={item} omitKeys={omitKeys} />"));
  // Kişi kartı artık kayıt dökümü değil, Reonix düzeninde form; ham is_foreign_national satırı hiç çizilmez.
  const contacts = readFileSync(new URL("./screens/contacts.tsx", import.meta.url), "utf8");
  const editor = readFileSync(new URL("./screens/contacts-rx/editor.tsx", import.meta.url), "utf8");
  assert.ok(!contacts.includes("RecordView") && !editor.includes("RecordView"));
});
