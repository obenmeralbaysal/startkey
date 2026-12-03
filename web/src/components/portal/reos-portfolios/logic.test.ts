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
  visibleTabs,
  type TemplateColumn,
} from "./logic.ts";

const columns: TemplateColumn[] = [
  { key: "title", label: "Başlık*", required: true, options: null, note: "" },
  { key: "category_root", label: "Portföy Tipi*", required: true, options: ["Arsa", "Konut", "Ticari", "Turistik Tesis"], note: "" },
  { key: "contract_type", label: "Sözleşme Türü", required: false, options: ["Genel Yetki", "Tek Yetki"], note: "" },
];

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
  assert.equal(createdPortfolioId({ data: { id: 15 } }), "15");
  assert.equal(createdPortfolioId({ data: { portfolio: { id: 9 } } }), "9");
});
