import assert from "node:assert/strict";
import test from "node:test";

import { activationDocsRequired, requiresPublishConfirm } from "./listing-publish-gate.ts";

test("activation documents default to required and can be turned off", () => {
  assert.equal(activationDocsRequired(undefined), true);
  assert.equal(activationDocsRequired({}), true);
  assert.equal(activationDocsRequired({ activation_docs_required: null }), true);
  assert.equal(activationDocsRequired({ activation_docs_required: true }), true);
  assert.equal(activationDocsRequired({ activation_docs_required: false }), false);
  assert.equal(requiresPublishConfirm({ activation_docs_required: true }), true);
  assert.equal(requiresPublishConfirm({ activation_docs_required: false }), false);
});
