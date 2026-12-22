"use client";

import { usePathname } from "next/navigation";

import { DeskScreen } from "@/components/portal/desk/screens";
import { HqDeskShell } from "@/components/portal/desk/HqDeskShell";
import { deskRouteFromPathname } from "@/lib/desk-route-path";
import { parseDeskParts, type DeskSection, type OfficeTab } from "@/lib/desk-routes";

export function DeskApp({ section, officeId, officeTab, namedTab = null }: { section: DeskSection; officeId: string | null; officeTab: OfficeTab | null; namedTab?: string | null }) {
  // Browser Back/Forward can restore a cached render whose server props belong
  // to the previous desk page. The address bar is the source of truth.
  const pathname = usePathname();
  const fromPath = deskRouteFromPathname(pathname ?? "", parseDeskParts);
  const route = fromPath ?? { section, officeId, officeTab, namedTab };
  return (
    <HqDeskShell current={route.section} screen={"desk-" + route.section}>
      {(user) => <DeskScreen section={route.section} officeId={route.officeId} officeTab={route.officeTab} namedTab={route.namedTab ?? null} user={user} />}
    </HqDeskShell>
  );
}
