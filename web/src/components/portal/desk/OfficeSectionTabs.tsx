"use client";

import Link from "next/link";

import { deskPath, type OfficeTab } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

export const OFFICE_SECTION_TABS: readonly [OfficeTab, string][] = [
  ["genel", "Genel bilgi"],
  ["danismanlar", "Danışmanlar"],
  ["gorseller", "Görseller"],
  ["paket", "Paket-limit"],
  ["aidat", "Aidat"],
];

export function OfficeSectionTabs({ officeId, current }: { officeId: number; current: OfficeTab }) {
  return (
    <nav className="desk-office-tabs" aria-label="Ofis bölümleri">
      {OFFICE_SECTION_TABS.map(([id, label]) => (
        <Link
          key={id}
          className="desk-office-tab"
          href={withLang(deskPath("ofisler", officeId, id))}
          aria-current={current === id ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
