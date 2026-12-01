"use client";

import { DeskScreen } from "@/components/portal/desk/screens";
import { HqDeskShell } from "@/components/portal/desk/HqDeskShell";
import type { DeskSection, OfficeTab } from "@/lib/desk-routes";

export function DeskApp({ section, officeId, officeTab }: { section: DeskSection; officeId: string | null; officeTab: OfficeTab | null }) {
  return (
    <HqDeskShell current={section} screen={`desk-${section}`}>
      {(user) => <DeskScreen section={section} officeId={officeId} officeTab={officeTab} user={user} />}
    </HqDeskShell>
  );
}
