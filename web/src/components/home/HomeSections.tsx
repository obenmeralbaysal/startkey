import { Fragment } from "react";

import { AboutBrand } from "@/components/home/AboutBrand";
import { AboutOwnOffice, AboutWhyFranchise } from "@/components/home/AboutFranchise";
import { AddListing } from "@/components/home/AddListing";
import { CmsSlider } from "@/components/home/CmsSlider";
import { Counters } from "@/components/home/Counters";
import { Faq } from "@/components/home/Faq";
import { FeaturedProperties } from "@/components/home/FeaturedProperties";
import { HeroSearch } from "@/components/home/HeroSearch";
import { SuccessLists, Testimonials } from "@/components/home/CmsHomeBlocks";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Newsletter } from "@/components/home/Newsletter";
import { OfficeMapSection } from "@/components/home/OfficeMapSection";
import { PopularCities } from "@/components/home/PopularCities";
import { VideoPromo } from "@/components/home/VideoPromo";
import { popularCityCards } from "@/content/popular-cities";
import type { HomepageData } from "@/lib/api";
import type { Locale } from "@/lib/locales";
import { DEFAULT_HOME_ORDER, type CmsSuccessList, type CmsTestimonial, type MergedHomepage } from "@/lib/site-cms";

export function HomeSections({
  content,
  data,
  locale,
  testimonials,
  successLists,
}: {
  content: MergedHomepage;
  data: HomepageData;
  locale: Locale;
  testimonials: CmsTestimonial[];
  successLists: CmsSuccessList[];
}) {
  const plan = content.homeSections ?? DEFAULT_HOME_ORDER.map((key) => ({ key, visible: true }));
  const visible = new Set(plan.filter((section) => section.visible).map((section) => section.key));
  let heroShown = false;

  return (
    <>
      {plan.map((section) => {
        if (!section.visible) return null;
        if (section.key === "heroSearch") {
          if (heroShown) return null;
          heroShown = true;
          return (
            <div key="hero-search">
              {content.cmsSlides && content.cmsSlides.length > 0 ? <CmsSlider slides={content.cmsSlides} /> : null}
              <HeroSearch content={content.heroSearch} locale={locale} />
            </div>
          );
        }
        if (section.key === "hero" || section.key === "search") {
          const showHero = visible.has("hero");
          const showSearch = visible.has("search");
          if (section.key === "hero" && !showHero) return null;
          if (section.key === "search" && (showHero || !showSearch)) return null;
          if (heroShown) return null;
          heroShown = true;
          return (
            <div key="hero-search">
              {content.cmsSlides && content.cmsSlides.length > 0 ? <CmsSlider slides={content.cmsSlides} /> : null}
              <HeroSearch content={content.heroSearch} locale={locale} />
            </div>
          );
        }
        if (section.key === "counters") return <Counters key={section.key} stats={data.stats} />;
        if (section.key === "offices") return <OfficeMapSection key={section.key} offices={data.offices} locale={locale} />;
        if (section.key === "featured") {
          return <FeaturedProperties key={section.key} titleHtml={content.featured.titleHtml} properties={data.featuredProperties} />;
        }
        if (section.key === "about") {
          return (
            <Fragment key={section.key}>
              <AboutBrand content={content.about1} />
              <AboutOwnOffice content={content.about2} />
              <AboutWhyFranchise content={content.about3} />
            </Fragment>
          );
        }
        if (section.key === "about1") return <AboutBrand key={section.key} content={content.about1} />;
        if (section.key === "about2") return <AboutOwnOffice key={section.key} content={content.about2} />;
        if (section.key === "about3") return <AboutWhyFranchise key={section.key} content={content.about3} />;
        if (section.key === "howItWorks") return <HowItWorks key={section.key} content={content.howItWorks} />;
        if (section.key === "addListing") return <AddListing key={section.key} content={content.addListing} />;
        if (section.key === "video") return <VideoPromo key={section.key} content={content.videoPromo} />;
        if (section.key === "cities") return <PopularCities key={section.key} content={content.cities} cities={popularCityCards(locale, data.popularCities)} />;
        if (section.key === "testimonials") return <Testimonials key={section.key} items={testimonials} />;
        if (section.key === "successLists") return <SuccessLists key={section.key} items={successLists} />;
        if (section.key === "faq") return <Faq key={section.key} content={content.faq} />;
        if (section.key === "newsletter") return <Newsletter key={section.key} content={content.newsletter} locale={locale} />;
        return null;
      })}
    </>
  );
}
