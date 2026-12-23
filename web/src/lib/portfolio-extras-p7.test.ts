import assert from "node:assert/strict";
import test from "node:test";

import {
  PRESENTATION_EMPTY_MESSAGE,
  PRESENTATION_MAX,
  PROJECT_FILTER_DEFAULTS,
  canEditAdditionalService,
  canWritePortfolioExtras,
  canWriteProject,
  formatRpaSummary,
  presentationBody,
  presentationFileName,
  presentationLimitMessage,
  projectsPath,
  readShowcaseRows,
  readShowcaseUrl,
  servicesExportFileName,
  templateTaskTitle,
  togglePortfolioSelection,
} from "./portfolio-extras-p7.ts";

const day = new Date(2026, 11, 4);

test("presentation selection stops at 10 and names the limit", () => {
  let selected: string[] = [];
  for (let index = 1; index <= PRESENTATION_MAX; index += 1) {
    const next = togglePortfolioSelection(selected, String(index));
    assert.equal(next.notice, "");
    selected = next.selected;
  }
  assert.equal(selected.length, 10);
  const blocked = togglePortfolioSelection(selected, "11");
  assert.deepEqual(blocked.selected, selected);
  assert.equal(blocked.notice, "Sunuma en fazla 10 portföy eklenebilir. Seçili: 10.");
  assert.equal(blocked.notice, presentationLimitMessage(10));
  const removed = togglePortfolioSelection(blocked.selected, "3");
  assert.equal(removed.notice, "");
  assert.equal(removed.selected.includes("3"), false);
  assert.equal(removed.selected.length, 9);
  const empty = presentationBody([]);
  assert.equal("error" in empty ? empty.error : "", PRESENTATION_EMPTY_MESSAGE);
  assert.deepEqual(presentationBody(["2", "4"]), { portfolio_ids: [2, 4] });
  const tooMany = presentationBody(Array.from({ length: 11 }, (_, index) => String(index + 1)));
  assert.equal("error" in tooMany ? tooMany.error : "", presentationLimitMessage(11));
});

test("presentation and service file names use the day stamp", () => {
  assert.equal(presentationFileName("pdf", day), "sunum-20261204.pdf");
  assert.equal(presentationFileName("zip", day), "sunum-20261204.zip");
  assert.equal(servicesExportFileName(day), "ek-hizmetler-20261204.xlsx");
});

test("RPA summary formats average, min, max and the gap to the portfolio price", () => {
  assert.equal(formatRpaSummary({
    count: 3,
    avgPrice: 1250000,
    minPrice: 900000,
    maxPrice: 1800000,
    avgPricePerM2: 25000,
    ownPrice: 1100000,
    ownPricePerM2: 22000,
  }), "3 ilan · Ortalama 1.250.000 · En düşük 900.000 · En yüksek 1.800.000 · Ortalama m² 25.000 · Kendi fiyat 1.100.000 · Kendi m² fiyatı 22.000 · Fark -150.000");
  assert.equal(formatRpaSummary({
    count: 0,
    avgPrice: null,
    minPrice: null,
    maxPrice: null,
    avgPricePerM2: null,
    ownPrice: null,
    ownPricePerM2: null,
  }), "0 ilan · Ortalama yok · En düşük yok · En yüksek yok · Ortalama m² yok · Kendi fiyat yok · Kendi m² fiyatı yok");
});

test("template titles keep a single quantity suffix", () => {
  assert.equal(templateTaskTitle("Müşteri Görüşmesi", 10), "Müşteri Görüşmesi (10 adet)");
  assert.equal(templateTaskTitle("Afiş Asma", 1), "Afiş Asma");
  assert.equal(templateTaskTitle("Portföy Sunumu (5 adet)", 5), "Portföy Sunumu (5 adet)");
  assert.equal(templateTaskTitle("  E-Posta Gönderim ", 0), "E-Posta Gönderim");
});

test("write access is yönetici, franchise admin, and super admin", () => {
  assert.equal(canWritePortfolioExtras("owner"), true);
  assert.equal(canWritePortfolioExtras("manager"), true);
  assert.equal(canWritePortfolioExtras("office_manager"), true);
  assert.equal(canWritePortfolioExtras("franchise_admin"), true);
  assert.equal(canWritePortfolioExtras("broker"), true);
  assert.equal(canWritePortfolioExtras("agent"), false);
  assert.equal(canWritePortfolioExtras("agent", true), true);
  assert.equal(canWriteProject("agent", false, "7", 7, false), false);
  assert.equal(canWriteProject("owner", false, "7", 7, false), true);
  assert.equal(canWriteProject("owner", false, "8", 7, true), false);
  assert.equal(canWriteProject("manager", false, "7", 7, true), true);
  assert.equal(canEditAdditionalService("agent", false, 4, "4", ""), true);
  assert.equal(canEditAdditionalService("agent", false, 4, "9", "4"), true);
  assert.equal(canEditAdditionalService("agent", false, 4, "9", "8"), false);
  assert.equal(canEditAdditionalService("owner", false, 4, "9", "8"), true);
});

test("project list path stays on portfolio-extras", () => {
  assert.equal(projectsPath(false, PROJECT_FILTER_DEFAULTS, 1), "portfolio-extras/projects?status=active&per_page=20");
  assert.equal(
    projectsPath(true, { ...PROJECT_FILTER_DEFAULTS, q: "Örnek", type: "konut", city_id: "34" }, 2),
    "portfolio-extras/projects/pool?q=%C3%96rnek&type=konut&status=active&city_id=34&page=2&per_page=20",
  );
});

test("TV presentation showcase rows map all portfolio statuses to Turkish labels", () => {
  const rows = readShowcaseRows({
    data: [
      { id: 1, title: "A", status: "prospect" },
      { id: 2, title: "B", status: "incomplete_data" },
      { id: 3, title: "C", status: "active" },
      { id: 4, title: "D", status: "closed" },
      { id: 5, title: "E", status: "draft" },
      { id: 6, title: "F", status: "pending_approval" },
      { id: 7, title: "G", status: "sold" },
      { id: 8, title: "H", status: "rented" },
    ],
  });
  assert.deepEqual(
    rows.map((r) => r.status),
    ["Aday", "Eksik Bilgi", "Aktif", "Kapalı", "Taslak", "Onay bekliyor", "Satıldı", "Kiralandı"],
  );
});

test("#3178 reads the relative share path rewritten by the portal proxy", () => {
  assert.equal(
    readShowcaseUrl({ status: "success", message: "Alıcı sunum linki oluşturuldu.", data: { url: "/portal/share/showcase/abc123", token: "abc123" } }),
    "/portal/share/showcase/abc123",
  );
  assert.equal(readShowcaseUrl({ data: { url: "https://example.test/p/s/abc123" } }), "https://example.test/p/s/abc123");
});
