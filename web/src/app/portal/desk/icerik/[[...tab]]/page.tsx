import { Suspense } from "react";

import { ContentApp } from "@/components/portal/content/ContentApp";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export const dynamic = "force-dynamic";

export default async function ContentPage({
  params,
}: {
  params: Promise<{ tab?: string[] }>;
}) {
  const { tab } = await params;
  return (
    <Suspense
      fallback={
        <main className="glass-loading" aria-busy="true">
          <img className="glass-logo" alt="Startkey" src={STARTKEY_LOGO_SRC} />
          <span className="glass-spinner" />
        </main>
      }
    >
      <ContentApp parts={tab ?? []} />
    </Suspense>
  );
}
