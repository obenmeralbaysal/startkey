import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { firstSheet, pickedText, seededPerson, voicePerson, withPicked } from "./voice-contact.ts";

for (const [kind, prefix] of [["portfolio", "owner"], ["demand", "customer"]] as const) {
  const spoken = { [`${prefix}_first_name`]: "Ayşe", [`${prefix}_last_name`]: "Demir", [`${prefix}_phone`]: "0555 000 00 01" };
  const candidates = [{ id: 4, label: "Ayşe Demir · 05550000001" }, { id: 9, label: "Fatma Demir · 05550000001" }];

  test(`${kind}: one match is selected without asking`, () => {
    const person = voicePerson(kind, { ...spoken, contact_id: 4, contact_label: "Ayşe Demir" });
    assert.equal(person.mode, "matched");
    assert.equal(person.match?.id, "4");
    assert.equal(firstSheet(person), null);
    assert.ok(pickedText(person.match!).includes("Ayşe Demir"));
  });

  test(`${kind}: several matches are asked`, () => {
    const person = voicePerson(kind, { ...spoken, contact_id: null, ambiguities: [{ field: "city", candidates: [{ id: 1, label: "X" }] }, { field: "contact", question: "Hangisi?", candidates }] });
    assert.equal(firstSheet(person), "choose");
    assert.equal(person.match, null);
    assert.equal(person.question, "Hangisi?");
    assert.deepEqual(person.candidates.map((row) => row.id), ["4", "9"]);
  });

  test(`${kind}: no match prefills a new contact`, () => {
    const person = voicePerson(kind, { ...spoken, contact_id: null, ambiguities: [] });
    assert.equal(firstSheet(person), "new");
    assert.deepEqual(person.seed, { firstName: "Ayşe", lastName: "Demir", phone: "0555 000 00 01" });
  });

  test(`${kind}: nobody named opens nothing`, () => {
    for (const value of [null, {}, { contact_id: 0, ambiguities: "x" }]) assert.equal(firstSheet(voicePerson(kind, value)), null);
  });
}

test("the owner and the customer are not mixed up", () => {
  assert.equal(voicePerson("demand", { owner_first_name: "Ayşe" }).mode, "none");
  assert.equal(voicePerson("portfolio", { customer_first_name: "Ayşe" }).mode, "none");
});

test("a chosen contact outside the loaded list is still selectable", () => {
  const list = [{ id: "1", label: "Ali", digits: "" }];
  const picked = { id: "4", label: "Ayşe Demir", digits: "" };
  assert.deepEqual(withPicked(list, picked).map((row) => row.id), ["4", "1"]);
  assert.equal(withPicked(list, list[0]), list);
  assert.equal(withPicked(list, null), list);
});

test("a listing page draft with an owner name opens the new contact form", () => {
  assert.equal(firstSheet(seededPerson({ firstName: "Ayşe", lastName: "", phone: "" })), "new");
  assert.equal(firstSheet(seededPerson({ firstName: "", lastName: "", phone: "" })), null);
});

test("spoken personal data is neither stored in the browser nor logged", () => {
  for (const file of [
    "./voice-contact.ts",
    "../components/portal/office/voice-draft.tsx",
    "../components/portal/office/screens/customers/ContactPick.tsx",
    "../components/portal/office/screens/customers/ContactCreateForm.tsx",
  ]) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /localStorage|sessionStorage|console\.|document\.cookie/);
  }
});
