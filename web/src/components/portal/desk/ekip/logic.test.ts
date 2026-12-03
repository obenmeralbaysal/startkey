import assert from "node:assert/strict";
import test from "node:test";

import {
  actionErrorMessage,
  allSelected,
  confirmDialogErrors,
  isPortfolioChecked,
  membershipDialogErrors,
  moveItem,
  moveItemBy,
  mykFileError,
  nextTeamPage,
  publishChoiceFromApi,
  publishChoiceToApi,
  publishPermissionLabel,
  selectionCount,
  selectionIsFull,
  teamListParams,
  toggleAll,
  togglePortfolio,
  transferKey,
  transferPortfolioIds,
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
  assert.equal(transferReady({ officeId: "", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: key, selectedCount: 1 }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "3", previewLoaded: true, previewKey: transferKey("7", "3", "3"), selectedCount: 1 }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: false, previewKey: "", selectedCount: 1 }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: "stale", selectedCount: 1 }), false);
  assert.equal(transferReady({ officeId: "7", fromUserId: "3", toUserId: "4", previewLoaded: true, previewKey: key, selectedCount: 1 }), true);
});

test("A5 varsayılan tümü seçili, portfolio_ids gönderilmez", () => {
  const sel = allSelected();
  assert.equal(selectionIsFull(sel), true);
  assert.equal(isPortfolioChecked(sel, 11), true);
  assert.equal(selectionCount(sel, 4), 4);
  assert.equal(transferPortfolioIds(sel), null);
  assert.equal(transferPortfolioIds(sel, [11, 12]), null);
});

test("A5 tek portföy seçimi yalnız o id", () => {
  const one = togglePortfolio(toggleAll(allSelected()), 11);
  assert.equal(one.all, false);
  assert.equal(isPortfolioChecked(one, 11), true);
  assert.equal(isPortfolioChecked(one, 12), false);
  assert.equal(selectionCount(one, 4), 1);
  assert.deepEqual(transferPortfolioIds(one), [11]);
  assert.deepEqual(transferPortfolioIds(one, [11, 12, 13]), [11]);
});

test("A5 tümünden biri çıkarılınca kalanlar gönderilir", () => {
  const sel = togglePortfolio(allSelected(), 12);
  assert.equal(selectionIsFull(sel), false);
  assert.equal(isPortfolioChecked(sel, 12), false);
  assert.equal(isPortfolioChecked(sel, 11), true);
  assert.equal(selectionCount(sel, 3), 2);
  assert.deepEqual(transferPortfolioIds(sel), []);
  assert.deepEqual(transferPortfolioIds(sel, [11, 12, 13]), [11, 13]);
});

test("A5 hiç seçim yoksa sayı 0 ve Kaydet kapalı", () => {
  const none = toggleAll(allSelected());
  assert.deepEqual(none, { all: false, included: [] });
  assert.equal(selectionCount(none, 5), 0);
  assert.equal(selectionIsFull(none), false);
  const key = transferKey("7", "3", "4");
  assert.equal(transferReady({
    officeId: "7",
    fromUserId: "3",
    toUserId: "4",
    previewLoaded: true,
    previewKey: key,
    selectedCount: selectionCount(none, 5),
  }), false);
  assert.equal(transferReady({
    officeId: "7",
    fromUserId: "3",
    toUserId: "4",
    previewLoaded: true,
    previewKey: key,
    selectedCount: 0,
  }), false);
});

test("A5 Tümünü seç geri açınca tümü", () => {
  const restored = toggleAll(toggleAll(allSelected()));
  assert.equal(selectionIsFull(restored), true);
  assert.deepEqual(restored, allSelected());
  assert.equal(transferPortfolioIds(restored, [1, 2]), null);
  const again = toggleAll(togglePortfolio(allSelected(), 2));
  assert.equal(selectionIsFull(again), true);
  assert.equal(isPortfolioChecked(again, 2), true);
  assert.equal(transferPortfolioIds(again), null);
});

test("team list pages stay at 50 and a two-page walk stops on the short page", () => {
  const pages = [
    { meta: { current_page: 1, per_page: 50, total_items: 53, total_pages: 2 }, rows: 50 },
    { meta: { current_page: 2, per_page: 50, total_items: 53, total_pages: 2 }, rows: 3 },
  ];
  const requested: string[] = [];
  let page = 1;
  for (let guard = 0; guard < 5; guard += 1) {
    const params = teamListParams({ office_id: "7", status: "active", q: guard === 0 ? "" : undefined, page });
    assert.equal(params.get("per_page"), "50");
    assert.ok(Number(params.get("per_page")) <= 50);
    assert.equal(params.has("per_page"), true);
    requested.push(params.get("page") ?? "");
    const step = pages[page - 1];
    const next = nextTeamPage(step.meta, step.rows);
    if (next === null) break;
    page = next;
  }
  assert.deepEqual(requested, ["1", "2"]);

  const bare = teamListParams({ office_id: "4", q: "ada" });
  assert.equal(bare.get("office_id"), "4");
  assert.equal(bare.get("q"), "ada");
  assert.equal(bare.get("status"), null);
  assert.equal(bare.get("per_page"), "50");
  assert.ok(Number(bare.get("per_page")) <= 50);

  assert.equal(nextTeamPage({ current_page: 1, per_page: 50, total_items: 50, total_pages: 1 }, 50), null);
  assert.equal(nextTeamPage({ current_page: 3, per_page: 50, total_items: 0, total_pages: 3 }, 0), null);
  assert.equal(nextTeamPage({ current_page: 1, per_page: 50, total_items: 3, total_pages: 5 }, 3), null);
});

test("action error prefers the owner sentence, then another field, then the message", () => {
  const generic = "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.";
  const sentence = "Bu ofisin son aktif sahibi bu işlemle çıkarılamaz.";
  assert.equal(actionErrorMessage({ user_id: sentence, name: "Ad hatalı" }, generic), sentence);
  assert.equal(actionErrorMessage({ region: "Bölge seçin" }, generic), "Bölge seçin");
  assert.equal(actionErrorMessage({}, generic), generic);
  assert.equal(actionErrorMessage({ user_id: "  ", note: "" }, generic), generic);
});

test("Düzenle shows last_owner in the banner and under Yetkisi", () => {
  const generic = "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.";
  const sentence = "Bu ofisin son aktif sahibi bu işlemle çıkarılamaz.";
  const lastOwner = membershipDialogErrors({ user_id: sentence }, generic);
  assert.equal(lastOwner.banner, sentence);
  assert.equal(lastOwner.fields.role_id, sentence);

  const roleOnly = membershipDialogErrors({ role_id: "Rol seçin" }, generic);
  assert.equal(roleOnly.banner, "");
  assert.equal(roleOnly.fields.role_id, "Rol seçin");

  const unmapped = membershipDialogErrors({ office_id: "Ofis yok" }, generic);
  assert.equal(unmapped.banner, "Ofis yok");
  assert.equal(unmapped.fields.role_id, undefined);
});

test("Pasife al shows last_owner once as a field note", () => {
  const generic = "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.";
  const sentence = "Bu ofisin son aktif sahibi bu işlemle çıkarılamaz.";
  const lastOwner = confirmDialogErrors({ user_id: sentence }, sentence);
  assert.equal(lastOwner.field, sentence);
  assert.equal(lastOwner.banner, "");

  const genericOnly = confirmDialogErrors({}, generic);
  assert.equal(genericOnly.banner, generic);
  assert.equal(genericOnly.field, "");
});

test("Arşive Gönder shows last_owner once as a field note", () => {
  const generic = "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.";
  const sentence = "Bu ofisin son aktif sahibi bu işlemle çıkarılamaz.";
  const lastOwner = confirmDialogErrors({ user_id: sentence }, sentence);
  assert.equal(lastOwner.field, sentence);
  assert.equal(lastOwner.banner, "");

  const genericOnly = confirmDialogErrors({}, generic);
  assert.equal(genericOnly.banner, generic);
  assert.equal(genericOnly.field, "");
});

test("MYK file is pdf or image and at most 10 MB", () => {
  assert.equal(mykFileError({ name: "belge.pdf", size: 100 }), null);
  assert.equal(mykFileError({ name: "foto.JPG", size: 100 }), null);
  assert.equal(mykFileError({ name: "not.txt", size: 10 }), "Belge pdf, jpg veya png olmalı.");
  assert.equal(mykFileError({ name: "buyuk.pdf", size: 10 * 1024 * 1024 + 1 }), "Belge en fazla 10 MB olabilir.");
});
