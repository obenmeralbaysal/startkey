import assert from "node:assert/strict";
import test from "node:test";

import { exportFileName } from "./xlsx.ts";
import {
  ACCOUNT_PENDING,
  DRY_RUN_NOTICE,
  LINK_WAITING,
  STATUS_FILTERS,
  accountLinkText,
  defaultPortalSelection,
  defaultScope,
  emptyIntegrationFilters,
  historyText,
  integrationAudience,
  integrationExport,
  isDryRun,
  orderCells,
  parseChannels,
  parseDetail,
  parseMatrix,
  parseQueueOutcomes,
  publicationListPath,
  publicationQueuePath,
  publicationRetryPath,
  queueOutcomeText,
  showOfficeFilter,
  showRetry,
  statusIcon,
  statusLabel,
} from "./p8-integration.ts";

test("status labels and icons stay distinct without relying on a single shape", () => {
  assert.equal(statusLabel("sent"), "Gönderildi");
  assert.equal(statusLabel("queued"), "Gönderim Aşamasında");
  assert.equal(statusLabel("sending"), "Gönderim Aşamasında");
  assert.equal(statusLabel("failed"), "Hata");
  assert.equal(statusLabel("not_sent"), "Gönderilmedi");
  assert.equal(statusLabel("other"), "Gönderilmedi");
  const icons = ["sent", "failed", "not_sent", "queued", "sending"].map((status) => statusIcon(status));
  assert.equal(new Set(icons).size, icons.length);
  assert.deepEqual(STATUS_FILTERS.map((item) => item.label), [
    "Gönderilmedi",
    "Gönderim Aşamasında",
    "Gönderim Aşamasında",
    "Gönderildi",
    "Hata",
  ]);
});

test("audience picks the default listing and hides the office filter outside HQ", () => {
  assert.equal(integrationAudience("agent"), "advisor");
  assert.equal(integrationAudience("consultant"), "advisor");
  assert.equal(integrationAudience("owner"), "office");
  assert.equal(integrationAudience("manager"), "office");
  assert.equal(integrationAudience("office_manager"), "office");
  assert.equal(integrationAudience("franchise_admin"), "hq");
  assert.equal(integrationAudience("franchise_staff"), "hq");
  assert.equal(defaultScope("advisor"), "mine");
  assert.equal(defaultScope("office"), "office");
  assert.equal(defaultScope("hq"), "");
  assert.equal(showOfficeFilter("hq"), true);
  assert.equal(showOfficeFilter("advisor"), false);
  assert.equal(showOfficeFilter("office"), false);
});

test("filters map to REOS query names and drop the office id outside HQ", () => {
  const filters = {
    ...emptyIntegrationFilters("mine"),
    property_type: "daire",
    transaction_type: "sale",
    search: "cadde",
    office_id: "9",
    intranet_no: "15",
    complex: "Site A",
    city_id: "34",
    district_id: "2",
    neighborhood_id: "8",
    status: "failed",
  };
  const advisor = publicationListPath(filters, 2, false);
  assert.match(advisor, /^portal-publications\?/);
  const params = new URL(advisor, "https://startkey.local").searchParams;
  assert.equal(params.get("property_type"), "daire");
  assert.equal(params.get("transaction_type"), "sale");
  assert.equal(params.get("search"), "cadde");
  assert.equal(params.get("office_id"), null);
  assert.equal(params.get("scope"), "mine");
  assert.equal(params.get("intranet_no"), "15");
  assert.equal(params.get("complex"), "Site A");
  assert.equal(params.get("complex_id"), null);
  assert.equal(params.get("city_id"), "34");
  assert.equal(params.get("district_id"), "2");
  assert.equal(params.get("neighborhood_id"), "8");
  assert.equal(params.get("status"), "failed");
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("limit"), "20");

  const numeric = publicationListPath({ ...emptyIntegrationFilters(), complex: "44" }, 1, true);
  assert.match(numeric, /complex_id=44/);
  assert.doesNotMatch(numeric, /(?:^|&)complex=/);
  const hq = publicationListPath({ ...emptyIntegrationFilters(), office_id: "3" }, 1, true);
  assert.match(hq, /office_id=3/);
});

test("channel payload keeps connection flags and drops anything that could be a secret", () => {
  const channels = parseChannels({
    data: [{
      key: "emlakjet",
      label: "Emlakjet",
      enabled: false,
      connected: false,
      dry_run: true,
      secret: "must-not-surface",
      username: "hidden",
      account: "hidden",
    }],
  });
  assert.deepEqual(channels, [{ key: "emlakjet", label: "Emlakjet", enabled: false, connected: false, dryRun: true }]);
  assert.equal(JSON.stringify(channels).includes("must-not-surface"), false);
  assert.equal(isDryRun(channels), true);
  assert.equal(isDryRun([{ dryRun: false }]), false);
  assert.equal(isDryRun([]), true);
  assert.equal(accountLinkText(false), LINK_WAITING);
  assert.equal(ACCOUNT_PENDING, "Hesap bilgisi bekleniyor");
  assert.equal(DRY_RUN_NOTICE, "Test modu: portallara gerçek gönderim yapılmaz.");
  assert.deepEqual(defaultPortalSelection(channels), ["emlakjet"]);
  assert.deepEqual(defaultPortalSelection([{ key: "a", enabled: true }, { key: "b", enabled: false }]), ["a"]);
});

test("matrix, detail, queue text and export use the publication contract", () => {
  const page = parseMatrix({
    data: [{
      portfolio: { id: 7, intranet_no: "7", title: "Cadde", office_name: "Kadıköy", portfolio_type: "daire", transaction_type: "sale" },
      portals: {
        emlakjet: { key: "emlakjet", label: "Emlakjet", status: "failed", status_label: "Hata", error_message: "Sürücü bağlı değil", attempt_count: 2 },
        hepsiemlak: { status: "sent", status_label: "Gönderildi" },
      },
    }],
    pagination: { current_page: 1, per_page: 20, total_items: 1, total_pages: 1 },
  });
  assert.equal(page.rows[0]?.portfolio.title, "Cadde");
  assert.equal(page.total, 1);
  const ordered = orderCells(page.rows[0]?.portals ?? [], [{ key: "hepsiemlak", label: "Hepsiemlak" }, { key: "emlakjet", label: "Emlakjet" }]);
  assert.deepEqual(ordered.map((cell) => cell.key), ["hepsiemlak", "emlakjet"]);
  assert.equal(showRetry("failed", true), true);
  assert.equal(showRetry("failed", false), false);
  assert.equal(showRetry("sent", true), false);

  const detail = parseDetail({
    data: {
      portfolio: { id: 7, title: "Cadde" },
      portals: {
        emlakjet: {
          status: "failed",
          history: [{ from_status: "sending", to_status: "failed", from_label: "Gönderim Aşamasında", to_label: "Hata", message: "Sürücü bağlı değil", attempt_count: 2, at: "2026-12-04T10:00:00+03:00" }],
        },
      },
    },
  });
  assert.equal(historyText(detail?.portals[0]?.history[0] ?? {
    fromStatus: "",
    toStatus: "",
    fromLabel: "",
    toLabel: "",
    message: "",
    attemptCount: 0,
    at: "",
  }), "Gönderim Aşamasında → Hata — Sürücü bağlı değil");

  const outcomes = parseQueueOutcomes({
    data: {
      portfolio_id: 7,
      portals: [
        { portal: "emlakjet", queued: false, reason: "EİDS onayı bekleniyor" },
        { portal: "hepsiemlak", queued: true },
      ],
    },
  });
  assert.deepEqual(outcomes.map((item) => queueOutcomeText(item)), ["EİDS onayı bekleniyor", "Gönderim aşamasına alındı"]);
  assert.equal(queueOutcomeText({ queued: false, reason: "Portföy yayınlanacak durumda değil" }), "Portföy yayınlanacak durumda değil");

  const exported = integrationExport(page.rows, [{ key: "emlakjet", label: "Emlakjet" }]);
  assert.equal(exported.rows[0]?.emlakjet, "Hata");
  assert.equal(exportFileName("entegrasyon-takip", new Date("2026-12-04T12:00:00Z")), "entegrasyon-takip-20261204.xlsx");
  assert.equal(publicationQueuePath("7"), "portfolios/7/portal-publications");
  assert.equal(publicationRetryPath("7", "emlakjet"), "portal-publications/7/emlakjet/retry");
});
