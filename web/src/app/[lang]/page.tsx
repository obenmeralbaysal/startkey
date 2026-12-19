import { notFound } from "next/navigation";

import { HomeSections } from "@/components/home/HomeSections";
import { getHomepageContent } from "@/content/homepage";
import { fetchHomepageData } from "@/lib/api";
import { isLocale, type Locale } from "@/lib/locales";
import { fetchSiteCms, mergeHomepage, type CmsSuccessList, type CmsTestimonial } from "@/lib/site-cms";

/**
 * Rendered per request, like the reference website: the CRM-backed sections come from
 * the API rather than from a build-time snapshot. Repeated requests are served from
 * the fetch cache in `fetchHomepageData`.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }
  const locale = lang as Locale;
  const cms = await fetchSiteCms(locale);
  const content = mergeHomepage(getHomepageContent(locale), cms);
  const data = await fetchHomepageData(locale);
  const testimonials = (cms.testimonials?.items ?? []).filter((item): item is CmsTestimonial => !!item && typeof item.id === "number");
  const successLists = (cms.successLists?.items ?? []).filter((item): item is CmsSuccessList => !!item && typeof item.id === "number");

  return <HomeSections content={content} data={data} locale={locale} testimonials={testimonials} successLists={successLists} />;
}
