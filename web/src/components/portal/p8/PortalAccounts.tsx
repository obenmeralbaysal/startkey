"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import {
  ACCOUNT_PENDING,
  DRY_RUN_NOTICE,
  accountLinkText,
  isDryRun,
  parseChannels,
  type PortalChannel,
} from "@/lib/p8-integration";

export function PortalAccounts() {
  const { officeId } = useOffice();
  const [channels, setChannels] = useState<PortalChannel[] | null>(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError("");
    officeCall("portal-channels", officeId)
      .then((payload) => {
        if (!cancelled) setChannels(parseChannels(payload));
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setChannels([]);
          setError(caught instanceof Error && caught.message.trim() ? caught.message : "Portal hesapları alınamadı.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, token]);

  return (
    <section className="p8-accounts glass-card" aria-label="Portal hesapları">
      <h2>Portal hesapları</h2>
      {isDryRun(channels ?? []) ? <p className="glass-notice p8-banner" role="status">{DRY_RUN_NOTICE}</p> : null}
      {error ? <ErrorNote message={error} onRetry={() => setToken((value) => value + 1)} /> : null}
      {channels === null && !error ? <p className="glass-muted">Yükleniyor…</p> : null}
      {channels && channels.length === 0 && !error ? <EmptyState message="Tanımlı portal yok." /> : null}
      {channels?.map((channel) => (
        <article key={channel.key} className="p8-account">
          <h3>{channel.label}</h3>
          <p>{ACCOUNT_PENDING}</p>
          <p>{accountLinkText(channel.connected)}</p>
        </article>
      ))}
    </section>
  );
}
