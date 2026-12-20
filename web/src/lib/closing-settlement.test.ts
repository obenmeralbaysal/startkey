import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { settlementMoney, settlementQuery } from "./closing-settlement.ts";
import { officeSettingsBody, readOfficeSettings } from "./office-settings.ts";

const screen = readFileSync(new URL("../components/portal/office/screens/closing-settlement.tsx", import.meta.url), "utf8");
const reports = readFileSync(new URL("../components/portal/office/screens/reports.tsx", import.meta.url), "utf8");
const settingsForm = readFileSync(new URL("../components/portal/office/office-settings-form.tsx", import.meta.url), "utf8");

test("settlement query keeps filters and sort, drops paging for Excel", () => {
  const f = { period: "custom", from: "2026-12-01", to: "2026-12-31", agent_id: "5", deal_type: "rent", coop_mode: "external", invoice: "partial", adjustment: "adjusted", result: "all", source: "", sort: "office_share", dir: "asc", page: "3" };
  const list = new URLSearchParams(settlementQuery(f, true));
  assert.equal(list.get("page"), "3");
  assert.equal(list.get("per_page"), "50");
  const excel = new URLSearchParams(settlementQuery(f, false));
  assert.equal(excel.get("page"), null);
  assert.equal(excel.get("deal_type"), "rent");
  assert.equal(excel.get("coop_mode"), "external");
  assert.equal(excel.get("invoice"), "partial");
  assert.equal(excel.get("adjustment"), "adjusted");
  assert.equal(excel.get("result"), "all");
  assert.equal(excel.get("sort"), "office_share");
  assert.equal(excel.get("dir"), "asc");
  assert.equal(excel.get("agent_id"), "5");
});

test("period all is sent explicitly and money uses Turkish format", () => {
  const q = new URLSearchParams(settlementQuery({ period: "all", from: "", to: "", sort: "date", dir: "desc" }, false));
  assert.equal(q.get("period"), "all");
  assert.equal(settlementMoney(1234567.891), "1.234.567,89 ₺");
  assert.equal(settlementMoney(null), "—");
});

test("screen shows six KPI cards, cooperation columns and no referral column", () => {
  for (const label of ["İşlem adedi", "Danışman hakedişi", "Ofis payı", "Faturalı hizmet bedeli", "Faturasız hizmet bedeli", "İşbirliği", "Harici Paylaşım Oranı", "Harici"]) {
    assert.ok(screen.includes(label), label);
  }
  assert.ok(!/referral/i.test(screen));
  assert.ok(screen.includes("Hizmet bedeli (faturalı)"));
  assert.ok(screen.includes("seeNon ? <th>Faturasız Hizmet Bedeli</th>"));
});

test("drawer has required reason, revert and history; mobile card view exists", () => {
  for (const label of ["Gerekçe (zorunlu)", "Gerekçe en az 10 karakter olmalı.", "Otomatiğe dön", "Düzeltme geçmişi", "Değişiklikler kaydedilmedi. Çıkılsın mı?", "Bu kayıt siz açtıktan sonra değişti. Yenileyip tekrar deneyin."]) {
    assert.ok(screen.includes(label), label);
  }
  assert.ok(screen.includes("sk-settlement-mobile"));
  assert.ok(screen.includes("reports/closings-settlements/export?"));
  assert.ok(reports.includes("ClosingSettlementReport"));
  assert.ok(reports.includes("<ReportRows />"));
});

test("office settings expose financial reports toggle for owner only", () => {
  const view = readOfficeSettings({ data: { rules: { managers_can_view_financial_reports: true } } });
  assert.equal(view.rules.managers_can_view_financial_reports, true);
  const profile = { name: "A", phone: "", address: "B", sahibinden_store_url: "", ttbs_no: "12345" };
  const rules = { require_owner_approval: false, requires_closing_verification: false, managers_can_view_earnings: false, managers_can_view_financial_reports: true };
  assert.equal(officeSettingsBody(profile, rules, true).rules.managers_can_view_financial_reports, true);
  assert.equal("managers_can_view_financial_reports" in officeSettingsBody(profile, rules).rules, false);
  assert.ok(settingsForm.includes('role === "owner" ? ('));
  assert.ok(settingsForm.includes("Yöneticiler Finansal Raporları Görebilir"));
});
