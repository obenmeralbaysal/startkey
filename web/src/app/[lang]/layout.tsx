import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackToTop } from "@/components/layout/BackToTop";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Preloader } from "@/components/layout/Preloader";
import { SeminarBar } from "@/components/layout/SeminarBar";
import { StructuredData } from "@/components/layout/StructuredData";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import { SiteBehaviors } from "@/components/layout/SiteBehaviors";
import { SitePopup } from "@/components/layout/SitePopup";
import { ThemeStyles } from "@/components/layout/ThemeStyles";
import "@/styles/globals.css";
import "@/styles/subpages.css";
import "@/styles/watermark-badge.css";
import { getHomepageContent } from "@/content/homepage";
import { fetchUpcomingSeminarCount } from "@/lib/api";
import { isLocale, locales, type Locale } from "@/lib/locales";
import {
  analyticsOf,
  analyticsTags,
  contactOf,
  fetchSiteCms,
  footerBlockOf,
  footerContactOrDefault,
  legalOf,
  menuFooterOf,
  menuHeaderOf,
  menuOrDefault,
  mergeMeta,
  popupItems,
  publicContactLines,
  seoOf,
  socialOf,
} from "@/lib/site-cms";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

/**
 * Only the head tags the reference website publishes for the requested language. The
 * German version, for example, has no description or Open Graph title, so none is
 * rendered here either.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) {
    return {};
  }
  const content = getHomepageContent(lang);
  const cms = await fetchSiteCms(lang);
  const meta = mergeMeta(content.meta, seoOf(cms));

  return {
    title: meta.title,
    description: meta.description ?? null,
    keywords: meta.keywords ?? null,
    robots: meta.robots ?? null,
    icons: meta.favicon
      ? { shortcut: [{ url: meta.favicon, type: "image/x-icon" }] }
      : null,
    openGraph: {
      title: meta.ogTitle ?? undefined,
      description: meta.ogDescription ?? undefined,
      images: meta.ogImage ? [meta.ogImage] : undefined,
    },
    twitter: {
      title: meta.twitterTitle ?? undefined,
      description: meta.twitterDescription ?? undefined,
      images: meta.twitterImage ? [meta.twitterImage] : undefined,
    },
    alternates: {
      languages: Object.fromEntries(
        meta.alternates.map(({ hreflang, href }) => [hreflang, href]),
      ),
    },
    other: meta.siteTitle ? { title: meta.siteTitle } : {},
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }
  const locale = lang as Locale;
  const content = getHomepageContent(locale);
  const cms = await fetchSiteCms(locale);
  content.seminarBar = {
    ...content.seminarBar,
    count: await fetchUpcomingSeminarCount(locale),
  };
  const menu = menuOrDefault(content.nav, menuHeaderOf(cms));
  const contact = contactOf(cms);
  const footer = footerContactOrDefault(content.footer, contact, socialOf(cms), footerBlockOf(cms), menuFooterOf(cms), legalOf(cms), locale);
  const contactLines = publicContactLines(contact, locale);

  return (
    <html lang={content.htmlLang}>
      <head>
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <StructuredData blocks={content.structuredData} />
        <ThemeStyles />
      </head>
      <body>
        <SeminarBar content={content.seminarBar} />
        <div className="min-h-screen">
          <Header content={content} locale={locale} cmsMenu={menu} />
          {children}
          <Footer
            content={content}
            descriptionHtml={footer.descriptionHtml === content.footer.descriptionHtml ? undefined : footer.descriptionHtml}
            copyrightHtml={footer.copyrightHtml === content.footer.copyrightHtml ? undefined : footer.copyrightHtml}
            mapLink={footer.mapLink === content.footer.mapLink ? undefined : footer.mapLink}
            social={footer.social === content.footer.social ? undefined : footer.social}
            widgets={footer.widgets === content.footer.widgets ? undefined : footer.widgets}
            contactLines={contactLines.length > 0 ? contactLines : undefined}
          />
        </div>
        <SiteAnalytics ids={analyticsTags(analyticsOf(cms))} />
        <SitePopup popups={popupItems(cms)} locale={locale} />
        <BackToTop />
        <Preloader />
        <SiteBehaviors />
      </body>
    </html>
  );
}
