import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CorporateView } from "@/components/corporate/CorporateView";
import { applyConsultantListingLabel } from "@/lib/consultant-listing-label";
import { fetchCorporatePage } from "@/lib/corporate";
import { isLocale, type Locale } from "@/lib/locales";
import { withSiteDocumentTitle } from "@/lib/site-document-title";
import { siteOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";

function publicPath(lang: string, segments: string[]): string {
  if (segments.length === 0) {
    return `/${lang}`;
  }
  return `/${lang}/${segments.join("/")}`;
}

function queryText(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function queryPage(query: { page?: string | string[]; pageIndex?: string | string[] }): number {
  const raw = queryText(query.page) || queryText(query.pageIndex);
  return Number(raw || 1) || 1;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; path: string[] }>;
  searchParams: Promise<{ page?: string; pageIndex?: string; searchText?: string } & Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { lang, path } = await params;
  const query = await searchParams;
  if (!isLocale(lang)) {
    return {};
  }

  const loaded = await fetchCorporatePage(
    lang,
    publicPath(lang, path),
    queryPage(query),
    queryText(query.searchText),
    query,
  );
  const data = loaded ? applyConsultantListingLabel(lang, loaded) : null;
  if (!data) {
    return {};
  }

  const meta = data.meta ?? {};
  const title = withSiteDocumentTitle(meta.title ?? data.breadcrumb.heading ?? "", lang);
  return {
    title,
    description: meta.description ?? null,
    openGraph: {
      title: meta.ogTitle ?? (title || undefined),
      images: meta.ogImage ? [meta.ogImage] : undefined,
    },
    alternates: {
      languages: data.alternates,
    },
  };
}

export default async function CorporateCatchAll({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; path: string[] }>;
  searchParams: Promise<{ page?: string; pageIndex?: string; searchText?: string } & Record<string, string | string[] | undefined>>;
}) {
  const { lang, path } = await params;
  const query = await searchParams;
  if (!isLocale(lang)) {
    notFound();
  }

  const locale = lang as Locale;
  const pathname = publicPath(locale, path);
  const loaded = await fetchCorporatePage(
    locale,
    pathname,
    queryPage(query),
    queryText(query.searchText),
    query,
  );

  if (!loaded) {
    notFound();
  }

  const data = applyConsultantListingLabel(locale, loaded);
  const origin = await siteOrigin();
  const sharePath = "urlPath" in data && typeof data.urlPath === "string" ? data.urlPath : pathname;

  return <CorporateView data={data} shareUrl={`${origin}${sharePath}`} locale={locale} layout={query.layout} />;
}
