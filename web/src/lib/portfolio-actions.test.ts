import assert from "node:assert/strict";
import test from "node:test";

import {
  canRequestPublication, isoToTurkishDate, maskTurkishDate, MEDIA_MAX_BYTES, mediaFileError,
  missingRuleLabels, moveMedia, portfolioAction, portfolioActionPath, reviewIssues,
  ruleRows, turkishDateToIso,
} from "./portfolio-actions.ts";

test("portfolio action routes distinguish separate screens from detail", () => {
  for (const action of ["activate", "close", "closing-review", "edit", "media"] as const) {
    assert.equal(portfolioAction(["portfolios", "12", action]), action);
    assert.equal(portfolioActionPath("12", action), "/portal/office/portfolios/12/" + action);
  }
  assert.equal(portfolioAction(["portfolios", "12"]), null);
  assert.equal(portfolioAction(["portfolios", "new", "edit"]), null);
  assert.equal(portfolioAction(["portfolios", "12", "unknown"]), null);
  assert.equal(portfolioAction(["portfolios", "12", "edit", "extra"]), null);
  assert.equal(portfolioActionPath("12"), "/portal/office/portfolios/12");
});

test("publication approval is offered only for editable eligible portfolios", () => {
  for (const status of ["prospect", "incomplete_data", "revisions_requested"]) {
    assert.equal(canRequestPublication({ status }, true), true);
    assert.equal(canRequestPublication({ status }, false), false);
  }
  for (const status of ["active", "closed", "pending_activation_approval", "pending_closing_approval"]) {
    assert.equal(canRequestPublication({ status, is_draft: true }, true), false);
  }
  assert.equal(canRequestPublication({ status: "revisions_requested", compliance_stage: "close_sale", pending_closing_payload: { closing_price: 1 } }, true), false);
  assert.equal(canRequestPublication({ status: "draft", is_draft: true }, true), true);
});

test("Turkish dates round-trip to ISO and reject impossible dates", () => {
  assert.equal(turkishDateToIso("31.12.2026"), "2026-12-31");
  assert.equal(isoToTurkishDate("2026-12-31T10:00:00Z"), "31.12.2026");
  assert.equal(turkishDateToIso("29.02.2028"), "2028-02-29");
  for (const value of ["29.02.2026", "31.04.2026", "00.01.2026", "12.13.2026", "12/31/2026", "31.12", ""]) {
    assert.equal(turkishDateToIso(value), "", value);
  }
  assert.equal(maskTurkishDate("31122026"), "31.12.2026");
  assert.equal(maskTurkishDate("3112"), "31.12");
  assert.equal(isoToTurkishDate(null), "");
});

const requirements = {
  rules: [
    { rule: { id: 1, label: "Tapu", input_type: "file", is_required: true }, item: null },
    { rule: { id: 2, label: "Sözleşme tarihi", input_type: "date", is_required: true }, item: null },
    { rule: { id: 3, label: "Ek belge", input_type: "file", is_required: false }, item: null },
  ],
};

test("missing required fields are named and saved documents count", () => {
  assert.deepEqual(missingRuleLabels(requirements, {}, {}), ["Tapu", "Sözleşme tarihi"]);
  const file = new File(["test"], "tapu.pdf", { type: "application/pdf" });
  assert.deepEqual(missingRuleLabels(requirements, { 2: "2026-12-31" }, { 1: file }), []);
  assert.deepEqual(missingRuleLabels({ data: requirements }, { [-2]: "2026-12-31" }, { 1: file }, "activate"), []);
  const saved = { rules: [
    { ...requirements.rules[0], item: { file_path: "a.pdf", status: "approved" } },
    { ...requirements.rules[1], item: { submitted_value: "2026-12-30", status: "rejected" } },
  ] };
  assert.deepEqual(missingRuleLabels(saved, {}, {}), ["Sözleşme tarihi"]);
});

test("media validation and reordering preserve the original list", () => {
  assert.equal(mediaFileError({ name: "foto.JPG", size: 100 }), null);
  assert.equal(mediaFileError({ name: "belge.pdf", size: MEDIA_MAX_BYTES }), null);
  assert.match(mediaFileError({ name: "foto.png", size: MEDIA_MAX_BYTES + 1 }) ?? "", /20 MB/);
  assert.match(mediaFileError({ name: "a.exe", size: 10 }) ?? "", /yalnız/);
  assert.match(mediaFileError({ name: "a.webp", size: 0 }) ?? "", /boş/);
  const original = ["a", "b", "c"];
  assert.deepEqual(moveMedia(original, 0, 2), ["b", "c", "a"]);
  assert.deepEqual(original, ["a", "b", "c"]);
  assert.deepEqual(moveMedia(original, 0, -1), original);
});

test("closing review requires decisions and a reason for rejection", () => {
  const rows = ruleRows({ rules: [
    { ...requirements.rules[0], item: { status: "pending" } },
    { ...requirements.rules[1], item: { status: "approved" } },
  ] });
  assert.deepEqual(reviewIssues(rows, {}), ["Tapu incelemesi"]);
  assert.deepEqual(reviewIssues(rows, { 1: { status: "rejected", rejection_reason: "x" } }), ["Tapu düzeltme nedeni"]);
  assert.deepEqual(reviewIssues(rows, { 1: { status: "rejected", rejection_reason: "Belge okunmuyor" } }), []);
  assert.deepEqual(reviewIssues(rows, { 1: { status: "approved" } }), []);
});
