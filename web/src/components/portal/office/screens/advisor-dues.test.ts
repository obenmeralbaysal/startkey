import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  DUES_DEFAULTS, DUES_FAB_BOTTOM_PX, currentPeriodIstanbul, duesQuery, parseDuesAmount, periodLabelTr, shiftPeriod,
} from "../../../../lib/advisor-dues.ts";
import { reportTabFromView, tabSwitchQuery } from "../../../../lib/report-tabs.ts";

const src = readFileSync(path.resolve(import.meta.dirname, "advisor-dues.tsx"), "utf8");
const tabs = readFileSync(path.resolve(import.meta.dirname, "reports.tsx"), "utf8");

test("dönem kaydırma, etiket ve İstanbul ayı", () => {
  assert.equal(shiftPeriod("2026-01", -1), "2025-12");
  assert.equal(shiftPeriod("2026-12", 1), "2027-01");
  assert.equal(periodLabelTr("2026-12"), "Aralık 2026");
  assert.equal(currentPeriodIstanbul(new Date("2026-12-31T22:30:00Z")), "2027-01");
});

test("sorgu yalnız dolu filtreleri taşır", () => {
  assert.equal(duesQuery({ ...DUES_DEFAULTS, period: "2026-12" }), "period=2026-12");
  assert.equal(duesQuery({ ...DUES_DEFAULTS, period: "2026-12", layout: "year", year: "2025", status: "paid", include_left: "1", q: "ayşe" }), "period=2026-12&year=2025&status=paid&include_left=1&q=ay%C5%9Fe");
});

test("tutar ayrıştırma", () => {
  assert.equal(parseDuesAmount("1.500,50"), 1500.5);
  assert.equal(parseDuesAmount("abc"), null);
});

test("5. sekme «Danışman Aidatı» Gider Defteri'nin sağında, view=advisor-dues", () => {
  assert.equal(reportTabFromView("advisor-dues"), "advisor-dues");
  assert.equal(tabSwitchQuery("advisor-dues"), "view=advisor-dues");
  assert.equal(reportTabFromView("expenses"), "expenses");
  assert.equal(reportTabFromView(null), "closings");
  const expenses = tabs.indexOf(">Gider Defteri</button>");
  const dues = tabs.indexOf(">Danışman Aidatı</button>");
  assert.ok(expenses > 0 && dues > expenses);
});

test("tüm modal, çekmece, onay, mobil filtre ve FAB document.body portalında ve SSR korumalı", () => {
  assert.ok(src.includes('typeof document === "undefined"'));
  assert.ok(src.includes("createPortal("));
  const overlays = ["ad-modal-bg", "ad-drawer-bg", "ad-sheet-bg", "ad-fab", "ad-toast"];
  for (const cls of overlays) {
    assert.ok(src.includes(cls), cls);
  }
  // Portal bileşeni dışındaki hiçbir yerde overlay doğrudan render edilmez: her overlay <Portal> içinde.
  const portalBlocks = src.split("<Portal>").length - 1;
  assert.ok(portalBlocks >= 9, "portal sayısı: " + portalBlocks);
  assert.match(src, /z-index:1000/);
  assert.match(src, /z-index:1002/);
});

test("mobil FAB nav.glass-tabbar üstünde kalır (bottom 80px)", () => {
  assert.match(src, /\.ad-fab\{[^}]*bottom:80px/);
  assert.ok(DUES_FAB_BOTTOM_PX >= 80);
});

test("tahsilat penceresi FIFO varsayılan ve «Seçili döneme yaz» seçeneği içerir", () => {
  assert.ok(src.includes('useState<"fifo" | "period">("fifo")'));
  assert.ok(src.includes("En eski borçtan başla (önerilen)"));
  assert.ok(src.includes("Seçili döneme yaz"));
});

test("veri yalnız Reonix geçidinden okunur", () => {
  assert.ok(src.includes('officeCall("reports/advisor-dues'));
  assert.ok(src.includes("/api/v1/portal/office/reports/advisor-dues/export?"));
  assert.ok(!/localStorage\.setItem\([^)]*rows/.test(src));
});

