"use client";

import { useEffect, useState } from "react";

import { OfficeError, officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { contactHidden, officeLabelOf, sortOwnOfficeFirst, type MatchRow } from "@/lib/inter-office-matching";

export function Matches() {
  const { officeId, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [demands, setDemands] = useState<OfficeRecord[] | undefined>();
  const [openId, setOpenId] = useState<number | null>(null);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    officeCall("matches?kind=demands", officeId)
      .then((payload) => {
        if (!cancelled) setDemands(rows(payload));
      })
      .catch((error) => {
        if (!cancelled) {
          setDemands([]);
          notice(error instanceof Error ? error.message : "Eşleşmeler yüklenemedi.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, notice]);

  async function openDemand(id: number) {
    if (pending) return;
    if (openId === id) {
      setOpenId(null);
      setMatches([]);
      return;
    }
    setPending(true);
    try {
      const payload = await officeCall(`demands/matches?id=${id}`, officeId);
      setOpenId(id);
      setMatches(sortOwnOfficeFirst(rows(payload) as MatchRow[], officeId));
    } catch (error) {
      notice(error instanceof OfficeError || error instanceof Error ? error.message : "Eşleşmeler yüklenemedi.");
    } finally {
      setPending(false);
    }
  }

  async function requestCollaboration(portfolioId: number) {
    if (!openId || pending) return;
    setPending(true);
    try {
      await officeCall("collaboration-requests", officeId, {
        method: "POST",
        body: { portfolio_id: portfolioId, demand_id: openId },
      });
      notice("İşbirliği isteği gönderildi.");
    } catch (error) {
      notice(error instanceof OfficeError || error instanceof Error ? error.message : "İstek gönderilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <PageFrame title={copy.matches}>
      {demands === undefined ? <p className="glass-muted">Yükleniyor…</p> : null}
      {demands && demands.length === 0 ? <p className="glass-muted">Eşleşme yok.</p> : null}
      <div className="glass-stack" data-screen="matches">
        {(demands ?? []).map((demand) => {
          const id = Number(demand.id ?? 0);
          if (!id) return null;
          const title = text(demand, ["title", "notes", "type"]) || `Talep #${id}`;
          return (
            <section className="glass-card" key={id}>
              <div className="glass-actions">
                <strong>{title}</strong>
                <button className="glass-btn-lite" type="button" onClick={() => { void openDemand(id); }}>
                  {openId === id ? "Gizle" : "Eşleşmeler"}
                </button>
              </div>
              {openId === id ? (
                <ul className="glass-stack">
                  {matches.map((row) => {
                    const portfolioId = Number(row.id ?? 0);
                    const label = officeLabelOf(row, officeId);
                    const hide = contactHidden(row, officeId);
                    return (
                      <li className="glass-card" key={portfolioId}>
                        <p>{String(row.title ?? `Portföy #${portfolioId}`)}</p>
                        {label ? <p className="glass-muted">{label}</p> : null}
                        {hide ? <p className="glass-muted">İletişim gizli</p> : null}
                        {hide ? (
                          <button className="glass-btn" type="button" disabled={pending} onClick={() => { void requestCollaboration(portfolioId); }}>
                            İşbirliği iste
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </PageFrame>
  );
}
