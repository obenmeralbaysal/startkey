import type { ReactNode } from "react";

import { CustomerImportScreen } from "@/components/portal/office/screens/customers/CustomerImportScreen";
import { CustomerReportScreen } from "@/components/portal/office/screens/customers/CustomerReportScreen";

export type OfficeScreenProps = { parts: string[]; tab: string };

/** P1–P15: add ONE line here per new office section: "<url-segment>": Component */
export const OFFICE_SCREENS: Readonly<Record<string, (props: OfficeScreenProps) => ReactNode>> = {
  "musteri-aktar": CustomerImportScreen,
  "musteri-raporu": CustomerReportScreen,
};

/**
 * Office menu items are built by role in `officeMenu` (`web/src/lib/portal-ux.ts`), not a static list.
 * Wiring an append here would touch that function and its tests, so this stays empty and unwired.
 * A package that needs a menu row adds it in `officeMenu` next to the matching role check.
 */
export const OFFICE_MENU_ENTRIES: readonly [] = [];
