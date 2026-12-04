"use client";

import { IntegrationMatrix } from "@/components/portal/p8/IntegrationMatrix";

export function IntegrationDesk({ canWrite }: { canWrite: boolean }) {
  return <IntegrationMatrix audience="hq" canWrite={canWrite} />;
}
