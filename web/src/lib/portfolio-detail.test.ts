import assert from "node:assert/strict";
import { test } from "node:test";

import {
  activityText,
  attributeGroups,
  attributeText,
  basicFacts,
  complianceDocuments,
  contractDocuments,
  dateText,
  detailEditable,
  detailMedia,
  detailHighlights,
  detailAttributeGroups,
  missingClosingDocuments,
  detailPin,
  directionsUrl,
  editBody,
  editIssues,
  editValues,
  externalListings,
  externalListingsBody,
  highlightFacts,
  mapSearchUrl,
  matchMeta,
  matchTitle,
  missingStageText,
  moneyText,
  priceNumber,
} from "./portfolio-detail.ts";

const plain = (value: string) => value.replace(/\s/g, " ");

const ROW = {
  id: 101, title: "Moda daire", type: "sale", status: "active", price: "4250000.00", currency: "USD",
  contact_id: 11, city_id: 34, district_id: 21, neighborhood_id: 5, complex_id: null, address_detail: "Moda Cad. 3",
  latitude: "40.98", longitude: "29.02", description: "Ferah", eids_hidden: false, eids_status: "approved", eids_code: "E1",
};

test("fiyat kendi para birimiyle yazilir", () => {
  assert.match(plain(moneyText("4250000.00", "USD")), /\$4\.250\.000/);
  assert.match(plain(moneyText(100, "TL")), /₺100/);
  assert.equal(moneyText(null, "TRY"), "");
});

test("tarih Istanbul saatine cevrilir, yalniz tarih kaymaz", () => {
  assert.equal(dateText("2026-12-24"), "24.12.2026");
  assert.equal(dateText("2026-12-24T22:30:00Z"), "25.12.2026");
  assert.equal(dateText("bozuk"), "");
});

test("ozellik degerleri Turkce yazilir ve bagli alanlar gruplanir", () => {
  assert.equal(attributeText('["Klima","Kombi"]', "multi"), "Klima, Kombi");
  assert.equal(attributeText("1", "boolean"), "Evet");
  assert.equal(attributeText("", "text"), null);
  const attributes = [
    { definition_id: 1, value: "3+1", definition: { id: 1, label: "Oda sayısı" } },
    { definition_id: 2, value: "true", definition: { id: 2, label: "Site içinde", input_type: "boolean" } },
    { definition_id: 3, value: "900", definition: { id: 3, label: "Aidat", parent_id: 2 } },
    { definition_id: 4, value: "120", definition: { id: 4, label: "Brüt metrekare" } },
  ];
  assert.deepEqual(attributeGroups(attributes).map((group) => [group.title, group.items.map((item) => item.label)]), [
    ["Genel özellikler", ["Oda sayısı", "Brüt metrekare"]],
    ["Site içinde", ["Aidat"]],
  ]);
  assert.deepEqual(highlightFacts(attributes).map((item) => item.value), ["3+1", "120 m²"]);
});

test("gizli EIDS bilgisi listelenmez", () => {
  assert.ok(basicFacts(ROW).some((item) => item.id === "eids-code"));
  assert.ok(!basicFacts({ ...ROW, eids_hidden: true }).some((item) => item.id.startsWith("eids")));
});

test("eksik alanlar adlariyla yazilir", () => {
  assert.equal(missingStageText({ completeness: { is_ready: false, next_stage: "active", missing_labels: ["Tapu", "Fiyat"] } }), "Aktife almak için eksikler: Tapu, Fiyat.");
  assert.equal(missingStageText({ completeness: { is_ready: true, next_stage: "active", missing_labels: [] } }), "");
});

test("harita baglantisi pin yoksa adresi arar", () => {
  assert.equal(detailPin({ latitude: 0, longitude: 0 }), null);
  assert.match(directionsUrl(ROW), /destination=40\.98%2C29\.02/);
  assert.equal(directionsUrl({ address_detail: "Moda" }), "");
  assert.match(mapSearchUrl({ address_detail: "Moda Cad.", province: "İstanbul" }), /query=Moda%20Cad/);
  assert.equal(mapSearchUrl({}), "");
});

test("gecmis satiri cumle olur", () => {
  assert.match(plain(activityText({ event_type: "price_change", old_value: 100, new_value: 200 })), /Fiyat değişti: ₺100 → ₺200/);
  assert.equal(activityText({ event_type: "status_change", old_value: "prospect", new_value: "active" }), "Durum değişti: Potansiyel → Aktif");
  assert.equal(activityText({ event_type: "attribute_mutation", definition_id: 4, old_value: null, new_value: "120" }, "TRY", new Map([["4", "Metrekare"]])), "Metrekare güncellendi: boş → 120");
});

test("gizli talepte kisi adi yazilmaz", () => {
  const row = { id: 9, is_masked: true, contact: { first_name: "Ayşe" }, title: "Kadıköy 3+1" };
  assert.equal(matchTitle(row), "Kadıköy 3+1");
  assert.match(plain(matchMeta({ locations: [{ district_name: "Kadıköy" }], max_price: 500 })), /Kadıköy · en çok ₺500/);
});

test("evrak yalniz surum varsa indirilir", () => {
  const rules = [
    { rule: { id: 1, label: "Tapu", input_type: "file" }, item: { status: "approved", file_path: "x" }, file_versions: [{ id: 7, version: 2, is_current: true }] },
    { rule: { id: 2, label: "Kimlik", input_type: "file" }, item: { status: "pending", file_path: "x" } },
    { rule: { id: 3, label: "Boş", input_type: "file" }, item: null },
  ];
  const list = complianceDocuments({ data: { rules } }, "101");
  assert.deepEqual(list.map((item) => item.path), ["portfolios/101/compliance-file-versions/7/download", ""]);
  assert.equal(contractDocuments({ data: [{ id: 4, version: 1, file_paths: ["a", "b"], is_active: true }] }, "101")[1].path, "portfolios/101/contracts/4/download?index=1");
});

test("ilan numaralari kaydedilirken diger platformlar korunur", () => {
  const current = externalListings({ external_listings: [{ platform: "other", label: "Özel site", listing_number: "77" }, { platform: "zingat", listing_number: "5" }] });
  assert.deepEqual(externalListingsBody(current, { sahibinden: " 123 ", zingat: "" }), {
    listings: [{ platform: "sahibinden", listing_number: "123" }, { platform: "other", label: "Özel site", listing_number: "77" }],
  });
});

test("duzenleme yalniz degisen alani gonderir", () => {
  const before = editValues(ROW);
  assert.deepEqual(editBody(before, before), {});
  assert.deepEqual(editBody({ ...before, price: "4.500.000", address: "" }, before), { price: 4500000, address_detail: null });
  assert.deepEqual(editBody({ ...before, latitude: "", longitude: "" }, before), { latitude: null, longitude: null });
  assert.deepEqual(editIssues({ ...before, title: " ", price: "0", districtId: "", neighborhoodId: "" }, before).map((item) => item.label), ["Başlık", "Fiyat", "İlçe", "Mahalle"]);
  assert.equal(priceNumber("4.250.000,50"), 4250000.5);
});

test("kapali veya onay bekleyen portfoy duzenlenmez", () => {
  assert.equal(detailEditable(ROW, true), true);
  assert.equal(detailEditable(ROW, false), false);
  assert.equal(detailEditable({ ...ROW, status: "closed" }, true), false);
  assert.equal(detailEditable({ ...ROW, status: "pending_closing_approval" }, true), false);
});

test("gorseller sirali gelir, adresi olmayan atlanir", () => {
  assert.deepEqual(detailMedia([{ id: 1, url: "b", sort_order: 2 }, { id: 2, url: "a", sort_order: 1, type: "video" }, { id: 3 }]).map((item) => [item.id, item.kind]), [["2", "video"], ["1", "image"]]);
});

test("katalogdan gelen özellikler öne çıkanlarda ve özelliklerde görünür", () => {
  const row = { attributes: [], catalogue_details: { specs: [{ label: "Oda Sayısı", value: "3+1" }, { label: "Brüt m²", value: "140" }, { label: "Bina Yaşı", value: "21-25" }], featureGroups: [{ heading: "Cephe", items: ["Batı", "Güney"] }, { heading: "İç Özellikler", items: ["Balkon"] }] } };
  assert.deepEqual(detailHighlights(row).map((item) => [item.id, item.value]), [["room", "3+1"], ["size", "140 m²"], ["age", "21-25"], ["facade", "Batı, Güney"]]);
  const groups = detailAttributeGroups(row);
  assert.deepEqual(groups.map((group) => group.title), ["Genel özellikler", "Cephe", "İç Özellikler"]);
  assert.equal(groups[0].items.length, 3);
});

test("kapanış için eksik zorunlu evraklar adlarıyla döner", () => {
  const payload = { data: { rules: [
    { rule: { id: 5, label: "Aracılık Sözleşmesi", is_required: true, is_active: true }, item: null },
    { rule: { id: 6, label: "Tapu Fotokopisi", is_required: true, is_active: true }, item: { status: "approved", file_path: "x" } },
    { rule: { id: 7, label: "Alıcı Kimliği", is_required: true, is_active: true }, item: { status: "rejected", file_path: "y" } },
    { rule: { id: 9, label: "Fatura / Belge No", is_required: false, is_active: true }, item: null },
  ] } };
  assert.deepEqual(missingClosingDocuments(payload), ["Aracılık Sözleşmesi", "Alıcı Kimliği"]);
});
