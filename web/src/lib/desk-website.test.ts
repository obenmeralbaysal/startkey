import assert from "node:assert/strict";
import test from "node:test";

import { DESK_SECTION_DEFS } from "./desk-registry.ts";
import { failureText } from "../components/portal/desk/website/api.ts";
import {
  HOMEPAGE_SECTION_KEYS,
  WEBSITE_TAB_GROUPS,
  analyticsPayload,
  canonicalHomeKey,
  commitChips,
  copyLocale,
  defaultBlockData,
  filterNews,
  localeFallback,
  menuUrlError,
  moveItem,
  nextPopupStep,
  nextSlideStep,
  newsStatus,
  documentRoleLabel,
  panelUiLocale,
  popupBadge,
  popupTargetUrl,
  popupTranslationsPayload,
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

test("tab groups cover every slug once", () => {
  const slugs = WEBSITE_TAB_GROUPS.flatMap((group) => [...group.tabs]);
  assert.equal(slugs.length, 17);
  assert.equal(new Set(slugs).size, 17);
  assert.deepEqual([...slugs].sort(), WEBSITE_TABS.map((tab) => tab[0]).sort());
});

test("home section keys follow the page and drop news", () => {
  assert.equal((HOMEPAGE_SECTION_KEYS as readonly string[]).includes("news"), false);
  assert.equal(canonicalHomeKey("news"), "");
  assert.equal(canonicalHomeKey("about2"), "about");
  assert.deepEqual(HOMEPAGE_SECTION_KEYS.slice(0, 4), ["heroSearch", "counters", "offices", "featured"]);
});

test("default block data copies the built-in menu, faq and slides", () => {
  const menus = defaultBlockData("menus", {
    nav: [{ label: "Kurumsal", href: "#", children: [{ label: "Hakkımızda", href: "/tr/sayfa/hakkimizda" }] }],
    footer: { widgets: [{ title: "Startkey", links: [{ label: "KVKK", href: "/tr/sayfa/kvkk" }, { label: "", href: "" }] }] },
  });
  assert.equal((menus?.header as { label: string }[])[0]?.label, "Kurumsal");
  assert.equal((menus?.footer as { links: { label: string }[] }[])[0]?.links.length, 1);
  const faq = defaultBlockData("faq", { faq: { items: [{ question: "Soru", answerHtml: "<p>Cevap</p>" }] } });
  assert.equal((faq?.items as { answer: string }[])[0]?.answer, "<p>Cevap</p>");
  const slides = defaultBlockData("slider", { hero: { slides: [{ image_url: "/a.jpg", title: "A" }] } });
  assert.equal((slides?.slides as { title: string }[])[0]?.title, "A");
  assert.equal(menuUrlError("javascript:alert(1)"), "Bağlantı geçersiz.");
  assert.equal(menuUrlError("/tr/portfoy"), "");
  assert.deepEqual(commitChips(["a"], "b, c"), ["a", "b", "c"]);
});

test("failure text prefers the server message", () => {
  assert.equal(failureText(500, { message: "Dosya türü uygun değil." }), "Dosya türü uygun değil.");
  assert.equal(failureText(403, { message: "  " }), "Bu işlem için yetkiniz yok.");
  assert.equal(failureText(413, {}), "Dosya çok büyük.");
  assert.equal(failureText(422, {}), "Alanları kontrol edin.");
  assert.equal(failureText(500, {}), "Kaydedilemedi, tekrar deneyin.");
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

test("popup targets and translations follow the site paths", () => {
  assert.equal(popupTargetUrl("franchise", "tr"), "/tr/franchise-basvuru");
  assert.equal(popupTargetUrl("franchise", "en"), "/en/franchise-form");
  assert.equal(popupTargetUrl("franchise", "de"), "/de/franchise-form");
  assert.equal(popupTargetUrl("franchise", "fr"), "/tr/franchise-basvuru");
  assert.equal(popupTargetUrl("consulting", "en"), "/en/consultant-form");
  assert.equal(popupTargetUrl("consulting", "tr"), "/tr/danisman-basvuru");
  assert.equal(popupTargetUrl("seminar", "de"), "/de/our-educations");
  assert.equal(popupTargetUrl("none", "tr"), null);
  assert.equal(popupTargetUrl("custom", "en"), null);
  const payload = popupTranslationsPayload("text", {
    en: { title: "Hello", body: "Body", image_media_path: "skip.jpg" },
    de: { title: "", body: "", image_media_path: "" },
  });
  assert.deepEqual(payload.en, { title: "Hello", body: "Body", image_media_path: null });
  assert.deepEqual(payload.de, { title: "", body: "", image_media_path: null });
  assert.deepEqual(popupTranslationsPayload("image", {
    en: { title: "Hello", body: "Body", image_media_path: "a.jpg" },
    de: { title: "Hallo", body: "Text", image_media_path: "b.jpg" },
  }).de, { title: "Hallo", body: null, image_media_path: "b.jpg" });
  assert.equal(documentRoleLabel("broker"), "Broker / Ofis Müdürü");
  assert.equal(panelUiLocale("?lang=en", "tr"), "en");
  assert.equal(panelUiLocale("", "de-DE"), "de");
  assert.equal(panelUiLocale("", ""), "tr");
});
