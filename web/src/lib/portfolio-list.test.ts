import assert from "node:assert/strict";
import test from "node:test";

import {
  MISSING_PORTFOLIO_ENDPOINTS,
  approvePortfolioPath,
  canApprovePortfolios,
  canSeeAllPortfolios,
  countsFromStatusMeta,
  filterPortfolios,
  keepOwnPortfolios,
  portfolioListPath,
  portfolioPageLabel,
  portfolioTab,
  readPortfolioPager,
  revisionNoteMissing,
  revisionPortfolioBody,
  revisionPortfolioPath,
  rowTab,
  showApprovalActions,
  tabCountLabel,
  tabCounts,
  waitingBadge,
  figuresWithListCounts,
  portfolioMediaMissing,
  withPortfolioStatus,
} from "./portfolio-list.ts";

const rows = [
  { id: 1, title: "Bornova 2+1 kiralık", status: "Onay bekliyor", price: 22000, type: "Kiralık", user_id: 4, agent_name: "Mehmet K.", category_name: "Konut", neighborhood_name: "Bornova", listing_no: "3380" },
  { id: 2, title: "Karşıyaka dükkan", status: "pending_approval", price: 6400000, type: "Satılık", user_id: 9, agent_name: "Elif Ş.", category_name: "İşyeri", neighborhood: "Karşıyaka" },
  { id: 3, title: "Mithatpaşa 3+1", status: "active", price: 14750000, user_id: 4, agent_name: "Ayşe Y.", category_name: "Konut", district_name: "Konak" },
  { id: 4, title: "Urla arsa hissesi", status: "Düzeltme istendi", price: 3200000, user_id: 4, agent_name: "Zeynep T." },
  { id: 5, title: "Alsancak dükkan", status: "Kapatıldı", price: 95000, type: "Kiralık", user_id: 9, agent_name: "Can Ö.", neighborhood_name: "Konak" },
];

test("approval actions are limited to owner, manager, and office manager on the pending tab", () => {
  for (const role of ["owner", "manager", "office_manager"]) {
    assert.equal(canApprovePortfolios(role), true);
    assert.equal(showApprovalActions(role, "pending"), true);
    assert.equal(showApprovalActions(role, "active"), false);
    assert.equal(canSeeAllPortfolios(role, undefined), true);
  }
  assert.equal(canApprovePortfolios("agent"), false);
  assert.equal(showApprovalActions("agent", "pending"), false);
  assert.equal(canSeeAllPortfolios("agent", undefined), false);
  assert.equal(canSeeAllPortfolios("agent", { can_view_all_portfolios: false }), false);
  assert.equal(canSeeAllPortfolios("agent", { can_view_all_portfolios: true }), true);
});

test("status labels map onto the list tabs", () => {
  assert.equal(portfolioTab("Aktif"), "active");
  assert.equal(portfolioTab("Onay bekliyor"), "pending");
  assert.equal(portfolioTab("pending_approval"), "pending");
  assert.equal(portfolioTab("Düzeltme İstenen"), "revision");
  assert.equal(portfolioTab("revision_requested"), "revision");
  assert.equal(portfolioTab("Kapatıldı"), "closed");
  assert.equal(portfolioTab("prospect"), "draft");
  assert.equal(portfolioTab("Taslak"), "draft");
  assert.equal(portfolioTab("incomplete_data"), "waiting");
  assert.equal(portfolioTab("awaiting_sahibinden"), "waiting");
  assert.equal(portfolioTab("potential"), null);
  assert.deepEqual(tabCounts(rows), { all: 5, active: 1, pending: 2, waiting: 0, draft: 0, revision: 1, closed: 1 });
});

test("a consultant keeps only owned rows when the office withholds Tümü", () => {
  const own = keepOwnPortfolios(rows, 4, true).map((row) => row.id);
  assert.deepEqual(own, [1, 3, 4]);
  assert.equal(keepOwnPortfolios(rows, 4, false).length, 5);
  assert.equal(keepOwnPortfolios([{ id: 8, title: "Adsız", status: "active" }], 4, true).length, 1);
  assert.equal(keepOwnPortfolios(rows, null, true).length, 5);
});

test("filters, price sort, and approval move the row onto Aktif", () => {
  const pending = filterPortfolios(rows, { tab: "pending", q: "bornova", category: "Konut", consultant: "Mehmet K.", sort: "price_asc" });
  assert.deepEqual(pending.map((row) => row.id), [1]);
  const priced = filterPortfolios(rows, { tab: "pending", q: "", category: "", consultant: "", sort: "price_desc" });
  assert.deepEqual(priced.map((row) => row.id), [2, 1]);
  const approved = withPortfolioStatus(rows, "1", "active");
  assert.equal(portfolioTab(approved[0]?.status), "active");
  assert.equal(filterPortfolios(approved, { tab: "pending", q: "", category: "", consultant: "", sort: "" }).some((row) => row.id === 1), false);
  assert.equal(filterPortfolios([], { tab: "closed", q: "", category: "", consultant: "", sort: "" }).length, 0);
});

test("a revision note is required and the missing contracts stay listed", () => {
  assert.equal(revisionNoteMissing("  "), true);
  assert.equal(revisionNoteMissing("Fotoğraf eksik"), false);
  assert.equal(revisionPortfolioBody("  "), null);
  assert.deepEqual(revisionPortfolioBody(" Fotoğraf eksik "), { note: "Fotoğraf eksik" });
  assert.equal(portfolioListPath("mine"), "portfolios?scope=mine");
  assert.equal(portfolioListPath("all", 2), "portfolios?scope=all&page=2");
  assert.equal(approvePortfolioPath("5"), "portfolios/5/approve");
  assert.equal(revisionPortfolioPath("5"), "portfolios/5/revision-request");
  assert.equal(MISSING_PORTFOLIO_ENDPOINTS.length, 2);
  assert.equal(MISSING_PORTFOLIO_ENDPOINTS.some((line) => line.includes("revision-request")), true);
  assert.equal(MISSING_PORTFOLIO_ENDPOINTS.some((line) => line.includes("scope=mine|all")), true);
});

test("Tümü keeps prospect and incomplete rows, and waiting follows activation errors", () => {
  const extra = [
    ...rows,
    { id: 6, title: "Taslak ev", status: "prospect", price: 1000 },
    { id: 7, title: "Eksik kayıt", status: "incomplete_data", price: 2000 },
    { id: 8, title: "Sahibinden bekleyen", status: "active", price: 3000, activation_errors: [{ kind: "awaiting_sahibinden" }] },
  ];
  const open = { q: "", category: "", consultant: "", sort: "" as const };
  assert.deepEqual(filterPortfolios(extra, { tab: "all", ...open }).map((row) => row.id), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(filterPortfolios(extra, { tab: "draft", ...open }).map((row) => row.id), [6]);
  assert.deepEqual(filterPortfolios(extra, { tab: "waiting", ...open }).map((row) => row.id), [7, 8]);
  assert.equal(filterPortfolios(extra, { tab: "active", ...open }).some((row) => row.id === 8), false);
  assert.equal(rowTab(extra[7] ?? {}), "waiting");
  assert.equal(waitingBadge(extra[6] ?? {}), "Eksik veri");
  assert.equal(waitingBadge(extra[7] ?? {}), "Sahibinden");
});

test("tab badges use meta.status_counts and the pager uses page metadata", () => {
  const payload = {
    data: [{ id: 1, status: "active", title: "Sayfa kaydı" }],
    meta: {
      current_page: 2,
      last_page: 4,
      total: 32,
      status_counts: {
        active: 10,
        pending_approval: 3,
        prospect: 4,
        incomplete_data: 2,
        awaiting_sahibinden: 1,
        revision_requested: 1,
        closed: 6,
        potential: 5,
      },
    },
  };
  assert.deepEqual(countsFromStatusMeta(payload), {
    all: 32,
    active: 10,
    pending: 3,
    waiting: 3,
    draft: 4,
    revision: 1,
    closed: 6,
  });
  assert.equal(countsFromStatusMeta({ data: [] }), null);
  assert.equal(tabCountLabel(null), "…");
  assert.equal(tabCountLabel(0), "0");
  const pager = readPortfolioPager(payload, 2);
  assert.equal(pager.page, 2);
  assert.equal(pager.lastPage, 4);
  assert.equal(pager.total, 32);
  assert.equal(pager.prev, 1);
  assert.equal(pager.next, 3);
  assert.equal(portfolioPageLabel(pager.page, pager.lastPage), "2 / 4");
  const only = readPortfolioPager({ data: [] }, 1);
  assert.equal(only.prev, null);
  assert.equal(only.next, null);
  assert.equal(only.lastPage, 1);
});

test("waiting badge marks listings that clearly have no photos", () => {
  assert.equal(waitingBadge({ media_count: 0 }), "İşlem bekleyen · fotoğraf bekleniyor");
  assert.equal(waitingBadge({ status: "incomplete_data", media: [] }), "Eksik veri · fotoğraf bekleniyor");
  assert.equal(portfolioMediaMissing({ title: "unknown" }), false);
  assert.equal(waitingBadge({ title: "unknown" }), "");
});

test("summary figures follow list status_counts when the API sends them", () => {
  const figures = { active: 9, pending: 4, closings: 1 };
  const aligned = figuresWithListCounts(figures, { meta: { status_counts: { active: 12, pending: 2, waiting: 3 } } });
  assert.equal(aligned.active, 12);
  assert.equal(aligned.pending, 2);
  assert.equal(aligned.closings, 1);
  assert.deepEqual(figuresWithListCounts(figures, { data: [] }), figures);
});
