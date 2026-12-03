import assert from "node:assert/strict";
import test from "node:test";

import type { HomepageContent, NavItem } from "../content/types.ts";
import {
  analyticsTags,
  applyContactContent,
  applySectionOrder,
  DEFAULT_HOME_ORDER,
  EMPTY_SITE_CMS,
  legalPageHtml,
  livePopups,
  mergeHomepage,
  mergeMeta,
  menuOrDefault,
  phoneHref,
  whatsappHref,
  type SiteCmsBundle,
} from "./site-cms.ts";

const nav: NavItem[] = [{ label: "Kurumsal", href: "/tr", target: null, children: [] }];

const content = {
  nav,
  faq: {
    titleHtml: "<h2>SSS</h2>",
    image: "/faq.jpg",
    items: [
      {
        headingId: "h1",
        collapseId: "c1",
        buttonClass: "accordion-button",
        collapseClass: "accordion-collapse collapse show",
        expanded: true,
        question: "Yerleşik",
        answerHtml: "<p>Yerleşik</p>",
      },
    ],
  },
  meta: {
    title: "Yerleşik başlık",
    description: "Yerleşik açıklama",
    keywords: "yerlesik",
    siteTitle: null,
    ogTitle: "Yerleşik başlık",
    ogDescription: "Yerleşik açıklama",
    ogImage: "/og.png",
    twitterTitle: null,
    twitterDescription: null,
    twitterImage: null,
    favicon: null,
    robots: null,
    alternates: [],
  },
} as HomepageContent;

test("empty cms leaves built-in homepage content unchanged", () => {
  assert.equal(mergeHomepage(content, null), content);
  assert.equal(mergeHomepage(content, EMPTY_SITE_CMS), content);
  assert.deepEqual(mergeHomepage(content, EMPTY_SITE_CMS), content);
});

test("partial cms changes only the provided parts", () => {
  const cms: SiteCmsBundle = {
    ...EMPTY_SITE_CMS,
    settings: {
      blocks: {
        faq: { items: [{ question: "Yeni", answer: "<p>Cevap</p>" }] },
        homepage: { sections: [{ key: "faq", visible: true }, { key: "unknown", visible: true }] },
      },
    },
  };
  const merged = mergeHomepage(content, cms);
  assert.deepEqual(merged.nav, content.nav);
  assert.equal(merged.faq.items[0]?.question, "Yeni");
  assert.equal(merged.faq.titleHtml, content.faq.titleHtml);
  assert.deepEqual(merged.homeSections?.map((section) => section.key).filter((key) => key === "faq" || key === "heroSearch"), ["heroSearch", "faq"]);
  assert.equal(merged.homeSections?.some((section) => section.key === "unknown"), false);
});

test("section order keeps missing keys in their default slots", () => {
  const plan = applySectionOrder(["hero", "search", "faq"], [{ key: "faq", visible: false }]);
  assert.deepEqual(plan, [
    { key: "hero", visible: true },
    { key: "search", visible: true },
    { key: "faq", visible: false },
  ]);
});

test("bad analytics ids are dropped", () => {
  assert.deepEqual(
    analyticsTags({
      ga4_id: "G-AB12",
      gtm_id: "not-gtm",
      meta_pixel_id: "123",
      chat_provider: "tawk",
      chat_id: "<script>",
      secret: "nope",
    }),
    { ga4_id: "G-AB12" },
  );
  assert.deepEqual(analyticsTags({ chat_provider: "whatsapp", chat_id: "+905551112233" }), {
    chat_provider: "whatsapp",
    chat_id: "+905551112233",
  });
});

test("popup date range keeps live items", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const live = livePopups(
    [
      { id: 1, ends_at: "2026-06-01T00:00:00Z" },
      { id: 2, starts_at: "2026-07-01T00:00:00Z" },
      { id: 3, starts_at: "2026-06-01T00:00:00Z", ends_at: "2026-06-30T00:00:00Z" },
      { id: 4 },
    ],
    now,
  );
  assert.deepEqual(live.map((item) => item.id), [3, 4]);
});

test("stored news key is ignored and real sections stay in order", () => {
  assert.equal((DEFAULT_HOME_ORDER as readonly string[]).includes("news"), false);
  assert.equal((DEFAULT_HOME_ORDER as readonly string[]).includes("heroSearch"), true);
  const cms: SiteCmsBundle = {
    ...EMPTY_SITE_CMS,
    settings: { blocks: { homepage: { sections: [{ key: "news", visible: false }, { key: "hero", visible: false }] } } },
  };
  const merged = mergeHomepage(content, cms);
  assert.equal(merged.homeSections?.some((section) => section.key === "news"), false);
  assert.equal(merged.homeSections?.find((section) => section.key === "heroSearch")?.visible, false);
  assert.equal(merged.homeSections?.[0]?.key, "heroSearch");
});

test("contact keeps built-in fields that the cms leaves blank", () => {
  const page = {
    items: [
      { icon: "flaticon-map", heading: "Adres", html: "<p>Eski</p>", itemStyle: "", infoStyle: "" },
      { icon: "flaticon-call-2", heading: "Telefon", html: "<a href=\"tel:1\">1</a>", itemStyle: "", infoStyle: "" },
    ],
    hours: [{ labelHtml: "<b>Pazar</b>", value: "Kapalı" }],
  };
  const phoneOnly = applyContactContent(page, { phone: "+90 232 000 11 22", address: "  ", email: "" });
  assert.equal(phoneOnly.items[0]?.html, "<p>Eski</p>");
  assert.match(phoneOnly.items[1]?.html ?? "", /tel:\+902320001122/);
  assert.deepEqual(phoneOnly.hours, page.hours);
  const withWhatsapp = applyContactContent(page, { whatsapp: "+90 555 111 22 33" });
  assert.match(withWhatsapp.items.find((item) => item.heading === "WhatsApp")?.html ?? "", /https:\/\/wa\.me\/905551112233/);
  assert.equal(phoneHref("+90 232"), "tel:+90232");
  assert.equal(whatsappHref("0555 111"), "https://wa.me/0555111");
});

test("legal plain text becomes paragraphs and html is kept", () => {
  assert.equal(legalPageHtml("privacy", { privacy: "Birinci\n\nIkinci satir" }), "<p>Birinci</p><p>Ikinci satir</p>");
  assert.equal(legalPageHtml("cookies", { cookies: "A & B <not" }), "<p>A &amp; B &lt;not</p>");
  assert.equal(legalPageHtml("cookies", { cookies: "<p>Hazır</p>" }), "<p>Hazır</p>");
  assert.equal(legalPageHtml("privacy", { privacy: "  " }), "");
  assert.equal(legalPageHtml("kvkk", null), "");
});

test("menu and meta fall back when cms values are empty", () => {
  assert.equal(menuOrDefault(nav, []), nav);
  assert.equal(menuOrDefault(nav, [{ label: "Haber", url: "/tr/haberler" }])[0]?.label, "Haber");
  assert.equal(mergeMeta(content.meta, { title: "" }), content.meta);
  assert.equal(mergeMeta(content.meta, { title: "CMS" }).title, "CMS");
  assert.equal(mergeMeta(content.meta, { title: "CMS" }).description, content.meta.description);
});
