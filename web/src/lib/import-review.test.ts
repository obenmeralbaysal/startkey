import assert from "node:assert/strict";
import test from "node:test";

import {
  importReviewBatchMessage,
  importReviewListQuery,
  mapImportReviewRows,
  readImportReviewCounts,
} from "./import-review.ts";

test("import review query keeps review, search, and office", () => {
  assert.equal(
    importReviewListQuery({ page: 1, perPage: 20, q: "  ", officeId: "", review: "pending" }),
    "page=1&per_page=20&review=pending",
  );
  assert.equal(
    importReviewListQuery({ page: 2, perPage: 20, q: " daire ", officeId: "10", review: "reviewed" }),
    "page=2&per_page=20&review=reviewed&q=daire&office_id=10",
  );
});

test("import review rows keep decision labels and skip a bad id", () => {
  const rows = mapImportReviewRows([
    {
      id: 8,
      title: "Daire",
      office: { id: 4, name: "Berlin" },
      catalogue_import_key: "ext-1",
      catalogue_import_batch_id: 3,
      is_listed: true,
      publicly_listed: false,
      review: "pending",
      review_stale: false,
      publish_decision: "blocked",
      publish_reasons: [{ code: "eids", label: "EİDS eksik" }],
    },
    { id: 0, title: "Yok" },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "Daire");
  assert.equal(rows[0].officeName, "Berlin");
  assert.equal(rows[0].importKey, "ext-1");
  assert.equal(rows[0].batchId, "3");
  assert.equal(rows[0].listedLabel, "Listede · Herkese açık değil");
  assert.equal(rows[0].decisionLabel, "Engelli");
  assert.deepEqual(rows[0].reasonLabels, ["EİDS eksik"]);
  assert.equal(rows[0].reviewLabel, "Bekleyen");
});

test("import review counts and batch toast", () => {
  assert.deepEqual(readImportReviewCounts({ pending: 4, reviewed: 2 }), { pending: 4, reviewed: 2 });
  assert.equal(readImportReviewCounts(null), null);
  assert.equal(
    importReviewBatchMessage({
      reviewed: 3,
      publishable: 1,
      still_pending: 1,
      blocked: 1,
      skipped: [{ id: 9, reason: "missing" }],
      dry_run: true,
    }),
    "Önizleme: İncelenen 3, yayınlanabilir 1, hâlâ bekleyen 1, engelli 1, atlanan 1.",
  );
  assert.equal(
    importReviewBatchMessage({ reviewed: 1, publishable: 1, still_pending: 0, blocked: 0, skipped: 0, dry_run: false }),
    "İncelenen 1, yayınlanabilir 1, hâlâ bekleyen 0, engelli 0, atlanan 0.",
  );
  assert.equal(importReviewBatchMessage({ id: 8 }), null);
});
