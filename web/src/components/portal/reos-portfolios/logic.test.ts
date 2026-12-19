import assert from "node:assert/strict";
import test from "node:test";

import { buildXlsxSheets } from "../../../lib/xlsx.ts";
import {
  CONTRACT_TABS,
  contractQuery,
  contractTab,
  createdPortfolioId,
  listedBadge,
  mapQuery,
  officeCanEditSettings,
  officeCanImport,
  portfolioExportName,
  portfolioQuery,
  previewSummary,
  sortPreviewRows,
  staleBadge,
  templateSheets,
  activeFilterCount,
  activeFilterLabel,
  contractPanelDefaults,
  contractTypeLabel,
  CONSULTANT_SEARCH_MIN,
  CONTRACT_ROW_CHIPS,
  CONTRACT_TYPE_CHIPS,
  consultantPageContinues,
  filterConsultantChoices,
  filteredEmptyMessage,
  formatDisplayDate,
  hqConsultantQuery,
  HQ_CONSULTANT_PER_PAGE,
  importStatusLabel,
  listPanelDefaults,
  mapCapNote,
  mergeConsultantChoices,
  readHqConsultantPage,
  panelStorageKey,
  PORTFOLIO_EXPORT_COLUMNS,
  portfolioExportRow,
  portfolioStatusLabel,
  settingsSourceLabel,
  truncationNotice,
  unprefixedFilters,
  visibleTabs,
  CONTRACT_URL_ALIAS,
  PANEL_PREFIX,
  type TemplateColumn,
} from "./logic.ts";

const columns: TemplateColumn[] = [
  { key: "title", label: "Başlık*", required: true, options: null, note: "" },
  { key: "category_root", label: "Portföy Tipi*", required: true, options: ["Arsa", "Konut", "Ticari", "Turistik Tesis"], note: "" },
  { key: "contract_type", label: "Sözleşme Türü", required: false, options: ["Genel Yetki", "Tek Yetki"], note: "" },
];

test("eids filters stay on the portfolio query and the export row", () => {
  const params = new URLSearchParams(portfolioQuery({
    eids_authorized: "1",
    eids_expiring: "1",
    eids_expires_before: "2026-12-31",
    eids_expires_after: "2026-12-01",
    evil: "1",
  }));
  assert.equal(params.get("eids_authorized"), "1");
  assert.equal(params.get("eids_expiring"), "1");
  assert.equal(params.get("eids_expires_before"), "2026-12-31");
  assert.equal(params.get("eids_expires_after"), "2026-12-01");
  assert.equal(params.has("evil"), false);
  assert.equal(listPanelDefaults("liste").l_eids_expiring, "");
  assert.equal(listPanelDefaults("harita").h_eids_expires_after, "");
  assert.equal(listPanelDefaults("pasife-cekilenler").p_eids_authorized, "");
  const labels = PORTFOLIO_EXPORT_COLUMNS.map((column) => column.label);
  assert.equal(labels.includes("Yetkinin Biteceği Tarih"), true);
  assert.equal(labels.includes("EİDS Yetkilendirilmesi"), true);
  const exported = portfolioExportRow({
    id: 4,
    eids_authorized: true,
    eids_expiry_warning: true,
    eids_days_left: 6,
    eids_expires_at: "2026-12-09",
  });
  assert.equal(exported.eids_authorized_label, "Evet");
  assert.equal(exported.eids_expires_label, "09.12.2026");
  assert.equal(exported.eids_expiry_state, "Yetki 6 gün sonra bitiyor");
});

test("portfolio query keeps contract keys and drops empty or unknown ones", () => {
  const query = portfolioQuery({
    q: " daire ",
    status: "active",
    city_id: "",
    page: "2",
    notes: "secret",
    evil: "1",
  });
  const params = new URLSearchParams(query);
  assert.equal(params.get("q"), "daire");
  assert.equal(params.get("status"), "active");
  assert.equal(params.get("page"), "2");
  assert.equal(params.has("city_id"), false);
  assert.equal(params.has("notes"), false);
  assert.equal(params.has("evil"), false);
  assert.equal([...params.keys()].every((key) => key !== "notes"), true);
});

test("map query drops paging and adds limit", () => {
  const params = new URLSearchParams(mapQuery({ q: "arsa", page: "3", per_page: "25", export: "1" }, { limit: "200", stale: "1" }));
  assert.equal(params.get("q"), "arsa");
  assert.equal(params.get("limit"), "200");
  assert.equal(params.get("stale"), "1");
  assert.equal(params.has("page"), false);
  assert.equal(params.has("per_page"), false);
  assert.equal(params.has("export"), false);
});

test("template workbook has an empty data sheet and an explanations sheet", () => {
  const sheets = templateSheets(columns);
  assert.equal(sheets[0]?.name, "Portföyler");
  assert.deepEqual(sheets[0]?.columns.map((column) => column.label), ["Başlık*", "Portföy Tipi*", "Sözleşme Türü"]);
  assert.equal(sheets[0]?.rows.length, 0);
  assert.equal(sheets[1]?.name, "Açıklamalar");
  assert.equal(sheets[1]?.rows[2]?.options, "Genel Yetki, Tek Yetki");
  const bytes = buildXlsxSheets(sheets);
  const text = new TextDecoder().decode(bytes);
  assert.equal(text.includes("Başlık*"), true);
  assert.equal(text.includes("Açıklamalar"), true);
  assert.equal(text.includes("Genel Yetki, Tek Yetki"), true);
  assert.equal(text.split("<row r=\"2\">").length - 1, 1);
});

test("preview summary counts rows and errors sort first", () => {
  const rows = sortPreviewRows([
    { row: 4, ok: true },
    { row: 2, ok: false },
    { row: 5, ok: false },
    { row: 3, ok: true },
  ]);
  assert.deepEqual(rows.map((row) => row.row), [2, 5, 3, 4]);
  assert.equal(previewSummary(rows).text, "2 satır geçerli, 2 satır hatalı");
});

test("stale badges and contract tabs", () => {
  assert.equal(listedBadge(12), "12 gündür yayında");
  assert.equal(staleBadge(40), "40 gündür güncellenmedi");
  assert.equal(contractTab("owner_rent").party, "owner");
  assert.equal(contractTab("owner_rent").transaction_type, "rent");
  assert.equal(contractTab("sale").party, "customer");
  assert.equal(contractTab("unknown").id, "owner_sale");
  assert.equal(CONTRACT_TABS.map((tab) => tab.id).join(","), "owner_sale,owner_rent,sale,rent");
  const params = new URLSearchParams(contractQuery({ tab: "sale", q: "", wet_signed: "1", secret: "x" }));
  assert.equal(params.get("tab"), "sale");
  assert.equal(params.get("wet_signed"), "1");
  assert.equal(params.has("secret"), false);
});

test("export file name and office gates", () => {
  assert.equal(portfolioExportName(new Date(2026, 11, 3)), "portfoy-listesi-20261203.xlsx");
  assert.equal(officeCanImport("agent"), false);
  assert.equal(officeCanImport("owner"), true);
  assert.equal(officeCanEditSettings("agent"), false);
  assert.equal(officeCanEditSettings("broker"), true);
  assert.equal(officeCanEditSettings("office_manager"), true);
  assert.deepEqual(visibleTabs("office", "agent").map((tab) => tab.id), ["liste", "harita", "sozlesmeler", "guncel-olmayanlar", "pasife-cekilenler"]);
  assert.equal(visibleTabs("hq", "agent").some((tab) => tab.id === "excel"), true);
  assert.deepEqual(visibleTabs("hq", "franchise_staff", "read").map((tab) => tab.id), ["liste", "harita", "sozlesmeler", "guncel-olmayanlar", "pasife-cekilenler"]);
  assert.equal(visibleTabs("hq", "franchise_admin", "write").some((tab) => tab.id === "excel"), true);
  assert.equal(visibleTabs("hq", "franchise_admin", "write").some((tab) => tab.id === "ayarlar"), true);
  assert.equal(visibleTabs("hq", "franchise_admin", "read").some((tab) => tab.id === "excel"), false);
  assert.equal(visibleTabs("hq", "franchise_admin", "read").some((tab) => tab.id === "ayarlar"), false);
  assert.equal(createdPortfolioId({ data: { id: 15 } }), "15");
  assert.equal(createdPortfolioId({ data: { portfolio: { id: 9 } } }), "9");
});

test("panel filters use separate url names and storage keys", () => {
  const list = listPanelDefaults("liste");
  const map = listPanelDefaults("harita");
  const stale = listPanelDefaults("guncel-olmayanlar");
  const passed = listPanelDefaults("pasife-cekilenler");
  const contracts = contractPanelDefaults();
  assert.equal(list.l_q, "");
  assert.equal(map.h_office_id, "");
  assert.equal(stale.s_user_id, "");
  assert.equal(passed.p_page, "");
  assert.equal("q" in list, false);
  assert.equal("tab" in contracts, false);
  assert.equal(contracts.ctab, "owner_sale");
  assert.equal(contracts.c_q, "");
  assert.equal(contracts.c_office_id, "");
  assert.equal(contracts.c_user_id, "");
  assert.equal(contracts.c_page, "");
  const keys = (["liste", "harita", "sozlesmeler", "guncel-olmayanlar", "pasife-cekilenler"] as const).map((panel) => panelStorageKey("hq", panel));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys[0], "reos-portfolios-hq-liste");
  const params = new URLSearchParams(contractQuery(unprefixedFilters(PANEL_PREFIX.sozlesmeler, {
    ctab: "sale",
    c_q: "ada",
    c_page: "2",
    c_office_id: "4",
  }, CONTRACT_URL_ALIAS)));
  assert.equal(params.get("tab"), "sale");
  assert.equal(params.get("q"), "ada");
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("office_id"), "4");
  assert.equal(params.has("ctab"), false);
  assert.equal(params.has("c_q"), false);
  const listParams = new URLSearchParams(unprefixedFilters(PANEL_PREFIX.liste, { ...list, l_q: "arsa", l_page: "3" }));
  assert.equal(listParams.get("q"), "arsa");
  assert.equal(listParams.has("l_q"), false);
  assert.equal(Object.keys(list).some((key) => key.startsWith(PANEL_PREFIX.harita)), false);
  assert.equal("l_country_id" in list, false);
  assert.equal(listParams.has("country_id"), false);
});

test("contract_type=none stays in the query string", () => {
  assert.equal(contractTypeLabel(""), "Belirtilmemiş");
  assert.equal(contractTypeLabel("exclusive"), "Tek Yetki");
  assert.equal(contractTypeLabel("general"), "Genel Yetki");
  const list = new URLSearchParams(portfolioQuery({ contract_type: "none", q: "a", country_id: "90" }));
  assert.equal(list.get("contract_type"), "none");
  assert.equal(list.get("q"), "a");
  assert.equal(list.has("country_id"), false);
  const contracts = new URLSearchParams(contractQuery({ contract_type: "none", tab: "sale" }));
  assert.equal(contracts.get("contract_type"), "none");
  assert.equal(CONTRACT_TYPE_CHIPS.some((item) => item.id === "none"), true);
  assert.equal(CONTRACT_ROW_CHIPS.some((item) => item.id === "none"), false);
});

test("hq consultant pages walk until the last page and can be filtered", () => {
  const params = new URLSearchParams(hqConsultantQuery(2, "10"));
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("per_page"), String(HQ_CONSULTANT_PER_PAGE));
  assert.equal(params.get("office_id"), "10");
  const first = readHqConsultantPage({
    data: [
      { id: 1, name: "Ada Yılmaz" },
      { id: 2, first_name: "Mert", last_name: "Demir" },
      { id: 3, name: "" },
    ],
    pagination: { current_page: 1, total_pages: 2, per_page: HQ_CONSULTANT_PER_PAGE },
  });
  assert.equal(first.last, 2);
  assert.equal(first.count, 3);
  assert.equal(consultantPageContinues(1, first.last, first.count, HQ_CONSULTANT_PER_PAGE), true);
  const second = readHqConsultantPage({
    data: [{ id: 2, name: "Mert Demir" }, { user_id: 4, name: "Ece Kaya" }],
    pagination: { current_page: 2, total_pages: 2 },
  });
  assert.equal(consultantPageContinues(2, second.last, second.count, HQ_CONSULTANT_PER_PAGE), false);
  const merged = mergeConsultantChoices([first.choices, second.choices]);
  assert.deepEqual(merged.map((item) => item.id), ["1", "2", "4"]);
  const many = Array.from({ length: CONSULTANT_SEARCH_MIN }, (_, index) => ({ id: String(index + 1), name: `Kişi ${index + 1}` }));
  assert.equal(filterConsultantChoices(many, "kişi 2").length, 1);
  assert.equal(filterConsultantChoices(many, "  ").length, CONSULTANT_SEARCH_MIN);
});

test("turkish status, dates, truncation, and active filter count", () => {
  assert.equal(portfolioStatusLabel("active"), "Aktif");
  assert.equal(portfolioStatusLabel("passive"), "Pasif");
  assert.equal(importStatusLabel("previewed"), "Önizlendi");
  assert.equal(importStatusLabel("applied"), "Uygulandı");
  assert.equal(importStatusLabel("rolled_back"), "Geri alındı");
  assert.equal(settingsSourceLabel("network"), "Ağ ayarı");
  assert.equal(settingsSourceLabel("office"), "Ofis ayarı");
  assert.equal(settingsSourceLabel("default"), "Varsayılan");
  assert.equal(settingsSourceLabel("office") === "office", false);
  assert.equal(formatDisplayDate("2026-12-03"), "03.12.2026");
  assert.equal(formatDisplayDate("2026-12-03T10:00:00"), "03.12.2026");
  assert.equal(formatDisplayDate("03.12.2026"), "03.12.2026");
  assert.equal(truncationNotice({ meta: { truncated: true } }), "İlk 5000 kayıt aktarıldı. Süzgeci daraltıp tekrar deneyin.");
  assert.equal(truncationNotice({ meta: { truncated: true, cap: 250 } }), "İlk 250 kayıt aktarıldı. Süzgeci daraltıp tekrar deneyin.");
  assert.equal(truncationNotice({ meta: { truncated: false } }), "");
  assert.equal(mapCapNote({ meta: { capped: true, limit: 200 } }, 12), "Son 200 portföy gösteriliyor");
  const defaults = listPanelDefaults("guncel-olmayanlar");
  assert.equal(activeFilterCount({ ...defaults, s_q: "kadıköy", s_office_id: "4" }, defaults), 2);
  assert.equal(activeFilterCount({ ...defaults, s_page: "3" }, defaults), 0);
  assert.equal(activeFilterLabel(2), "2 süzgeç etkin · Temizle");
  assert.equal(filteredEmptyMessage(2, "Güncel olmayan portföy yok."), "Süzgece uyan kayıt yok. Temizle");
  assert.equal(filteredEmptyMessage(0, "Güncel olmayan portföy yok."), "Güncel olmayan portföy yok.");
});
