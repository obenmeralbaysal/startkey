import assert from "node:assert/strict";
import test from "node:test";

import { DESK_SECTION_DEFS } from "./desk-registry.ts";
import {
  analyticsPayload,
  copyLocale,
  filterNews,
  localeFallback,
  moveItem,
  nextPopupStep,
  nextSlideStep,
  newsStatus,
  popupBadge,
  websiteFilterQuery,
  websiteTab,
  WEBSITE_TABS,
  type NewsRow,
} from "./desk-website.ts";

test("website is the last admin-only desk section", () => {
  const last = DESK_SECTION_DEFS[DESK_SECTION_DEFS.length - 1];
  assert.equal(last?.section, "website");
  assert.equal(last?.label, "Website Yönetimi");
  assert.equal(last?.adminOnly, true);
  assert.equal(last?.icon, "grid");
  assert.deepEqual([...(last?.pathTabs ?? [])], WEBSITE_TABS.map((tab) => tab[0]));
});

test("tab slugs keep the REOS labels", () => {
  const labels = Object.fromEntries(WEBSITE_TABS);
  assert.equal(labels.menuler, "Menüler");
  assert.equal(labels["icerik-sayfalari"], "İçerik Sayfaları");
  assert.equal(labels["anasayfa-duzeni"], "Anasayfa Düzeni");
  assert.equal(labels.slider, "Slider Ayarları");
  assert.equal(labels.seo, "SEO");
  assert.equal(labels.sss, "SSS");
  assert.equal(labels.iletisim, "İletişim&Adres");
  assert.equal(labels["sosyal-medya"], "Sosyal Medya");
  assert.equal(labels.analitik, "Analitik kodları");
  assert.equal(labels.popup, "Popup Yönetimi");
  assert.equal(labels["gm-dosyalar"], "GM Paylaşılmış Dosyalar");
  assert.equal(labels["gm-ekibimiz"], "Genel Müdürlük Ekibimiz");
  assert.equal(labels["website-yorumlari"], "Website Yorumları");
  assert.equal(labels["basari-listeleri"], "Başarı Listeleri");
  assert.equal(websiteTab(null), "menuler");
  assert.equal(websiteTab("popup"), "popup");
});

test("filter query omits empty defaults", () => {
  const defaults = { kind: "news", status: "", locale: "", q: "" };
  assert.equal(websiteFilterQuery({ kind: "blog", status: "", locale: "en", q: "" }, defaults), "kind=blog&locale=en");
  assert.equal(websiteFilterQuery(defaults, defaults), "");
});

test("popup and slide creation are three steps", () => {
  assert.equal(nextPopupStep("list"), "form");
  assert.equal(nextPopupStep("form"), "saved");
  assert.deepEqual(["list", "form", "saved"], ["list", nextPopupStep("list"), nextPopupStep("form")]);
  assert.equal(nextSlideStep("list"), "draft");
  assert.equal(nextSlideStep("draft"), "saved");
});

test("reorder swaps neighbours and copies turkish locale", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 2, -1), ["a", "c", "b"]);
  assert.deepEqual(moveItem(["a", "b"], 0, -1), ["a", "b"]);
  assert.deepEqual(copyLocale([{ locale: "tr", data: { title: "TR" } }, { locale: "en", data: { title: "" } }], "en"), { title: "TR" });
  assert.equal(copyLocale([{ locale: "tr", data: { title: "TR" } }], "tr"), null);
});

test("analytics payload drops invalid ids", () => {
  assert.equal(analyticsPayload({ ga4_id: "bad", gtm_id: "", meta_pixel_id: "", chat_provider: "none", chat_id: "" }), null);
  assert.deepEqual(analyticsPayload({ ga4_id: "G-AB12CD", gtm_id: "GTM-ABCD", meta_pixel_id: "123456", chat_provider: "none", chat_id: "" }), {
    ga4_id: "G-AB12CD",
    gtm_id: "GTM-ABCD",
    meta_pixel_id: "123456",
    chat_provider: "none",
  });
});

test("news status and locale fallback", () => {
  const row: NewsRow = {
    id: 1,
    kind: "news",
    status: "published",
    published_at: "2099-01-01T00:00:00Z",
    scheduled: false,
    locales: [
      { locale: "tr", title: "Türkçe", summary: "", body: "", keywords: [] },
      { locale: "en", title: "", summary: "", body: "", keywords: [] },
    ],
  };
  assert.equal(newsStatus(row, Date.parse("2026-01-01T00:00:00Z")), "scheduled");
  assert.equal(localeFallback("en", ""), true);
  assert.equal(localeFallback("tr", ""), false);
  const filtered = filterNews([row], { kind: "news", status: "scheduled", locale: "tr", q: "türk" }, Date.parse("2026-01-01T00:00:00Z"));
  assert.equal(filtered.length, 1);
  assert.equal(popupBadge({ status: "active", ends_at: "2000-01-01T00:00:00Z" }, Date.parse("2026-01-01T00:00:00Z")), "expired");
});
