"use client";

import Link from "next/link";

import { deskPath, type OfficeTab } from "@/lib/desk-routes";
import { OFFICE_TAB_DEFS } from "@/lib/desk-registry";
import { withLang } from "@/lib/portal-ux";

export const OFFICE_SECTION_TABS: readonly [OfficeTab, string][] = OFFICE_TAB_DEFS.map((tab) => [tab.id, tab.label]);

export function OfficeSectionTabs({ officeId, current }: { officeId: number; current: OfficeTab }) {
  return (
    <nav className="desk-office-tabs" aria-label="Ofis bölümleri">
      {OFFICE_TAB_DEFS.map((tab) => (
        <Link
          key={tab.id}
          className="desk-office-tab"
          href={withLang(deskPath("ofisler", officeId, tab.id))}
          aria-current={current === tab.id ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
