import assert from "node:assert/strict";
import test from "node:test";

import type { HomepageContent, NavItem } from "../content/types.ts";
import {
  analyticsTags,
  applySectionOrder,
  EMPTY_SITE_CMS,
  livePopups,
  mergeHomepage,
  mergeMeta,
  menuOrDefault,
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
  assert.deepEqual(merged.homeSections?.map((section) => section.key).filter((key) => key === "faq" || key === "hero"), ["hero", "faq"]);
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

test("menu and meta fall back when cms values are empty", () => {
  assert.equal(menuOrDefault(nav, []), nav);
  assert.equal(menuOrDefault(nav, [{ label: "Haber", url: "/tr/haberler" }])[0]?.label, "Haber");
  assert.equal(mergeMeta(content.meta, { title: "" }), content.meta);
  assert.equal(mergeMeta(content.meta, { title: "CMS" }).title, "CMS");
  assert.equal(mergeMeta(content.meta, { title: "CMS" }).description, content.meta.description);
});
