import { Suspense } from "react";
import { notFound } from "next/navigation";

import { DeskApp } from "@/components/portal/desk/DeskApp";
import { parseDeskParts } from "@/lib/desk-routes";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export const dynamic = "force-dynamic";

export default async function DeskPage({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section } = await params;
  const route = parseDeskParts(section ?? []);
  if (route === null) notFound();
  return (
    <Suspense
      fallback={
        <main className="glass-loading" aria-busy="true">
          <img className="glass-logo" alt="Startkey" src={STARTKEY_LOGO_SRC} />
          <span className="glass-spinner" />
        </main>
      }
    >
      <DeskApp section={route.section} officeId={route.officeId} officeTab={route.officeTab} namedTab={route.namedTab ?? null} />
    </Suspense>
  );
}
