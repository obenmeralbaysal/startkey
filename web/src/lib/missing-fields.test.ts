import assert from "node:assert/strict";
import test from "node:test";

import { missingFieldsMessage } from "./missing-fields.ts";

test("eksik alan uyarisi alan adlarini yazar", () => {
  assert.equal(missingFieldsMessage(["Fiyat", "İlçe"]), "Eksik alanlar: Fiyat, İlçe.");
  assert.equal(missingFieldsMessage(["Mahalle", "Mahalle", " "]), "Eksik alanlar: Mahalle.");
  assert.equal(missingFieldsMessage([]), "Eksik alanları tamamlayın.");
  assert.equal(missingFieldsMessage(["Tapu"], "Eksik zorunlu evraklar"), "Eksik zorunlu evraklar: Tapu.");
});
