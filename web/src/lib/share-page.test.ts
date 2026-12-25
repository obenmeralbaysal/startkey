import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ShareRecordView } from "./share-record.ts";
import {
  isShareAttributeList,
  SHARE_ATTRIBUTE_LABELS,
  shareAttributeLabel,
  intakeCategoryOptions,
  intakeDisplayRecord,
  UNNAMED_CATEGORY,
  shareDocumentTitle,
  shareErrorMessage,
  shareFieldCovered,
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
    contact_name: "İletişim adı",
    full_name: "Ad soyad",
    city: "İl",
    parent_id: "Üst kategori",
    office_id: "Ofis no",
    depth: "Derinlik",
    path: "Yol",
    slug: "Kısa ad",
    icon_emoji: "Simge",
    icon_name: "Simge adı",
    color: "Renk",
    sort_order: "Sıra",
    children: "Alt kategoriler",
    is_leaf: "Son kategori",
    options: "Seçenekler",
    scope: "Kapsam",
    input_type: "Giriş tipi",
    is_room_count: "Oda sayısı mı",
    is_building_age: "Bina yaşı mı",
    status: "Durum",
    message: "Mesaj",
    data: "Veri",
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

test("an unknown key is omitted instead of a readable title", () => {
  assert.equal(shareFieldLabel("foo_bar"), null);
  assert.equal(shareFieldCovered("foo_bar"), false);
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
  assert.equal(shareScalarText("remaining_hours", 5), null);
  assert.equal(shareScalarText("id", 4500000), null);
});

test("sale and rent become the Turkish deal names", () => {
  assert.equal(shareScalarText("type", "sale"), "Satılık");
  assert.equal(shareScalarText("type", "rent"), "Kiralık");
  assert.equal(shareScalarText("type", " Sale "), "Satılık");
  assert.equal(shareScalarText("type", "lease"), null);
  assert.equal(shareScalarText("type", 1), null);
  assert.equal(shareScalarText("property_type", "sale"), null);
});

test("attribute rows keep a filled label and map an empty one", () => {
  const row = { name: "room_count", label: "Oda sayısı", value: "3+1" };
  assert.equal(isShareAttributeList([row]), true);
  assert.equal(shareAttributeLabel(row), "Oda sayısı");
  assert.equal(shareAttributeLabel({ name: "gross_area", label: "", value: "120" }), "Brüt alan");
  assert.equal(shareAttributeLabel({ name: "net_area", label: "  ", value: "100" }), "Net alan");
  assert.equal(shareAttributeLabel({ name: "brut_m2", value: "90" }), "Brüt m²");
  assert.equal(shareAttributeLabel({ name: "Oda-Sayisi", value: "3+1" }), "Oda Sayısı");
  assert.equal(shareAttributeLabel({ name: "Gross area", value: "120" }), "Brüt alan");
  assert.equal(shareAttributeLabel({ name: "mystery_feature", label: "", value: "x" }), null);
  assert.equal(isShareAttributeList([{ title: "Ev", name: "Ev", value: 1 }]), false);
});

test("presentation, showcase, and intake titles follow the loaded record", () => {
  assert.equal(shareDocumentTitle("presentation"), "Sunum - Startkey Emlak Sistemi");
  assert.equal(shareDocumentTitle("presentation", null), "Sunum - Startkey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("presentation", { portfolio: { title: "Boğaz manzara" }, token: "secret" }),
    "Sunum - Boğaz manzara - Startkey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("presentation", { data: { portfolio_title: "Bahçe katı" } }),
    "Sunum - Bahçe katı - Startkey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("showcase"), "Vitrin - Startkey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("showcase", { office_name: "Kadıköy", agent: { name: "Ali Veli" } }),
    "Vitrin - Kadıköy - Startkey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("showcase", { agent: { first_name: "Ali", last_name: "Yılmaz" } }),
    "Vitrin - Ali Yılmaz - Startkey Emlak Sistemi",
  );
  assert.equal(
    shareDocumentTitle("showcase", { office: { name: "Merkez" } }),
    "Vitrin - Merkez - Startkey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("intake"), "İlan bilgisi - Startkey Emlak Sistemi");
  assert.equal(
    shareDocumentTitle("intake", { office_name: "Alsancak", title: "İlan" }),
    "İlan bilgisi - Alsancak - Startkey Emlak Sistemi",
  );
  assert.equal(shareDocumentTitle("intake", { title: "İlan" }), "İlan bilgisi - Startkey Emlak Sistemi");
});

test("labeled share markup uses Turkish labels, hides the token, and formats the date", () => {
  const html = renderToStaticMarkup(createElement(ShareRecordView, {
    value: {
      token: "secret-token",
      office_name: "Kadıköy",
      foo_bar: "gizli-anahtar-degil",
      created_at: "2026-12-15T05:26:53.000000Z",
      price: "4500000.00",
      currency: "TRY",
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
  assert.equal(html.includes("Foo bar"), false);
  assert.equal(html.includes("gizli-anahtar-degil"), false);
  assert.equal(html.includes("secret-token"), false);
  assert.equal(html.includes(">token<"), false);
  assert.match(html, /15\.12\.2026 08:26/);
  assert.match(html, /Oda sayısı/);
  assert.match(html, /3\+1/);
  assert.equal(html.includes("room_count"), false);
  assert.equal(html.includes(">name<"), false);
  assert.equal(html.includes(">label<"), false);
  assert.match(html, /4\.500\.000 ₺/);
  assert.equal(html.includes("4500000"), false);
  assert.equal(html.includes("Para birimi"), false);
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
      property_attributes: [{ name: "pool", label: "Havuz", value: "Var" }],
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
  assert.equal(html.includes("Other type"), false);
  assert.equal(html.includes("lease"), false);
  assert.match(html, /<dt>İl No<\/dt><dd>34<\/dd>/);
  assert.match(html, /<dt>İlçe No<\/dt><dd>12<\/dd>/);
  assert.match(html, /<dt>Mahalle No<\/dt><dd>90<\/dd>/);
  assert.equal(html.includes("Site özellikleri"), false);
  assert.equal(html.includes("Havuz"), false);
  assert.equal(html.includes("Gayrimenkul özellikleri"), false);
  assert.equal(html.includes("property_attributes"), false);
  assert.equal(html.includes("complex_attributes"), false);
  assert.equal(html.includes("Complex attributes"), false);
  assert.equal(html.includes("Spare block"), false);
  assert.equal(html.includes("Nested empty"), false);
});

test("prices use Turkish grouping and the record currency", () => {
  assert.equal(shareScalarText("price", "4500000.00"), "4.500.000 ₺");
  assert.equal(shareScalarText("price", 1250.5, { record: { currency: "TRY", price: 1250.5 } }), "1.250,50 ₺");
  assert.equal(shareScalarText("price", "1000", { record: { currency: "USD", price: "1000" } }), "1.000 $");
  assert.equal(shareScalarText("price", "1000", { record: { currency: "EUR" } }), "1.000 €");
  assert.equal(shareScalarText("price", "1000", { record: { currency: "GBP" } }), "1.000 £");
  assert.equal(shareScalarText("price", "1000", { record: { currency: "CHF" } }), "1.000 CHF");
  assert.equal(shareScalarText("price", "999999999999999999.50"), "999.999.999.999.999.999,50 ₺");
  assert.equal(shareScalarText("remaining_hours", 4500, { record: { currency: "TRY" } }), null);
});

test("the attribute map covers seeded names and catalogue area keys", () => {
  const expected: Record<string, string> = {
    ada_no: "Ada No",
    aidat: "Aidat (₺)",
    arsa_alani_m2: "Arsa Alanı (m²)",
    bahce_m2: "Bahçe Alanı (m²)",
    bina_yasi: "Bina Yaşı",
    brut_m2: "Brüt m²",
    depo_alani: "Depo Alanı (m²)",
    guvenlik: "7/24 Güvenlik",
    havuz_olcusu: "Havuz Ölçüsü (m²)",
    kaks_emsal: "KAKS / Emsal",
    kurulu_guc_kva: "Kurulu Güç (kVA)",
    mustaki_tipi: "Müteahhit / Yapımcı",
    net_m2: "Net m²",
    oda_sayisi: "Oda Sayısı",
    tavan_yuksekligi: "Tavan Yüksekliği (m)",
    toplam_konut_sayisi: "Toplam Konut/Ünite Sayısı",
    vitrin_uzunlugu: "Vitrin Uzunluğu (m)",
    gross_area: "Brüt alan",
    net_area: "Net alan",
    clean_area: "Net alan",
    area_m2: "Alan (m²)",
    area: "Alan",
    room_count: "Oda sayısı",
    building_age: "Bina yaşı",
    bathroom_count: "Banyo sayısı",
    floor: "Bulunduğu kat",
    heating: "Isıtma",
  };
  for (const [key, label] of Object.entries(expected)) {
    assert.equal(SHARE_ATTRIBUTE_LABELS[key], label);
  }
  assert.equal(Object.keys(SHARE_ATTRIBUTE_LABELS).length, 85);
});

test("public show keys are labeled or deliberately hidden", () => {
  const keys = [
    "status", "data", "message", "token", "office_name", "has_phone", "contact_first_name", "portfolio", "expires_at",
    "id", "title", "description", "type", "property_type", "price", "currency", "city_id", "district_id", "neighborhood_id",
    "address_detail", "latitude", "longitude", "created_at", "category", "cover_image", "has_watermarked_media", "media",
    "attributes", "publish_badge", "ttbs_no", "agent", "name", "label", "value", "url", "sort_order", "is_watermarked",
    "is_showcase", "path", "file_path", "is_cover", "is_expired", "is_used", "single_use", "remaining_hours", "province",
    "district", "neighborhood", "complex_name", "complex", "complex_attributes", "property_attributes", "scope",
    "input_type", "is_room_count", "is_building_age", "first_name", "last_name", "phone", "photo_url", "initials",
    "whatsapp_url", "portfolio_title", "contact_name", "full_name", "categories", "parent_id", "office_id", "depth",
    "slug", "icon_emoji", "icon_name", "color", "children", "is_leaf", "options", "city",
  ];
  for (const key of keys) {
    assert.equal(shareFieldCovered(key), true, key);
  }
  assert.equal(shareHidesKey("token"), true);
  assert.equal(shareHidesKey("media"), true);
  assert.equal(shareHidesKey("complex_attributes"), true);
  assert.equal(shareHidesKey("property_attributes"), true);
});

test("showcase lists attributes once and drops the split lists", () => {
  const html = renderToStaticMarkup(createElement(ShareRecordView, {
    value: {
      portfolio: {
        title: "Yalı",
        price: "4500000.00",
        currency: "TRY",
        attributes: [
          { name: "gross_area", label: "", value: "120" },
          { name: "pool", label: "Havuz", value: "Var" },
          { name: "mystery_feature", label: "", value: "gizlenecek-ozellik" },
        ],
        complex_attributes: [
          { name: "gross_area", label: "", value: "120" },
          { name: "pool", label: "Havuz", value: "Var" },
        ],
        property_attributes: [
          { name: "pool", label: "Havuz", value: "Var" },
        ],
      },
    },
    labelFor: shareFieldLabel,
    formatScalar: shareScalarText,
  }));
  assert.equal(html.split("Özellikler").length - 1, 1);
  assert.equal(html.split("Havuz").length - 1, 1);
  assert.equal(html.split("Brüt alan").length - 1, 1);
  assert.equal(html.includes("gizlenecek-ozellik"), false);
  assert.equal(html.includes("Gross area"), false);
  assert.equal(html.includes("Site özellikleri"), false);
  assert.equal(html.includes("Gayrimenkul özellikleri"), false);
  assert.match(html, /4\.500\.000 ₺/);
  assert.equal(html.includes("Para birimi"), false);
});

test("intake share markup lists category names only", () => {
  const categories = [
    { id: 2, depth: 1, path: "/2/", name: "Konut", slug: "konut", icon_emoji: "🏠", sort_order: 3 },
    { name: "Daire" },
  ];
  const record = { office_name: "Alsancak", categories };
  const display = intakeDisplayRecord(record, "intake");
  const html = renderToStaticMarkup(createElement(ShareRecordView, {
    value: display,
    labelFor: shareFieldLabel,
    omitKeys: ["token"],
    formatScalar: shareScalarText,
  }));
  assert.match(html, /Kategoriler/);
  assert.match(html, /Konut/);
  assert.match(html, /Daire/);
  assert.equal(html.includes("Derinlik"), false);
  assert.equal(html.includes("Yol"), false);
  assert.equal(html.includes("Kısa ad"), false);
  assert.equal(html.includes("Sıra"), false);
  assert.equal(html.includes("Simge"), false);
  assert.equal(html.includes("/2/"), false);
  assert.equal(record.categories, categories);
  assert.deepEqual(categories[0], {
    id: 2,
    depth: 1,
    path: "/2/",
    name: "Konut",
    slug: "konut",
    icon_emoji: "🏠",
    sort_order: 3,
  });
  assert.deepEqual(display, {
    office_name: "Alsancak",
    categories: ["Konut", "Daire"],
  });
});

test("intake, showcase and presentation records show category names only and drop empty categories", () => {
  const categories = [
    { id: 2, name: " Konut " },
    " Daire ",
    "Konut",
    "  ",
    { id: 9, depth: 1 },
    { name: "" },
    null,
  ];
  const record = { title: "İlan", categories };
  assert.deepEqual(intakeDisplayRecord(record, "presentation"), { title: "İlan", categories: ["Konut", "Daire"] });
  assert.deepEqual(intakeDisplayRecord(record, "showcase"), { title: "İlan", categories: ["Konut", "Daire"] });
  const plain = { title: "İlan" };
  assert.equal(intakeDisplayRecord(plain, "intake"), plain);
  const textCategories = { categories: "Konut" };
  assert.equal(intakeDisplayRecord(textCategories, "intake"), textCategories);

  const display = intakeDisplayRecord(record, "intake");
  assert.notEqual(display, record);
  assert.deepEqual(display, { title: "İlan", categories: ["Konut", "Daire"] });
  assert.equal(record.categories, categories);
  assert.equal(categories[0].name, " Konut ");

  const blank = { title: "İlan", categories: [{ depth: 1 }, { name: "   " }, ""] };
  const cleared = intakeDisplayRecord(blank, "intake");
  assert.deepEqual(cleared, { title: "İlan" });
  assert.equal(Object.hasOwn(cleared as object, "categories"), false);
  assert.deepEqual(blank.categories, [{ depth: 1 }, { name: "   " }, ""]);

  const empty = { categories: [] as unknown[] };
  const noRow = intakeDisplayRecord(empty, "intake");
  assert.deepEqual(noRow, {});
  assert.equal(Object.hasOwn(noRow as object, "categories"), false);
  assert.deepEqual(empty.categories, []);
});

test("an invalid showcase token says the showcase is missing", () => {
  assert.equal(shareErrorMessage("showcase", 404, "Sunum bulunamadı."), "Vitrin bulunamadı.");
  assert.equal(shareErrorMessage("showcase", 410, "Bu sunum linkinin süresi dolmuş."), "Bu sunum linkinin süresi dolmuş.");
  assert.equal(shareErrorMessage("presentation", 404, "Sunum bulunamadı."), "Sunum bulunamadı.");
  assert.equal(shareErrorMessage("intake", 404, "Bağlantı bulunamadı."), "Bağlantı bulunamadı.");
});

test("intake category select removes duplicate ids, not duplicate names", () => {
  const categories = [
    { id: 2, name: "Konut", depth: 0 },
    { id: 2, name: "Konut" },
    { id: 13, name: "" },
    { id: 14, depth: 1 },
    "Daire",
    { id: 8, name: "Arsa" },
    null,
  ];
  assert.deepEqual(intakeCategoryOptions(categories), [
    { id: "2", label: "Konut" },
    { id: "13", label: "Adsız kategori" },
    { id: "14", label: "Adsız kategori" },
    { id: "8", label: "Arsa" },
  ].map((option, index) => index === 1 ? { ...option, label: "Adsız kategori (#13)" } : index === 2 ? { ...option, label: "Adsız kategori (#14)" } : option));
  assert.equal(UNNAMED_CATEGORY, "Adsız kategori");
  assert.deepEqual(intakeCategoryOptions(undefined), []);
});

test("same name with different ids is told apart by the parent category", () => {
  const categories = [
    { id: 1, parent_id: null, path: "/", name: "Konut", slug: "konut" },
    { id: 4, parent_id: null, path: "/", name: "İşyeri", slug: "isyeri" },
    { id: 2, parent_id: 1, path: "/1/2/", name: "Daire", slug: "daire" },
    { id: 5, parent_id: null, path: "/4/5/", name: "Daire", slug: "daire-2" },
    { id: 9, parent_id: 1, path: "/1/9/", name: "Arsa", slug: "arsa" },
  ];
  assert.deepEqual(intakeCategoryOptions(categories), [
    { id: "1", label: "Konut" },
    { id: "4", label: "İşyeri" },
    { id: "2", label: "Konut › Daire" },
    { id: "5", label: "İşyeri › Daire" },
    { id: "9", label: "Arsa" },
  ]);
});

test("same name without a findable parent shows the slug", () => {
  assert.deepEqual(intakeCategoryOptions([
    { id: 2, parent_id: null, path: "/", name: "Daire", slug: "daire" },
    { id: 5, parent_id: 99, path: "/99/5/", name: "Daire", slug: "daire-2" },
    { id: 6, parent_id: null, path: "/", name: "Daire", slug: "" },
  ]), [
    { id: "2", label: "Daire (daire)" },
    { id: "5", label: "Daire (daire-2)" },
    { id: "6", label: "Daire (#6)" },
  ]);
});

test("showcase and presentation markup lists category names only", () => {
  for (const kind of ["showcase", "presentation"]) {
    const record = {
      title: "İlan",
      categories: [
        { id: 2, depth: 1, path: "/2/", name: "Konut", slug: "konut", icon_emoji: "x", sort_order: 3 },
        { id: 3, name: "Daire" },
      ],
    };
    const html = renderToStaticMarkup(createElement(ShareRecordView, {
      value: intakeDisplayRecord(record, kind),
      labelFor: shareFieldLabel,
      omitKeys: ["token"],
      formatScalar: shareScalarText,
    }));
    assert.match(html, /Kategoriler/);
    assert.match(html, /Konut/);
    assert.match(html, /Daire/);
    for (const hidden of ["Derinlik", "Yol", "Kısa ad", "Sıra", "Simge", "/2/"]) {
      assert.equal(html.includes(hidden), false, `${kind}: ${hidden}`);
    }
  }
});
