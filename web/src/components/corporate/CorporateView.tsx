import type { ReactNode } from "react";

import { ArticleDetail } from "@/components/corporate/ArticleDetail";
import { ArticleList } from "@/components/corporate/ArticleList";
import { ConsultantDetail } from "@/components/corporate/ConsultantDetail";
import { ConsultantDetailDraft } from "@/components/corporate/ConsultantDetailDraft";
import { ConsultantList } from "@/components/corporate/ConsultantList";
import { ConsultantApplicationPage } from "@/components/corporate/ConsultantApplicationPage";
import { ContactPage } from "@/components/corporate/ContactPage";
import { FranchisePage } from "@/components/corporate/FranchisePage";
import { OfficeDetail } from "@/components/corporate/OfficeDetail";
import { OfficeList } from "@/components/corporate/OfficeList";
import { DocumentsPage } from "@/components/corporate/DocumentsPage";
import { PeopleList, PersonDetail } from "@/components/corporate/People";
import { AppraisalPage, CareerPage } from "@/components/corporate/PublicRequestForms";
import { PropertyDetail } from "@/components/corporate/PropertyDetail";
import { PropertyList } from "@/components/corporate/PropertyList";
import { ChampionsPage, CmsPage } from "@/components/corporate/StaticPages";
import { TrainingDetail } from "@/components/corporate/TrainingDetail";
import { TrainingList } from "@/components/corporate/TrainingList";
import type { CorporatePayload } from "@/lib/corporate";
import { isClassicConsultantLayout } from "@/lib/consultant-layout";
import { rewriteShareMarkup } from "@/lib/share-url";
import { CONTENT_OFFSET } from "@/lib/content-offset";
import type { Locale } from "@/lib/locales";
import { applyContactContent, contactOf, fetchSiteCms, legalOf, legalPageHtml, teamGroups, type CmsDocument } from "@/lib/site-cms";

export async function CorporateView({
  data,
  shareUrl,
  locale,
  layout,
}: {
  data: CorporatePayload;
  shareUrl: string;
  locale: Locale;
  layout?: string | string[];
}) {
  const needsCms = data.kind === "cms-page" || data.kind === "people-list" || data.kind === "documents" || data.kind === "contact";
  const cms = needsCms ? await fetchSiteCms(locale) : null;
  if (data.kind === "cms-page" && cms) {
    const html = legalPageHtml(data.key, legalOf(cms));
    if (html) data = { ...data, bodyHtml: html };
  }
  if (data.kind === "documents") {
    const documents = (cms?.documents?.items ?? []).filter((item): item is CmsDocument => !!item && typeof item.id === "number");
    return withPageKind(
      data.kind,
      <div className={CONTENT_OFFSET}>
        <DocumentsPage data={data} documents={documents} locale={locale} />
      </div>,
    );
  }
  if (data.kind === "career") {
    return withPageKind(
      data.kind,
      <div className={CONTENT_OFFSET}>
        <CareerPage data={data} locale={locale} />
      </div>,
    );
  }
  if (data.kind === "appraisal") {
    return withPageKind(
      data.kind,
      <div className={CONTENT_OFFSET}>
        <AppraisalPage data={data} locale={locale} />
      </div>,
    );
  }
  if (data.kind === "contact") {
    return withPageKind(data.kind, <ContactPage data={applyContactContent(data, contactOf(cms), locale)} locale={locale} />);
  }

  let inner = null;
  switch (data.kind) {
    case "cms-page":
      inner = <CmsPage data={{ ...data, bodyHtml: rewriteShareMarkup(data.bodyHtml, shareUrl) }} />;
      break;
    case "franchise":
      inner = <FranchisePage data={data} locale={locale} />;
      break;
    case "consultant-application":
      inner = <ConsultantApplicationPage data={data} locale={locale} />;
      break;
    case "article-list":
      inner = <ArticleList data={data} />;
      break;
    case "article-detail":
      inner = <ArticleDetail data={data} shareUrl={shareUrl} />;
      break;
    case "people-list":
      inner = <PeopleList data={data} groups={cms ? teamGroups(cms) : null} />;
      break;
    case "people-detail":
      inner = <PersonDetail data={data} />;
      break;
    case "champions":
      inner = <ChampionsPage data={data} />;
      break;
    case "training-list":
      inner = <TrainingList data={data} />;
      break;
    case "training-detail":
      inner = <TrainingDetail data={data} locale={locale} />;
      break;
    case "listing-list":
      inner = <PropertyList data={data} />;
      break;
    case "listing-detail":
      inner = <PropertyDetail data={data} locale={locale} />;
      break;
    case "office-list":
      inner = <OfficeList data={data} />;
      break;
    case "office-detail":
      inner = <OfficeDetail data={data} />;
      break;
    case "consultant-list":
      inner = <ConsultantList data={data} />;
      break;
    case "consultant-detail":
      inner = isClassicConsultantLayout(layout) ? (
        <ConsultantDetail data={data} locale={locale} />
      ) : (
        <ConsultantDetailDraft data={data} locale={locale} />
      );
      break;
    default:
      inner = null;
  }

  return withPageKind(data.kind, <div className={CONTENT_OFFSET}>{inner}</div>);
}

function withPageKind(kind: string, node: ReactNode) {
  return (
    <>
      <span data-page-kind={kind} hidden />
      {node}
    </>
  );
}
