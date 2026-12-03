"use client";

import { ReosPortfoliosApp } from "@/components/portal/reos-portfolios/ReosPortfoliosApp";

export function ReosPortfoliosScreen(_props: { parts: string[]; tab: string }) {
  return <ReosPortfoliosApp mount="office" apiBase="/api/v1/portal/office/portfolios/reos" />;
}
