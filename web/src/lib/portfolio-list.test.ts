import assert from "node:assert/strict";
import test from "node:test";

import {
  activeFilterCount,
  approvePortfolioPath,
  canApprovePortfolios,
  canSeeAllPortfolios,
  countsFromStatusMeta,
  listRange,
  portfolioBoardPath,
  portfolioConsultant,
  portfolioCountPaths,
  portfolioCounts,
  portfolioListPath,
  portfolioMapPath,
  portfolioPagePath,
  portfolioPrimaryKind,
  portfolioPageLabel,
  portfolioTab,
  awaitsRenewalApproval,
  readListState,
  readPortfolioPager,
  revisionNoteMissing,
  revisionPortfolioBody,
  revisionPortfolioPath,
  rowTab,
  showApprovalActions,
  stageCounts,
  tabCountLabel,
  waitingBadge,
  figuresWithListCounts,
  portfolioMediaMissing,
  writeListState,
  type PortfolioListState,
} from "./portfolio-list.ts";

const base: PortfolioListState = { tab: "all", scope: "all", q: "", category: "", consultant: "", type: "", priceMin: "", priceMax: "", attrs: {}, sort: "", view: "list", page: 1 };

function queryOf(path: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(path.split("?")[1]));
}

test("approval actions are limited to approver roles and to listings that wait for the publish approval", () => {
  for (const role of ["owner", "manager", "office_manager"]) {
    assert.equal(canApprovePortfolios(role), true);
    assert.equal(showApprovalActions(role, { status: "pending_activation_approval" }), true);
    assert.equal(showApprovalActions(role, { status: "pending_closing_approval" }), false);
    assert.equal(showApprovalActions(role, { status: "active", awaiting_activation_approval: true }), false);
    assert.equal(canSeeAllPortfolios(role, undefined), true);
  }
  assert.equal(canApprovePortfolios("agent"), false);
  assert.equal(showApprovalActions("agent", { status: "pending_activation_approval" }), false);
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
  assert.equal(portfolioTab("pending_activation_approval"), "pending");
  assert.equal(portfolioTab("pending_closing_approval"), "pending");
  assert.equal(portfolioTab("revisions_requested"), "revision");
});

test("tab, search, filters, sorting, and page all go to the server", () => {
  assert.deepEqual(queryOf(portfolioPagePath(base, 4)), { scope: "all", page: "1", limit: "20" });
  assert.deepEqual(queryOf(portfolioPagePath({ ...base, tab: "pending", q: " bornova ", category: "12", consultant: "9", sort: "price_desc", page: 3 }, 4)), {
    scope: "all",
    created_by: "9",
    search: "bornova",
    category_id: "12",
    status: "pending_activation_approval,pending_closing_approval",
    sort_by: "price",
    sort_dir: "desc",
    page: "3",
    limit: "20",
  });
  assert.equal(queryOf(portfolioPagePath({ ...base, sort: "price_asc" }, 4)).sort_dir, "asc");
  const mine = queryOf(portfolioPagePath({ ...base, scope: "mine", consultant: "9" }, 4));
  assert.equal(mine.created_by, "4");
  assert.equal(queryOf(portfolioPagePath({ ...base, category: "Konut", consultant: "x" }, 4)).category_id, undefined);
});

test("type, price, features, and sorting reach the server; broken values do not", () => {
  const path = portfolioPagePath({ ...base, type: "rent", priceMin: "1000", priceMax: "abc", attrs: { "51": ["2+1", "3+1"], "52": "10", x: "1" }, sort: "created_asc" }, 4);
  const params = new URLSearchParams(path.split("?")[1]);
  assert.equal(params.get("type"), "rent");
  assert.equal(params.get("price_min"), "1000");
  assert.equal(params.has("price_max"), false);
  assert.deepEqual(params.getAll("attr[51][]"), ["2+1", "3+1"]);
  assert.equal(params.get("attr[52]"), "10");
  assert.equal(params.has("attr[x]"), false);
  assert.equal(params.get("sort_by"), "created_at");
  assert.equal(queryOf(portfolioPagePath({ ...base, sort: "title_desc" }, 4)).sort_by, "title");
  assert.equal(activeFilterCount(base), 0);
  assert.equal(activeFilterCount({ ...base, q: "a", priceMin: "1", attrs: { "51": ["3+1"], "52": "" } }), 3);
});

test("board columns and the map ask for whole stages with the list filters", () => {
  const board = queryOf(portfolioBoardPath({ ...base, type: "sale" }, "price_desc", 4, "active", 2));
  assert.equal(board.status, "active,pending_closing_approval,revisions_requested");
  assert.deepEqual([board.type, board.sort_by, board.page], ["sale", "price", "2"]);
  assert.equal(queryOf(portfolioBoardPath(base, "", 4, "closed", 1)).status, "closed");
  assert.equal(queryOf(portfolioMapPath(base, 4)).status?.includes("closed"), false);
  assert.equal(queryOf(portfolioMapPath(base, 4, true)).status, undefined);
  assert.equal(queryOf(portfolioMapPath({ ...base, tab: "closed" }, 4)).status, "closed");
  assert.equal(queryOf(portfolioMapPath(base, 4)).limit, "500");
  assert.deepEqual(stageCounts({ meta: { status_counts: { prospect: 4, active: 2, closed: 1 } } }), { prospect: 4, active: 2, closed: 1 });
  assert.deepEqual(stageCounts({}), {});
});

test("tab counts use the same filters as the list and the same statuses", () => {
  const filters = { scope: "mine" as const, q: "urla", category: "12", consultant: "", type: "rent" as const, priceMin: "1000", priceMax: "9000", attrs: { "51": ["3+1"] } };
  const paths = portfolioCountPaths(filters, 4);
  assert.deepEqual(paths.map((item) => item.tab), ["active", "pending", "waiting", "draft", "revision"]);
  for (const item of paths) {
    const count = queryOf(item.path);
    const list = queryOf(portfolioPagePath({ ...base, ...filters, tab: item.tab }, 4));
    assert.equal(count.limit, "1");
    for (const key of ["status", "search", "category_id", "created_by", "scope", "type", "price_min", "price_max", "attr[51][]"]) assert.equal(count[key], list[key], key);
  }
});

test("tab badges join the one-row totals with the closed and overall counts", () => {
  const answer = (total: number) => ({ data: [], pagination: { current_page: 1, per_page: 1, total_items: total, total_pages: total }, meta: { status_counts: { prospect: 7, active: 30, closed: 5 } } });
  const counts = portfolioCounts([
    { tab: "active", payload: answer(28) },
    { tab: "pending", payload: answer(3) },
    { tab: "draft", payload: answer(4) },
  ]);
  assert.deepEqual(counts, { all: 42, closed: 5, active: 28, pending: 3, draft: 4 });
  assert.equal(tabCountLabel(counts.waiting), "…");
  assert.deepEqual(portfolioCounts([]), {});
});

test("the pager reads the pagination block the office API sends", () => {
  const pager = readPortfolioPager({ data: [], pagination: { current_page: 2, per_page: 20, total_items: 53, total_pages: 3 }, meta: { status_counts: { active: 53 } } }, 2);
  assert.deepEqual([pager.page, pager.lastPage, pager.total, pager.prev, pager.next], [2, 3, 53, 1, 3]);
  assert.deepEqual(listRange(pager, 20), { from: 21, to: 40, total: 53 });
  assert.deepEqual(listRange({ ...pager, page: 3 }, 20), { from: 41, to: 53, total: 53 });
  assert.equal(listRange({ ...pager, total: 0 }, 20), null);
  const beyond = readPortfolioPager({ data: [], pagination: { current_page: 9, total_items: 53, total_pages: 3 } }, 9);
  assert.equal(beyond.page, 3);
  assert.equal(beyond.next, null);
});

test("list state survives the address and leaves other parameters alone", () => {
  const state: PortfolioListState = { tab: "draft", scope: "all", q: "urla", category: "12", consultant: "9", type: "sale", priceMin: "1000", priceMax: "", attrs: { "51": ["2+1", "3+1"], "52": "10" }, sort: "title_asc", view: "map", page: 3 };
  const query = writeListState("?lang=en&page=8", state);
  assert.equal(new URLSearchParams(query).get("lang"), "en");
  assert.deepEqual(readListState(query, true), state);
  assert.equal(readListState(query, false).scope, "mine");
  assert.equal(writeListState("?lang=en", { ...base, scope: "mine" }), "lang=en");
  assert.equal(readListState("", true).scope, "mine");
  assert.deepEqual(readListState("?list=pending", true), { ...base, tab: "pending" });
  assert.deepEqual(readListState("?list=nope&page=-1&sort=x&category=Konut", true), { ...base });
});

test("the primary button approves only a publish approval, and the owner name comes from creator", () => {
  assert.equal(portfolioPrimaryKind({ status: "pending_activation_approval" }, true), "approve");
  assert.notEqual(portfolioPrimaryKind({ status: "pending_closing_approval" }, true), "approve");
  assert.equal(portfolioConsultant({ creator: { first_name: "Elif", last_name: "Demir" } }), "Elif Demir");
  assert.equal(awaitsRenewalApproval({ status: "active", awaiting_activation_approval: true }), true);
  assert.equal(awaitsRenewalApproval({ status: "active" }), false);
});

test("a revision note needs five characters and is sent as the rejection reason", () => {
  assert.equal(revisionNoteMissing("  "), true);
  assert.equal(revisionNoteMissing("Kısa"), true);
  assert.equal(revisionNoteMissing("Fotoğraf eksik"), false);
  assert.equal(revisionPortfolioBody("  "), null);
  assert.deepEqual(revisionPortfolioBody(" Fotoğraf eksik "), { rejection_reason: "Fotoğraf eksik" });
  assert.equal(portfolioListPath("mine"), "portfolios?scope=mine");
  assert.equal(portfolioListPath("all", 2), "portfolios?scope=all&page=2");
  assert.equal(approvePortfolioPath("5"), "portfolios/5/approve");
  assert.equal(revisionPortfolioPath("5"), "portfolios/5/reject");
});

test("waiting follows incomplete data and activation errors", () => {
  assert.equal(rowTab({ status: "active", activation_errors: [{ kind: "awaiting_sahibinden" }] }), "waiting");
  assert.equal(waitingBadge({ status: "incomplete_data" }), "Eksik veri");
  assert.equal(waitingBadge({ status: "active", activation_errors: [{ kind: "awaiting_sahibinden" }] }), "Sahibinden");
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
  const stages = figuresWithListCounts(figures, { meta: { status_counts: { prospect: 5, active: 12, closed: 1 } } });
  assert.equal(stages.active, 12);
  assert.equal(stages.pending, 4);
});
