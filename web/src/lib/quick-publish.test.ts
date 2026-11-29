import assert from "node:assert/strict";
import test from "node:test";

import type { OfficeMembership } from "../components/portal/office/access.ts";
import {
  activationDocsExempt,
  activationRules,
  canSubmit,
  complianceSubmitBody,
  isPackageLimit,
  isUltraQuickDraft,
  missingRequired,
  submitNotice,
  ultraQuickBody,
  type QuickRule,
} from "./quick-publish.ts";

function rule(id: number, inputType: QuickRule["inputType"], required: boolean, active = true): QuickRule {
  return { id, label: `Kural ${id}`, inputType, required, active };
}

const office = (extra: Partial<OfficeMembership>): OfficeMembership => ({ id: 7, ...extra });

test("required file and date block submit; an empty optional does not", () => {
  const rules = [
    rule(1, "file", true),
    rule(2, "date", true),
    rule(3, "text", false),
  ];
  assert.deepEqual(missingRequired(rules, { 2: "2026-11-29" }, { 1: false }, false).map((item) => item.id), [1]);
  assert.equal(canSubmit(rules, { 2: "2026-11-29" }, {}, false), false);
  assert.equal(canSubmit(rules, { 2: "2026-11-29", 3: "" }, { 1: true }, false), true);
  assert.equal(canSubmit([rule(8, "checkbox", true), rule(3, "text", false)], { 8: "" }, {}, false), false);
  assert.equal(canSubmit([rule(8, "checkbox", true)], { 8: "1" }, {}, false), true);
});

test("inactive rules are ignored", () => {
  const rules = [rule(1, "file", true, false), rule(2, "date", true, false), rule(4, "number", false)];
  assert.equal(canSubmit(rules, {}, {}, false), true);
  assert.deepEqual(missingRequired(rules, {}, {}, false), []);
  assert.deepEqual(activationRules({
    data: [
      { id: 1, label: "Yetki Sözleşmesi", input_type: "file", is_required: true, is_active: false },
      { id: 2, label: "EİDS tarihi", input_type: "date", is_required: true },
      { rule: { id: 3, label: "Kapanış", input_type: "text", is_required: true, stage: "close_sale" } },
    ],
  }).map((item) => item.id), [2]);
});

test("docs exempt allows empty required rules", () => {
  const rules = [rule(1, "file", true), rule(2, "date", true)];
  assert.equal(activationDocsExempt(office({ role_slug: "owner", approvers_exempt_from_activation_docs: true })), true);
  assert.equal(activationDocsExempt(office({ can_verify_activations: true, approvers_exempt_from_activation_docs: true })), true);
  assert.equal(activationDocsExempt(office({ role: "owner", approvers_exempt_from_activation_docs: true })), true);
  assert.equal(activationDocsExempt(office({ role_slug: "owner" })), false);
  assert.equal(activationDocsExempt(office({ role_slug: "agent", approvers_exempt_from_activation_docs: true })), false);
  assert.equal(activationDocsExempt(undefined), false);
  assert.equal(canSubmit(rules, {}, {}, true), true);
  assert.deepEqual(missingRequired(rules, {}, {}, true), []);
});

test("compliance payload uses stage activate and omits empty optional values", () => {
  const rules = [rule(2, "date", true), rule(3, "text", false), rule(5, "number", false), rule(1, "file", true)];
  assert.deepEqual(complianceSubmitBody(rules, { 2: "2026-11-29", 3: "  ", 5: "12" }), {
    stage: "activate",
    items: {
      "2": { value: "2026-11-29" },
      "5": { value: "12" },
    },
  });
  assert.deepEqual(complianceSubmitBody([], {}), { stage: "activate", items: {} });
});

test("ultra-quick body keeps type and currency and never includes title or price", () => {
  const body = ultraQuickBody({ type: "rent", currency: " TRY ", title: "Portföy #1", price: 2500000 });
  assert.deepEqual(body, { type: "rent", currency: "TRY" });
  assert.equal("title" in body, false);
  assert.equal("price" in body, false);
  assert.deepEqual(ultraQuickBody({ type: "lease", currency: " ", title: "Ev", price: 0 }), {});
  assert.deepEqual(ultraQuickBody(undefined), {});
});

test("submit notice follows the upstream message and package limit stays on the error text", () => {
  const copy = { pending: "Evraklar yayın onayına iletildi.", saved: "Evraklar kaydedildi. Onaydan sonra Sahibinden ilan kodunu girebilirsiniz." };
  assert.equal(submitNotice({ message: "Onaya gönderildi.", routed: "pending_activation_approval" }, copy), "Onaya gönderildi.");
  assert.equal(submitNotice({ message: "Onaya gönderildi." }, copy), "Onaya gönderildi.");
  assert.equal(submitNotice({ routed: "pending_activation_approval" }, copy), copy.pending);
  assert.equal(submitNotice({ message: "Tamam" }, copy), `Tamam ${copy.saved}`);
  assert.equal(isPackageLimit({ message: "Paket doldu", kinds: ["package_limit"] }), true);
  assert.equal(isPackageLimit({ message: "Paket doldu", fields: { package_limit: "Paket doldu" } }), true);
  assert.equal(isPackageLimit({ message: "Bağlantı koptu" }), false);
  assert.equal(isUltraQuickDraft({ status: "prospect", is_draft: true, price: null }), true);
  assert.equal(isUltraQuickDraft({ status: "pending_activation_approval", is_draft: false, price: 10, category_id: 3 }), true);
  assert.equal(isUltraQuickDraft({ status: "prospect", is_draft: true, price: 10, category_id: 3 }), false);
});
