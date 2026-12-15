import assert from "node:assert/strict";
import test from "node:test";

import {
  canEditPublishFacts,
  decisionLabel,
  exemptListBadge,
  publishActionEnabled,
  publishBadgeLabel,
  publishCheckBody,
  publishFactsBody,
  publishInfoFormEnabled,
  readPublishDecision,
  reasonText,
  selectionStaysPending,
  portfolioShowcaseLinkState,
  showcaseDecisionFromPayload,
  showcaseLinkEnabled,
  showcaseLinkReason,
} from "./publish-decision.ts";

test("decision labels are the three upstream outcomes", () => {
  assert.equal(decisionLabel("publishable"), "Yayımlanabilir");
  assert.equal(decisionLabel("pending"), "Bekliyor");
  assert.equal(decisionLabel("blocked"), "Engelli");
  assert.equal(decisionLabel("approved"), null);
  assert.equal(decisionLabel(null), null);
});

test("reason text uses the upstream label, then the known code", () => {
  assert.equal(reasonText({ code: "portfolio_draft", label: "Portföy taslak." }), "Portföy taslak.");
  assert.equal(reasonText({ code: "legacy_exemption_unreviewed" }), "Eski genel muafiyet incelenmedi.");
  assert.equal(reasonText("special_kktc"), "KKTC.");
  assert.equal(reasonText({ code: "secret_owner_note", label: "" }), null);
  assert.equal(reasonText("not_a_reason"), null);
});

test("badge text is only Muaf or EİDS onaylı", () => {
  assert.equal(publishBadgeLabel("exempt"), "Muaf");
  assert.equal(publishBadgeLabel("eids_approved"), "EİDS onaylı");
  assert.equal(publishBadgeLabel(null), null);
  assert.equal(publishBadgeLabel("active"), null);
  assert.equal(publishBadgeLabel("office_entry"), null);
  assert.equal(publishBadgeLabel("EİDS onaylı"), null);
  assert.equal(publishBadgeLabel("exempt "), null);
});

test("a portfolio row keeps the upstream decision and does not invent one", () => {
  const view = readPublishDecision({
    publish_decision: {
      decision: "pending",
      badge: null,
      reasons: [{ code: "standard_owner_permission_not_done", label: "Malik izni yok." }],
    },
    eids_status: "exempt",
  });
  assert.equal(view?.label, "Bekliyor");
  assert.deepEqual(view?.reasons, ["Malik izni yok."]);
  assert.equal(view?.badge, null);
  assert.equal(publishActionEnabled(view?.decision ?? null), false);
  assert.equal(publishActionEnabled(null), true);
  assert.equal(publishActionEnabled("publishable"), true);
  assert.equal(readPublishDecision({ eids_status: "active" }), null);
  assert.equal(exemptListBadge({ publish_decision: { badge: "exempt" } }), "Muaf");
  assert.equal(exemptListBadge({ publish_badge: "eids_approved" }), null);
  assert.equal(exemptListBadge({ eids_status: "exempt" }), null);
});

test("facts body keeps only the publish-facts fields", () => {
  const body = publishFactsBody({
    deed_status: "kat_mulkiyeti",
    owner_type: "person",
    owner_country: "tr",
    special_transaction: "",
    lister_owner_relation: "owner_direct",
    region: "tr",
    parcel_number: " 12/34 ",
    exemption_reason: null,
    document_path: "secret/deed.pdf",
    internal_note: "gizli",
    owner_name: "Ada Yılmaz",
    special_category_confirmed_at: "2026-12-04",
  });
  assert.deepEqual(body, {
    deed_status: "kat_mulkiyeti",
    owner_type: "person",
    owner_country: "TR",
    special_transaction: null,
    lister_owner_relation: "owner_direct",
    region: "tr",
    parcel_number: "12/34",
    exemption_reason: null,
  });
  assert.equal(publishFactsBody({ owner_country: "TUR" }).owner_country, undefined);
  assert.equal(selectionStaysPending({ deed_status: "kooperatif_hissesi" }), true);
  assert.equal(selectionStaysPending({ region: "kktc" }), true);
  assert.equal(selectionStaysPending({ owner_type: "company", region: "tr" }), false);
});

test("checks accept only office document or local review", () => {
  assert.deepEqual(publishCheckBody({
    check_type: "exemption_document",
    result: "success",
    evidence_source: "office_document",
    valid_until: "2027-01-01",
    internal_note: "gizli",
    document_path: "secret/file.pdf",
  }), {
    check_type: "exemption_document",
    result: "success",
    evidence_source: "office_document",
    valid_until: "2027-01-01",
  });
  assert.equal(publishCheckBody({
    check_type: "exemption_document",
    result: "success",
    evidence_source: "ministry_response",
  }), null);
  assert.equal(publishCheckBody({
    check_type: "standard_owner_permission",
    result: "success",
    evidence_source: "local_review",
  }), null);
  assert.equal(publishCheckBody({
    check_type: "foreign_owner_status",
    result: "review_pending",
    evidence_source: "local_review",
  })?.evidence_source, "local_review");
});

test("publish facts are written by owner and manager", () => {
  assert.equal(canEditPublishFacts("owner"), true);
  assert.equal(canEditPublishFacts("manager"), true);
  assert.equal(canEditPublishFacts("office_manager"), false);
  assert.equal(canEditPublishFacts("agent"), false);
});

test("showcase link stays closed until the decision is publishable", () => {
  assert.equal(showcaseLinkEnabled("pending"), false);
  assert.equal(showcaseLinkEnabled("blocked"), false);
  assert.equal(showcaseLinkEnabled(null), false);
  assert.equal(showcaseLinkEnabled("publishable"), true);
  assert.equal(showcaseLinkReason("pending"), "Yayın kararı bekliyor.");
  assert.equal(showcaseLinkReason("blocked"), "Yayın kararı bekliyor.");
  assert.equal(showcaseLinkReason(null), "Yayın kararı bekliyor.");
  assert.equal(showcaseLinkReason("publishable"), null);
  assert.equal(showcaseDecisionFromPayload(undefined), null);
  assert.equal(showcaseDecisionFromPayload({ data: { decision: "pending" } }), "pending");
  assert.equal(showcaseDecisionFromPayload({ publish_decision: { decision: "publishable" } }), "publishable");
});

test("a non-draft prospect keeps the presentation link open", () => {
  for (const decision of ["pending", "blocked", null] as const) {
    const state = portfolioShowcaseLinkState({ status: "prospect", is_draft: false }, decision);
    assert.equal(state.kind, "sunum");
    assert.equal(state.enabled, true);
    assert.equal(state.title, null);
  }
  const numberedDraft = portfolioShowcaseLinkState({ status: "prospect", is_draft: 1 }, null);
  assert.equal(numberedDraft.kind, "vitrin");
  assert.equal(numberedDraft.enabled, false);
  assert.equal(numberedDraft.title, "Yayın kararı bekliyor.");
});

test("vitrin stays closed until the decision is publishable", () => {
  for (const decision of ["pending", "blocked", null] as const) {
    const state = portfolioShowcaseLinkState({ status: "active" }, decision);
    assert.equal(state.kind, "vitrin");
    assert.equal(state.enabled, false);
    assert.equal(state.title, "Yayın kararı bekliyor.");
  }
  const open = portfolioShowcaseLinkState({ status: "active", is_draft: false }, "publishable");
  assert.equal(open.kind, "vitrin");
  assert.equal(open.enabled, true);
  assert.equal(open.title, null);
  const prospectOpen = portfolioShowcaseLinkState({ status: "prospect" }, "publishable");
  assert.equal(prospectOpen.kind, "sunum");
  assert.equal(prospectOpen.enabled, true);
  assert.equal(prospectOpen.title, null);
});

test("publish info form closes when the office flag is false", () => {
  assert.equal(publishInfoFormEnabled(false, "owner"), false);
  assert.equal(publishInfoFormEnabled(false, "manager"), false);
  assert.equal(publishInfoFormEnabled(true, "agent"), true);
  assert.equal(publishInfoFormEnabled(undefined, "owner"), true);
  assert.equal(publishInfoFormEnabled(undefined, "agent"), false);
});
