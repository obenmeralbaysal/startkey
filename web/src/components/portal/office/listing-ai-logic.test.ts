import assert from "node:assert/strict";
import test from "node:test";

import {
  aiFailureMessage,
  confidenceLabel,
  defaultTargetLocale,
  formatIstanbul,
  listingTextBody,
  translateBody,
  usageView,
  validTargetLocale,
  whitelistFields,
} from "./listing-ai-logic.ts";

test("listing request whitelist drops contact and person keys", () => {
  const fields = whitelistFields({
    title: "Deniz manzaralı daire",
    description: "Salon geniş. Yazın a@b.co veya 0532 111 22 33.",
    price: 2500000,
    currency: "TRY",
    city: { name: "İzmir" },
    room_count: "3+1",
    attributes: [
      { key: "balcony", value: true },
      { key: "phone", value: "05321112233" },
      { key: "owner_name", value: "Ada" },
    ],
    phone: "05321112233",
    email: "ada@example.com",
    owner_name: "Ada",
    contact_id: 9,
    contact_name: "Ada",
    tc_no: "10000000146",
    notes: "kapıyı çalma",
    address: "Sokak 4 daire 2",
    first_name: "Ada",
    last_name: "Yılmaz",
  });

  assert.equal(fields.title, "Deniz manzaralı daire");
  assert.equal(String(fields.description).includes("a@b.co"), false);
  assert.equal(String(fields.description).includes("0532"), false);
  assert.equal(fields.price, 2500000);
  assert.equal(fields.city, "İzmir");
  assert.deepEqual(fields.attributes, [{ key: "balcony", value: true }]);
  for (const key of ["phone", "email", "owner_name", "contact_id", "contact_name", "tc_no", "notes", "address", "first_name", "last_name"]) {
    assert.equal(Object.prototype.hasOwnProperty.call(fields, key), false);
  }

  const body = listingTextBody(15, "tr", fields);
  assert.equal(body.portfolio_id, 15);
  assert.equal(body.locale, "tr");
  assert.equal(Object.prototype.hasOwnProperty.call(body.fields as object, "phone"), false);
});

test("ai error mapping keeps the API message for 429, 503, and 402", () => {
  assert.equal(aiFailureMessage(429, { message: "Ofisinizin bu ayki AI kullanım sınırı doldu (300/300)." }), "Ofisinizin bu ayki AI kullanım sınırı doldu (300/300).");
  assert.equal(aiFailureMessage(503, { message: "Yapay zekâ şu anda yanıt veremedi." }), "Yapay zekâ şu anda yanıt veremedi.");
  assert.equal(aiFailureMessage(402, { message: "ReBit bakiyeniz yetersiz." }), "ReBit bakiyeniz yetersiz.");
  assert.match(aiFailureMessage(429, {}) ?? "", /Formu doldurmaya devam/);
  assert.match(aiFailureMessage(503, { message: "  " }) ?? "", /tekrar deneyin/);
  assert.equal(aiFailureMessage(402, {}), "ReBit bakiyeniz yetersiz.");
  assert.equal(aiFailureMessage(422, { message: "Doğrulama hatası" }), null);
  assert.equal(aiFailureMessage(500, { message: "Sunucu" }), null);
});

test("confidence labels match high, medium, and low", () => {
  assert.equal(confidenceLabel("high"), "Yüksek");
  assert.equal(confidenceLabel("medium"), "Orta");
  assert.equal(confidenceLabel("low"), "Düşük");
  assert.equal(confidenceLabel("unknown"), "");
});

test("locale picker accepts en de ru az ar and rejects the source or unknown codes", () => {
  assert.equal(defaultTargetLocale("tr"), "en");
  assert.equal(defaultTargetLocale("en"), "de");
  assert.equal(validTargetLocale("en", "tr"), true);
  assert.equal(validTargetLocale("de"), true);
  assert.equal(validTargetLocale("ru"), true);
  assert.equal(validTargetLocale("az"), true);
  assert.equal(validTargetLocale("ar"), true);
  assert.equal(validTargetLocale("tr", "tr"), false);
  assert.equal(validTargetLocale("fr"), false);
  assert.equal(validTargetLocale(""), false);
  assert.deepEqual(translateBody(4, "tr", ["en"], "Başlık", "Metin")?.target_locales, ["en"]);
  assert.equal(translateBody(4, "tr", ["tr"], "Başlık", "Metin"), null);
  assert.equal(translateBody(4, "tr", ["fr"], "Başlık", "Metin"), null);
  assert.equal(translateBody(4, "tr", [], "Başlık", "Metin"), null);
  assert.deepEqual(translateBody(4, "tr", ["en", "de", "ru", "az", "ar", "en"], "Başlık", "Metin")?.target_locales, ["en", "de", "ru", "az", "ar"]);
  const sent = translateBody(4, "tr", ["en"], "Ara ada@example.com", "Tel 0532 111 22 33");
  assert.equal(String(sent?.title).includes("@"), false);
  assert.equal(String(sent?.description).includes("0532"), false);
});

test("usage rows show Istanbul time, an uncharged mark, and applied state", () => {
  const row = usageView({
    id: 8,
    created_at: "2026-01-15T21:30:00Z",
    action: "listing_text",
    action_label: "Açıklama yaz",
    credits: 2,
    charged: false,
    status: "success",
    portfolio_id: 15,
    applied_at: "2026-01-15T21:40:00Z",
  });
  assert.equal(row.action, "Açıklama yaz");
  assert.equal(row.charge, "Ücretlendirilmedi");
  assert.equal(row.applied, "Forma aktarıldı");
  assert.equal(row.status, "Başarılı");
  assert.equal(row.credits, "2");
  assert.equal(row.portfolioHref, "/portal/office/portfolios/15");
  assert.match(row.when, /16\.01\.2026/);
  assert.match(row.when, /00.30|00:30/);
  assert.equal(formatIstanbul("not-a-date"), "");

  const charged = usageView({
    id: 9,
    created_at: "2026-01-15T21:30:00Z",
    action: "valuation",
    credits: 1,
    charged: true,
    status: "limited",
    portfolio_id: null,
    applied_at: null,
  });
  assert.equal(charged.charge, "");
  assert.equal(charged.applied, "");
  assert.equal(charged.action, "Değerle");
  assert.equal(charged.status, "Sınır");
  assert.equal(charged.portfolioHref, "");
  assert.equal(charged.summary.includes("Ücretlendirilmedi"), false);
  assert.equal(row.summary.includes("Ücretlendirilmedi"), true);
  assert.equal(row.summary.includes("Forma aktarıldı"), true);
});
