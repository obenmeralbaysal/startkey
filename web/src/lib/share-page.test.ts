import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ShareRecordView } from "./share-record.ts";
import {
  isShareAttributeList,
  shareAttributeLabel,
  shareDocumentTitle,
  shareFieldLabel,
  shareHidesKey,
  shareScalarText,
} from "./share-page.ts";

test("known share keys use the Turkish labels", () => {
  const labels: Record<string, string> = {
    office_name: "Ofis",
    has_phone: "Telefon var mı",
    contact_first_name: "İlgili kişi",
    portfolio: "Portföy",
    id: "No",
    title: "Başlık",
    description: "Açıklama",
    type: "İşlem türü",
    property_type: "Gayrimenkul tipi",
    price: "Fiyat",
    currency: "Para birimi",
    created_at: "Oluşturulma tarihi",
    expires_at: "Son geçerlilik",
    has_watermarked_media: "Filigranlı görsel",
    attributes: "Özellikler",
    agent: "Danışman",
    first_name: "Ad",
    last_name: "Soyad",
    name: "Ad",
    phone: "Telefon",
    initials: "Baş harfler",
    whatsapp_url: "WhatsApp",
    photo_url: "Fotoğraf",
    is_expired: "Süresi doldu",
    is_used: "Kullanıldı",
    single_use: "Tek kullanımlık",
    remaining_hours: "Kalan süre (saat)",
    portfolio_title: "Portföy başlığı",
    province: "İl",
    district: "İlçe",
    neighborhood: "Mahalle",
    address_detail: "Adres",
    complex: "Site",
    complex_name: "Site",
    category: "Kategori",
    cover_image: "Kapak görseli",
    media: "Görseller",
    categories: "Kategoriler",
    label: "Etiket",
    value: "Değer",
    complex_attributes: "Site özellikleri",
    property_attributes: "Gayrimenkul özellikleri",
    city_id: "İl No",
    district_id: "İlçe No",
    neighborhood_id: "Mahalle No",
    latitude: "Enlem",
    longitude: "Boylam",
    ttbs_no: "TTBS",
    publish_badge: "Yayın rozeti",
  };
  for (const [key, label] of Object.entries(labels)) {
    assert.equal(shareFieldLabel(key), label);
  }
});

test("name is Ad, and Ad Soyad only for an agent or a person record", () => {
  assert.equal(shareFieldLabel("name"), "Ad");
  assert.equal(shareFieldLabel("name", { key: "category", record: { id: 1, name: "Konut" } }), "Ad");
  assert.equal(shareFieldLabel("name", { key: "complex", record: { id: 2, name: "Yalıkavak" } }), "Ad");
  assert.equal(shareFieldLabel("name", { key: "agent", record: { name: "Ali Veli" } }), "Ad Soyad");
  assert.equal(
    shareFieldLabel("name", { key: "agent", record: { first_name: "Ali", last_name: "Yılmaz", name: "Ali Yılmaz" } }),
    "Ad Soyad",
  );
  assert.equal(shareFieldLabel("name", { record: { first_name: "Ali", last_name: "Yılmaz", name: "Ali Yılmaz" } }), "Ad Soyad");
});

test("an unknown key is readable and not raw snake case", () => {
  assert.equal(shareFieldLabel("foo_bar"), "Foo bar");
  assert.equal(shareFieldLabel("foo_bar").includes("_"), false);
});

test("the share token stays hidden", () => {
  assert.equal(shareHidesKey("token"), true);
  assert.equal(shareHidesKey("title"), false);
  assert.equal(shareHidesKey("office_name"), false);
});

test("share dates render in Istanbul and other values stay put", () => {
  assert.equal(shareScalarText("created_at", "2026-12-15T05:26:53.000000Z"), "15.12.2026 08:26");
  assert.equal(shareScalarText("expires_at", "2026-12-15T05:26:53+00:00"), "15.12.2026 08:26");
  assert.equal(shareScalarText("created_at", "yarın"), null);
  assert.equal(shareScalarText("created_at", "2026-13-40T05:26:53.000000Z"), null);
  assert.equal(shareScalarText("price", 1500000), null);
  assert.equal(shareScalarText("price", "1500000"), null);
  assert.equal(shareScalarText("remaining_hours", 5), null);
});

test("sale and rent become the Turkish deal names", () => {
  assert.equal(shareScalarText("type", "sale"), "Satılık");
  assert.equal(shareScalarText("type", "rent"), "Kiralık");
  assert.equal(shareScalarText("type", " Sale "), "Satılık");
  assert.equal(shareScalarText("type", "lease"), null);
  assert.equal(shareScalarText("type", 1), null);
  assert.equal(shareScalarText("property_type", "sale"), null);
});

test("attribute rows use the human label", () => {
  const row = { name: "room_count", label: "Oda sayısı", value: "3+1" };
  assert.equal(isShareAttributeList([row]), true);
  assert.equal(shareAttributeLabel(row), "Oda sayısı");
  assert.equal(shareAttributeLabel({ name: "room_count", value: "3+1" }), "Room count");
  assert.equal(shareAttributeLabel({ name: "room_count", value: "3+1" }).includes("_"), false);
  assert.equal(isShareAttributeList([{ title: "Ev", name: "Ev", value: 1 }]), false);
});

test("presentation, showcase, and intake titles follow the loaded record", () => {
  assert.equal(shareDocumentTitle("presentation"), "Sunum - StartKey Emlak Sistemi");
  assert.equal(shareDocumentTitle("presentation", null), "Sunum - StartKey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("presentation", { portfolio: { title: "Boğaz manzara" }, token: "secret" }),
    "Sunum - Boğaz manzara - StartKey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("presentation", { data: { portfolio_title: "Bahçe katı" } }),
    "Sunum - Bahçe katı - StartKey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("showcase"), "Vitrin - StartKey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("showcase", { office_name: "Kadıköy", agent: { name: "Ali Veli" } }),
    "Vitrin - Kadıköy - StartKey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("showcase", { agent: { first_name: "Ali", last_name: "Yılmaz" } }),
    "Vitrin - Ali Yılmaz - StartKey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("showcase", { office: { name: "Merkez" } }),
    "Vitrin - Merkez - StartKey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("intake"), "İlan bilgisi - StartKey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("intake", { office_name: "Alsancak", title: "İlan" }),
    "İlan bilgisi - Alsancak - StartKey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("intake", { title: "İlan" }), "İlan bilgisi - StartKey Emlak Sistemi");
});

test("labeled share markup uses Turkish labels, hides the token, and formats the date", () => {
  const html = renderToStaticMarkup(createElement(ShareRecordView, {
    value: {
      token: "secret-token",
      office_name: "Kadıköy",
      foo_bar: "gizli-anahtar-degil",
      created_at: "2026-12-15T05:26:53.000000Z",
      price: 1500000,
      has_phone: true,
      attributes: [{ name: "room_count", label: "Oda sayısı", value: "3+1" }],
    },
    labelFor: shareFieldLabel,
    omitKeys: ["token"],
    formatScalar: shareScalarText,
  }));
  assert.match(html, /Ofis/);
  assert.match(html, /Kadıköy/);
  assert.equal(html.includes("office_name"), false);
  assert.equal(html.includes("foo_bar"), false);
  assert.match(html, /Foo bar/);
  assert.equal(html.includes("secret-token"), false);
  assert.equal(html.includes(">token<"), false);
  assert.match(html, /15\.12\.2026 08:26/);
  assert.match(html, /Oda sayısı/);
  assert.match(html, /3\+1/);
  assert.equal(html.includes("room_count"), false);
  assert.equal(html.includes(">name<"), false);
  assert.equal(html.includes(">label<"), false);
  assert.match(html, /1500000/);
  assert.match(html, /Telefon var mı/);
  assert.match(html, /Evet/);
});

test("share markup labels category name, deal type, and place ids, and skips empty fields", () => {
  const html = renderToStaticMarkup(createElement(ShareRecordView, {
    value: {
      category: { id: 4, name: "Konut" },
      complex: { id: 8, name: "Yalıkavak" },
      agent: { name: "Ali Veli" },
      type: "sale",
      other_type: "lease",
      city_id: 34,
      district_id: 12,
      neighborhood_id: 90,
      complex_attributes: [{ name: "pool", label: "Havuz", value: "Var" }],
      property_attributes: [],
      spare_block: {},
      nested_empty: { complex_attributes: [], property_attributes: [] },
    },
    labelFor: shareFieldLabel,
    formatScalar: shareScalarText,
  }));
  assert.match(html, /<dt>Ad<\/dt><dd>Konut<\/dd>/);
  assert.match(html, /<dt>Ad<\/dt><dd>Yalıkavak<\/dd>/);
  assert.match(html, /<dt>Ad Soyad<\/dt><dd>Ali Veli<\/dd>/);
  assert.equal(html.includes("Ad Soyad</dt><dd>Konut"), false);
  assert.match(html, /<dt>İşlem türü<\/dt><dd>Satılık<\/dd>/);
  assert.match(html, /<dt>Other type<\/dt><dd>lease<\/dd>/);
  assert.match(html, /<dt>İl No<\/dt><dd>34<\/dd>/);
  assert.match(html, /<dt>İlçe No<\/dt><dd>12<\/dd>/);
  assert.match(html, /<dt>Mahalle No<\/dt><dd>90<\/dd>/);
  assert.match(html, /Site özellikleri/);
  assert.match(html, /Havuz/);
  assert.equal(html.includes("Gayrimenkul özellikleri"), false);
  assert.equal(html.includes("property_attributes"), false);
  assert.equal(html.includes("Complex attributes"), false);
  assert.equal(html.includes("Spare block"), false);
  assert.equal(html.includes("Nested empty"), false);
});
