"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { FranchiseDesk } from "@/components/portal/FranchiseDesk";
import { BulkScreen } from "@/components/portal/desk/p12/bulk";
import { EmailScreen } from "@/components/portal/desk/p12/email";
import { MessagesScreen } from "@/components/portal/desk/p12/messages";
import { BasvurularScreen } from "@/components/portal/desk/applications";
import { BolgelerScreen } from "@/components/portal/desk/bolgeler/BolgelerScreen";
import { EkipScreen } from "@/components/portal/desk/ekip/EkipScreen";
import { DeskPortfolioScreen } from "@/components/portal/desk/import-review";
import { InboxScreen } from "@/components/portal/desk/p4/InboxScreen";
import { ReviewsScreen } from "@/components/portal/desk/p4/ReviewsScreen";
import { WebsiteScreen } from "@/components/portal/desk/website/WebsiteScreen";
import { DeskDenied, PanelScreen } from "@/components/portal/desk/panel";
import { AwardsDesk, ClubsDesk, EducationDesk } from "@/components/portal/desk/education/screens";
import { IntegrationDesk } from "@/components/portal/desk/p8/screen";
import { DeskDemands } from "@/components/portal/desk/demands/DeskDemands";
import { DeskReports } from "@/components/portal/desk/reports/DeskReports";
import { FinanceDesk } from "@/components/portal/desk/finance/FinanceDesk";
import { DuesApp } from "@/components/portal/dues";
import { useOffice } from "@/components/portal/office/ui";
import type { DeskSection, OfficeTab } from "@/lib/desk-routes";
import { canReadDeskDemands, type HqDeskAccount } from "@/lib/desk-shell";
import { canWriteEducation } from "@/lib/education";
import type { Locale } from "@/lib/locales";

export type DeskScreenProps = {
  officeId: string | null;
  officeTab: OfficeTab | null;
  namedTab: string | null;
  user: HqDeskAccount;
  lang: Locale;
  canWrite: boolean;
  notice: (message: string) => void;
};

/** P1–P15: add ONE line per new DESK_SECTION_DEFS section. */
export const DESK_SCREENS: Record<DeskSection, (props: DeskScreenProps) => ReactNode> = {
  panel: ({ lang, user, canWrite }) => <PanelScreen lang={lang} isAdmin={user.is_admin} role={user.role} canDecide={canWrite} />,
  basvurular: ({ canWrite, user, officeId, namedTab, lang }) => (
    <BasvurularScreen applicationId={officeId} namedTab={namedTab} canWrite={canWrite} showPackage={user.is_admin} lang={lang} />
  ),
  ofisler: ({ officeId, officeTab, canWrite }) => <FranchiseDesk officeId={officeId} officeTab={officeTab} searchable readOnly={!canWrite} />,
  ekip: ({ canWrite }) => (canWrite ? <EkipScreen /> : <DeskDenied />),
  bolgeler: ({ canWrite }) => (canWrite ? <BolgelerScreen /> : <DeskDenied />),
  portfoyler: ({ canWrite }) => <DeskPortfolioScreen readOnly={!canWrite} />,
  raporlar: ({ canWrite }) => (canWrite ? <DeskReports /> : <DeskDenied />),
  finans: ({ canWrite, notice }) => (canWrite ? <FinanceDesk notice={notice} /> : <DeskDenied />),
  aidat: ({ canWrite, officeId, lang, notice }) => (canWrite ? <DuesApp officeId={officeId} canWrite={canWrite} lang={lang} onNotice={notice} /> : <DeskDenied />),
  egitim: ({ notice, user }) => <EducationDesk canWrite={canWriteEducation(user)} notice={notice} />,
  oduller: ({ notice, user }) => <AwardsDesk canWrite={canWriteEducation(user)} notice={notice} isAdmin={user.is_admin} />,
  kulupler: ({ notice, user }) => <ClubsDesk canWrite={canWriteEducation(user)} notice={notice} />,
  entegrasyon: ({ canWrite }) => <IntegrationDesk canWrite={canWrite} />,
  bildirimler: ({ canWrite }) => (canWrite ? <BulkScreen mode="hq" /> : <DeskDenied />),
  mesajlar: () => <MessagesScreen />,
  eposta: () => <EmailScreen />,
  talepler: ({ canWrite, user }) => (canReadDeskDemands({ canSeeHq: canWrite, role: user.role }) ? <DeskDemands staff={!canWrite && user.role === "franchise_staff"} /> : <DeskDenied />),
  "gelen-kutusu": ({ canWrite }) => (canWrite ? <InboxScreen /> : <DeskDenied />),
  yorumlar: ({ canWrite }) => (canWrite ? <ReviewsScreen /> : <DeskDenied />),
  website: ({ canWrite, namedTab, lang, user }) => (canWrite ? <WebsiteScreen tab={namedTab} lang={lang} isSuperAdmin={user.is_admin} user={user} /> : <DeskDenied />),
};

export function DeskScreen({
  section,
  officeId,
  officeTab,
  namedTab = null,
  user,
}: {
  section: DeskSection;
  officeId: string | null;
  officeTab: OfficeTab | null;
  namedTab?: string | null;
  user: HqDeskAccount;
}) {
  const params = useSearchParams();
  const lang = (params.get("lang") === "en" || params.get("lang") === "de" ? params.get("lang") : "tr") as Locale;
  const canWrite = user.canSeeHq;
  const { notice } = useOffice();
  const Screen = DESK_SCREENS[section];
  return <Screen officeId={officeId} officeTab={officeTab} namedTab={namedTab} user={user} lang={lang} canWrite={canWrite} notice={notice} />;
}
