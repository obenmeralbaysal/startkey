import type { ReactNode } from "react";

import { EducationAwards } from "@/components/portal/office/screens/educationAwards";
import { IntegrationScreen } from "@/components/portal/office/screens/entegrasyon";
import { OfficeBulkScreen, OfficeEmailScreen, OfficeMessagesScreen } from "@/components/portal/office/screens/p12";
import { CustomerImportScreen } from "@/components/portal/office/screens/customers/CustomerImportScreen";
import { CustomerReportScreen } from "@/components/portal/office/screens/customers/CustomerReportScreen";
import { Activities } from "./activities";
import { Meetings } from "./meetings";
import { PortfolioTasksScreen } from "./p7-portfolio-tasks";
import { AdditionalServicesScreen } from "./p7-services";
import { PresentationsScreen } from "./p7-presentations";
import { ProjectsScreen } from "./p7-projects";
import { Tasks } from "./tasks";
import { OfficeGmDocuments } from "@/components/portal/desk/website/OfficeGmDocuments";

export type OfficeScreenProps = { parts: string[]; tab: string };

/** P1–P15: add ONE line here per new office section: "<url-segment>": Component */
export const OFFICE_SCREENS: Readonly<Record<string, (props: OfficeScreenProps) => ReactNode>> = {
  "egitim-odul": EducationAwards,
  entegrasyon: IntegrationScreen,
  "toplu-bildirim": OfficeBulkScreen,
  "mesajlar": OfficeMessagesScreen,
  "eposta": OfficeEmailScreen,
  "musteri-aktar": CustomerImportScreen,
  "musteri-raporu": CustomerReportScreen,
  tasks: Tasks,
  meetings: Meetings,
  activities: Activities,
  projects: ProjectsScreen,
  "additional-services": AdditionalServicesScreen,
  presentations: PresentationsScreen,
  "portfolio-tasks": PortfolioTasksScreen,
  "gm-dosyalar": OfficeGmDocuments,
};

/**
 * Office menu items are built by role in `officeMenu` (`web/src/lib/portal-ux.ts`), not a static list.
 * Wiring an append here would touch that function and its tests, so this stays empty and unwired.
 * A package that needs a menu row adds it in `officeMenu` next to the matching role check.
 */
export const OFFICE_MENU_ENTRIES: readonly [] = [];
