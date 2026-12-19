import type { ReactNode } from "react";

import { Activities } from "./activities";
import { Meetings } from "./meetings";
import { Tasks } from "./tasks";
import { OfficeGmDocuments } from "@/components/portal/desk/website/OfficeGmDocuments";

export type OfficeScreenProps = { parts: string[]; tab: string };

/** P1–P15: add ONE line here per new office section: "<url-segment>": Component */
export const OFFICE_SCREENS: Readonly<Record<string, (props: OfficeScreenProps) => ReactNode>> = {
  tasks: Tasks,
  meetings: Meetings,
  activities: Activities,
  "gm-dosyalar": OfficeGmDocuments,
};

/**
 * Office menu items are built by role in `officeMenu` (`web/src/lib/portal-ux.ts`), not a static list.
 * Wiring an append here would touch that function and its tests, so this stays empty and unwired.
 * A package that needs a menu row adds it in `officeMenu` next to the matching role check.
 */
export const OFFICE_MENU_ENTRIES: readonly [] = [];
