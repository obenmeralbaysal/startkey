import { Suspense } from "react";

import { ContentApp } from "@/components/portal/content/ContentApp";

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
          <img className="glass-logo" alt="StartKey" src="/portal/img/startkey_logo.png" />
          <span className="glass-spinner" />
        </main>
      }
    >
      <ContentApp parts={tab ?? []} />
    </Suspense>
  );
}
