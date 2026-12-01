import assert from "node:assert/strict";
import test from "node:test";

import {
  moveItem,
  moveItemBy,
  mykFileError,
  publishChoiceFromApi,
  publishChoiceToApi,
  publishPermissionLabel,
  transferKey,
  transferReady,
} from "./logic.ts";

test("publish permission maps the office rule and yes or no", () => {
  assert.equal(publishChoiceFromApi(null), "office");
  assert.equal(publishChoiceFromApi(undefined), "office");
  assert.equal(publishChoiceFromApi(true), "yes");
  assert.equal(publishChoiceFromApi(false), "no");
  assert.equal(publishChoiceToApi("office"), null);
  assert.equal(publishChoiceToApi("yes"), true);
  assert.equal(publishChoiceToApi("no"), false);
  assert.equal(publishPermissionLabel(null), "Ofis kuralı");
  assert.equal(publishPermissionLabel(true), "Var");
  assert.equal(publishPermissionLabel(false), "Yok");
});

test("title order moves up, down, and by drag", () => {
  const titles = ["A", "B", "C"];
  assert.deepEqual(moveItemBy(titles, 1, "up"), ["B", "A", "C"]);
  assert.deepEqual(moveItemBy(titles, 0, "up"), ["A", "B", "C"]);
  assert.deepEqual(moveItemBy(titles, 1, "down"), ["A", "C", "B"]);
  assert.deepEqual(moveItemBy(titles, 2, "down"), ["A", "B", "C"]);
  assert.deepEqual(moveItem(titles, 0, 2), ["B", "C", "A"]);
  assert.deepEqual(moveItem(titles, 2, 0), ["C", "A", "B"]);
  assert.deepEqual(titles, ["A", "B", "C"]);
});

test("transfer save waits for a loaded preview of two different people", () => {
  const key = transferKey("7", "3", "4");
  assert.equal(transferReady({ officeId: "", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: key }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "3", previewLoaded: true, previewKey: transferKey("7", "3", "3") }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: false, previewKey: "" }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: "stale" }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: key }), true);
});

test("MYK file is pdf or image and at most 10 MB", () => {
  assert.equal(mykFileError({ name: "belge.pdf", size: 100 }), null);
  assert.equal(mykFileError({ name: "foto.JPG", size: 100 }), null);
  assert.equal(mykFileError({ name: "not.txt", size: 10 }), "Belge pdf, jpg veya png olmalı.");
  assert.equal(mykFileError({ name: "buyuk.pdf", size: 10 * 1024 * 1024 + 1 }), "Belge en fazla 10 MB olabilir.");
});
