"use client";

import type { ReactNode } from "react";

import { ConsultantsTab } from "@/components/portal/desk/office/ConsultantsTab";
import { DuesTab } from "@/components/portal/desk/office/DuesTab";
import { GeneralTab } from "@/components/portal/desk/office/GeneralTab";
import { ImagesTab } from "@/components/portal/desk/office/ImagesTab";
import { PackageTab } from "@/components/portal/desk/office/PackageTab";
import type { OfficeTabScreenProps } from "@/components/portal/desk/office/types";
import type { OfficeTab } from "@/lib/desk-routes";

/** P1–P15: add ONE line per new OFFICE_TAB_DEFS id. */
export const OFFICE_TAB_SCREENS: Record<OfficeTab, (props: OfficeTabScreenProps) => ReactNode> = {
  genel: (props) => <GeneralTab {...props} />,
  danismanlar: (props) => <ConsultantsTab {...props} />,
  gorseller: (props) => <ImagesTab {...props} />,
  paket: (props) => <PackageTab {...props} />,
  aidat: (props) => <DuesTab {...props} />,
};
