import assert from "node:assert/strict";
import { test } from "node:test";

import { draftAttributeBody, draftAttributeDefinitions, draftRequiredAttributeIds, missingDraftAttributes, missingDraftMessage } from "./draft-attributes.ts";
import { turkishErrorSuffix } from "../components/portal/office/api-error.ts";
import { readFileSync } from "node:fs";

test("#3166 draft attributes come from draft-stage requirements", () => {
  const ids = draftRequiredAttributeIds({ data: { attributes: [
    { attribute_definition_id: 18, stages: ["draft"] },
    { attribute_definition_id: 99, stages: ["active"] },
  ] } });
  assert.deepEqual([...ids], [18]);
  const defs = draftAttributeDefinitions([
    { id: 18, label: "Metrekare (Brüt)" },
    { id: 99, label: "Aktif alan" },
    { id: 20, label: "Oda Sayısı", is_room_count: true },
  ], ids, "sale", 1);
  assert.deepEqual(defs.map((d) => d.id), [18, 20]);
  assert.equal(missingDraftAttributes(defs, { 18: "120" }).length, 1);
  assert.equal(missingDraftMessage(missingDraftAttributes(defs, {})), "Metrekare (Brüt), Oda Sayısı zorunludur.");
  assert.deepEqual(draftAttributeBody(defs, { 18: "120", 20: "" }), { "18": "120" });
});

test("#3166 English error suffix is shown in Turkish", () => {
  assert.equal(turkishErrorSuffix("Metrekare (Brüt) zorunludur. (and 3 more errors)"), "Metrekare (Brüt) zorunludur. (ve 3 hata daha)");
});

test("#3177 validation notices are treated as errors", () => {
  const shell = readFileSync(new URL("../components/portal/shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /zorunlu/);
  assert.match(shell, /role=\{item\.tone === "error" \? "alert" : "status"\}/);
});
