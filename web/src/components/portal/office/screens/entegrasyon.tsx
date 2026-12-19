"use client";

import { roleOf } from "@/components/portal/office/access";
import { useOffice } from "@/components/portal/office/ui";
import { IntegrationMatrix } from "@/components/portal/p8/IntegrationMatrix";
import { integrationAudience } from "@/lib/p8-integration";

export function IntegrationScreen({ parts, tab }: { parts: string[]; tab: string }) {
  void parts;
  void tab;
  const { office } = useOffice();
  return <IntegrationMatrix audience={integrationAudience(roleOf(office))} canWrite />;
}
