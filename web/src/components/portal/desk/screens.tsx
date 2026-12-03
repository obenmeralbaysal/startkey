"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { FranchiseDesk } from "@/components/portal/FranchiseDesk";
import { DeskApplications } from "@/components/portal/desk/applications";
import { DeskConsultants, DeskPortfolios } from "@/components/portal/desk/hq-pages";
import { DeskDenied, PanelScreen } from "@/components/portal/desk/panel";
import { AwardsDesk, ClubsDesk, EducationDesk } from "@/components/portal/desk/education/screens";
import { DuesApp } from "@/components/portal/dues";
import { useOffice } from "@/components/portal/office/ui";
import type { DeskSection, OfficeTab } from "@/lib/desk-routes";
import type { HqDeskAccount } from "@/lib/desk-shell";
import { canWriteEducation } from "@/lib/education";
import type { Locale } from "@/lib/locales";

export type DeskScreenProps = {
  officeId: string | null;
  officeTab: OfficeTab | null;
  user: HqDeskAccount;
  lang: Locale;
  canWrite: boolean;
  notice: (message: string) => void;
};

/** P1–P15: add ONE line per new DESK_SECTION_DEFS section. */
export const DESK_SCREENS: Record<DeskSection, (props: DeskScreenProps) => ReactNode> = {
  panel: ({ lang, user, canWrite }) => <PanelScreen lang={lang} isAdmin={user.is_admin} role={user.role} canDecide={canWrite} />,
  basvurular: ({ canWrite, user }) => <DeskApplications canWrite={canWrite} showPackage={user.is_admin} />,
  ofisler: ({ officeId, officeTab, canWrite }) => <FranchiseDesk officeId={officeId} officeTab={officeTab} searchable readOnly={!canWrite} />,
  danismanlar: ({ canWrite }) => (canWrite ? <DeskConsultants /> : <DeskDenied />),
  portfoyler: ({ canWrite }) => (canWrite ? <DeskPortfolios /> : <DeskDenied />),
  aidat: ({ canWrite, officeId, lang, notice }) => (canWrite ? <DuesApp officeId={officeId} canWrite={canWrite} lang={lang} onNotice={notice} /> : <DeskDenied />),
  egitim: ({ notice, user }) => <EducationDesk canWrite={canWriteEducation(user)} notice={notice} />,
  oduller: ({ notice, user }) => <AwardsDesk canWrite={canWriteEducation(user)} notice={notice} isAdmin={user.is_admin} />,
  kulupler: ({ notice, user }) => <ClubsDesk canWrite={canWriteEducation(user)} notice={notice} />,
};

export function DeskScreen({
  section,
  officeId,
  officeTab,
  user,
}: {
  section: DeskSection;
  officeId: string | null;
  officeTab: OfficeTab | null;
  user: HqDeskAccount;
}) {
  const params = useSearchParams();
  const lang = (params.get("lang") === "en" || params.get("lang") === "de" ? params.get("lang") : "tr") as Locale;
  const canWrite = user.canSeeHq;
  const { notice } = useOffice();
  const Screen = DESK_SCREENS[section];
  return <Screen officeId={officeId} officeTab={officeTab} user={user} lang={lang} canWrite={canWrite} notice={notice} />;
}
