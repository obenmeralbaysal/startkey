import assert from "node:assert/strict";
import test from "node:test";

import {
  ALL_CITIES_LABEL,
  clampPage,
  cleanReportFilters,
  defaultFilters,
  formatColumn,
  isReportSlug,
  readCities,
  readReport,
  REPORT_DEFS,
  reportErrorMessage,
  reportQuery,
} from "./desk-reports.ts";
import { totalsLabel } from "../components/portal/desk/reports/format.ts";

const JUNE = new Date("2026-06-15T21:30:00Z");

test("slug validation accepts the nine report slugs only", () => {
  for (const slug of ["ciro-islem", "kapama", "odeme", "huni", "hedef", "ofis-kullanim", "portfoy", "musteri", "talep"]) {
    assert.equal(isReportSlug(slug), true, slug);
  }
  assert.equal(isReportSlug("ciro_islem"), false);
  assert.equal(isReportSlug("KAPAMA"), false);
  assert.equal(isReportSlug("../kapama"), false);
  assert.equal(isReportSlug(""), false);
});

test("defaults are this year in Istanbul, all offices, and the current period for hedef", () => {
  const ciro = defaultFilters("ciro-islem", JUNE);
  assert.equal(ciro.date_from, "2026-01-01");
  assert.equal(ciro.date_to, "2026-06-16");
  assert.equal(ciro.office_id, "");
  assert.equal(ciro.portfolio_type, "");
  assert.equal(ciro.report_type, "office");
  assert.equal(defaultFilters("hedef", JUNE).period, "2026-06");
  assert.equal(defaultFilters("hedef", JUNE).office_id, "");
  assert.deepEqual(Object.keys(defaultFilters("ofis-kullanim", JUNE)).sort(), ["date_from", "date_to"]);
  assert.deepEqual(defaultFilters("nope"), {});
});

test("report query skips empty filters and keeps page", () => {
  assert.equal(
    reportQuery(
      { date_from: "2026-01-01", date_to: "2026-06-16", office_id: "", portfolio_type: "", report_type: "office" },
      { page: "2", per_page: "50" },
    ),
    "date_from=2026-01-01&date_to=2026-06-16&report_type=office&page=2&per_page=50",
  );
  assert.equal(reportQuery({ office_id: "", status: "" }), "");
});

test("page clamps into 1..last", () => {
  assert.equal(clampPage(0, 4), 1);
  assert.equal(clampPage(2, 4), 2);
  assert.equal(clampPage(9, 3), 3);
  assert.equal(clampPage(Number.NaN, 3), 1);
  assert.equal(clampPage(2, 0), 1);
});

test("column formatting uses lira, dd.mm.yyyy, and percent fractions", () => {
  assert.equal(formatColumn(1234.5, "money"), "₺1.234,50");
  assert.equal(formatColumn("2026-06-16T10:00:00", "date"), "16.06.2026");
  assert.equal(formatColumn(0.15, "percent"), "15,00%");
  assert.equal(formatColumn(0.125, "percent"), "12,50%");
  assert.equal(formatColumn(7, "number"), "7");
  assert.equal(formatColumn(null, "money"), "—");
  assert.equal(formatColumn("Ada", "text"), "Ada");
});

test("enumerated filters send the values Reonix accepts, with Tümü first", () => {
  const options = (slug: string, key: string) => {
    const field = REPORT_DEFS.find((item) => item.slug === slug)?.filters.find((item) => item.key === key);
    assert.equal(field?.control, "select", `${slug}.${key}`);
    assert.equal(field?.options?.[0]?.value, "");
    assert.equal(field?.options?.[0]?.label, "Tümü");
    return field?.options?.map((option) => option.value);
  };
  assert.deepEqual(options("kapama", "status"), ["", "success", "failure"]);
  assert.deepEqual(options("kapama", "closing_type"), ["", "own", "other"]);
  assert.equal(REPORT_DEFS.find((item) => item.slug === "kapama")?.filters.find((item) => item.key === "closing_type")?.options?.[1]?.label, "Kendi sattı/kiraladı");
  assert.deepEqual(options("portfoy", "status"), ["", "prospect", "active", "closed", "pending_activation_approval", "pending_closing_approval", "revisions_requested", "incomplete_data"]);
  assert.deepEqual(options("portfoy", "listing_type"), ["", "sale", "rent"]);
  assert.deepEqual(options("talep", "status"), ["", "active", "pending_closing_approval", "closed", "expired"]);
  assert.deepEqual(options("musteri", "stage"), ["", "buyer", "seller", "contractor", "tenant", "landlord", "portfolio_seeker", "other"]);
  assert.deepEqual(options("odeme", "type"), ["", "charge", "collection", "adjustment"]);
  assert.deepEqual(options("ciro-islem", "portfolio_type"), ["", "sale", "rent"]);
  const view = REPORT_DEFS.find((item) => item.slug === "ciro-islem")?.filters.find((item) => item.key === "report_type");
  assert.equal(view?.control, "select");
  assert.deepEqual(view?.options?.map((option) => option.value), ["office", "consultant"]);
  const city = REPORT_DEFS.find((item) => item.slug === "portfoy")?.filters.find((item) => item.key === "city_id");
  assert.equal(city?.control, "city");
  assert.equal(city && "options" in city ? city.options : undefined, undefined);
  assert.equal(ALL_CITIES_LABEL, "Tüm iller");
});

test("portfoy city_id is a city selector and only integer ids are queried", () => {
  const city = REPORT_DEFS.find((item) => item.slug === "portfoy")?.filters.find((item) => item.key === "city_id");
  assert.equal(city?.control, "city");
  assert.equal(city && "options" in city ? city.options : undefined, undefined);
  assert.equal(ALL_CITIES_LABEL, "Tüm iller");
  assert.equal(reportQuery({ date_from: "2026-01-01", city_id: "6" }), "date_from=2026-01-01&city_id=6");
  assert.equal(reportQuery({ city_id: "" }), "");
  assert.equal(reportQuery({ city_id: "Ankara" }), "");
  assert.equal(reportQuery({ city_id: "0" }), "");
  assert.equal(reportQuery({ city_id: "1.5" }), "");
  assert.deepEqual(cleanReportFilters({ city_id: "Ankara", status: "active" }), { city_id: "", status: "active" });
  assert.deepEqual(
    readCities({
      status: "ok",
      data: [
        { id: 6, name: "Ankara", plate_code: "06" },
        { id: "34", name: "İstanbul" },
        { id: 0, name: "Sıfır" },
        { id: 1.5, name: "Yarım" },
        { id: "Ankara", name: "Ankara" },
        { id: 7, name: "" },
        { name: "Adsız" },
        null,
      ],
    }),
    [
      { id: 6, name: "Ankara" },
      { id: 34, name: "İstanbul" },
    ],
  );
  assert.deepEqual(readCities(null), []);
});

test("readReport keeps totals null and report errors stay Turkish", () => {
  const table = readReport({
    data: {
      report: "huni",
      columns: [{ key: "stage", label: "Aşama", type: "text" }, { key: "count", label: "Adet", type: "nope" }],
      rows: [{ stage: "Aday", count: 3 }],
      totals: null,
      meta: { total: 3, page: 1, per_page: 50, last_page: 1 },
    },
  });
  assert.ok(table);
  assert.equal(table?.totals, null);
  assert.equal(table?.columns[1]?.type, "text");
  assert.equal(table?.rows.length, 1);
  assert.equal(readReport({ data: { columns: [], rows: "no" } }), null);
  assert.equal(reportErrorMessage(403, { message: "forbidden" }), "Bu işlem için yetkiniz yok.");
  assert.equal(reportErrorMessage(422, { message: "Tarih aralığı geçersiz." }), "Tarih aralığı geçersiz.");
  assert.equal(reportErrorMessage(404, {}), "Rapor bulunamadı.");
});

test("totals keys without a column get a Turkish label", () => {
  assert.equal(totalsLabel("office_count"), "Ofis Sayısı");
  assert.equal(totalsLabel("user_count"), "Kullanıcı");
  assert.equal(totalsLabel("count"), "Kayıt Sayısı");
  assert.equal(totalsLabel("user_count", "Kullanıcı"), "Kullanıcı");
  assert.equal(totalsLabel("turnover", "Ciro"), "Ciro");
});
