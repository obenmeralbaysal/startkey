import assert from "node:assert/strict";
import test from "node:test";

import { CV_MAX_BYTES, PUBLIC_REQUEST_COPY, cvTooLarge } from "./public-request-copy.ts";

function leafKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => leafKeys(item, prefix ? `${prefix}.${key}` : key));
}

test("career and appraisal copy has the same keys in tr, en and de", () => {
  const tr = leafKeys(PUBLIC_REQUEST_COPY.tr).sort();
  assert.deepEqual(leafKeys(PUBLIC_REQUEST_COPY.en).sort(), tr);
  assert.deepEqual(leafKeys(PUBLIC_REQUEST_COPY.de).sort(), tr);
  assert.equal(PUBLIC_REQUEST_COPY.tr.roles.danisman, "Gayrimenkul Danışmanı");
  assert.equal(PUBLIC_REQUEST_COPY.tr.genders.belirtmek_istemiyorum, "Belirtmek İstemiyorum");
  assert.equal(PUBLIC_REQUEST_COPY.tr.select, "Seçiniz");
  assert.equal(PUBLIC_REQUEST_COPY.tr.cvHint, "PDF, DOC, DOCX; en fazla 5 MB");
  assert.equal(PUBLIC_REQUEST_COPY.en.cvHint.includes("5 MB"), true);
  assert.equal(PUBLIC_REQUEST_COPY.de.cvHint.includes("5 MB"), true);
});

test("cv size rejects files over 5 MB and keeps 5 MB", () => {
  assert.equal(cvTooLarge(CV_MAX_BYTES), false);
  assert.equal(cvTooLarge(CV_MAX_BYTES + 1), true);
  assert.equal(cvTooLarge(0), false);
});
