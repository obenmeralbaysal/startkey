"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { OfficeError, officeCall, rows, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { locationParts, matchScore, moneyText } from "@/lib/portfolio-detail";
import { withLang } from "@/lib/portal-ux";

import styles from "./demand-form.module.css";

/** Portfolios that match a saved demand. Reonix computes matches only for saved demands. */
export function DemandMatches({ demandId }: { demandId: string }) {
  const { officeId, locale, notice } = useOffice();
  const [list, setList] = useState<OfficeRecord[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState("");
  const [asked, setAsked] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setList(null);
    setError("");
    officeCall(`demands/${demandId}/matches`, officeId)
      .then((payload) => {
        if (!cancelled) setList(rows(payload));
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setError(failure instanceof OfficeError && failure.status === 403
          ? "Bu talebin eşleşmelerini görüntüleme yetkiniz yok."
          : "Eşleşmeler yüklenemedi.");
      });
    return () => {
      cancelled = true;
    };
  }, [demandId, officeId, version]);

  async function collaborate(portfolioId: string) {
    if (pending) return;
    setPending(portfolioId);
    try {
      await officeCall("collaboration-requests", officeId, { method: "POST", body: { portfolio_id: Number(portfolioId), demand_id: Number(demandId) } });
      setAsked((current) => [...current, portfolioId]);
      notice("İşbirliği isteği gönderildi.");
    } catch (failure) {
      notice(`Hata: ${failure instanceof Error && failure.message ? failure.message : "İstek gönderilemedi."}`);
    } finally {
      setPending("");
    }
  }

  return (
    <div className={styles.block} data-list="demand-matches">
      <h3>Eşleşen portföyler{list && list.length > 0 ? ` (${list.length})` : ""}</h3>
      {list === null && !error ? <p className={styles.hint} role="status">Eşleşmeler aranıyor…</p> : null}
      {error ? (
        <p className={styles.error} role="alert">{error} <button className="glass-btn-lite" type="button" onClick={() => setVersion((value) => value + 1)}>Tekrar dene</button></p>
      ) : null}
      {list?.length === 0 ? <p className={styles.hint}>Şu anda eşleşen portföy yok. Uygun bir portföy eklendiğinde burada görünür.</p> : null}
      {list?.map((row) => {
        const id = String(row.id ?? "");
        const masked = row.is_masked === true;
        const facts = [moneyText(row.price, row.currency), locationParts(row).join(" / ")].filter(Boolean).join(" · ");
        const agent = typeof row.agent_name === "string" ? row.agent_name.trim() : "";
        const refused = row.collaboration_status === "rejected";
        const requested = asked.includes(id) || typeof row.collaboration_status === "string";
        return (
          <div className={styles.match} key={id}>
            <div>
              {masked
                ? <strong>{String(row.title ?? `Portföy #${id}`)}</strong>
                : <Link href={withLang(`/portal/office/portfolios/${id}`, locale)}><strong>{String(row.title ?? `Portföy #${id}`)}</strong></Link>}
              {facts ? <span className={styles.hint}>{facts}</span> : null}
              {agent ? <span className={styles.hint}>Danışman: {agent}</span> : null}
              {masked ? (
                <div className="glass-actions">
                  <button className="glass-btn-lite" type="button" disabled={requested || pending === id} onClick={() => void collaborate(id)}>{refused ? "İşbirliği reddedildi" : requested ? "İşbirliği istendi" : "İşbirliği iste"}</button>
                </div>
              ) : null}
            </div>
            {matchScore(row) ? <span className={styles.score} aria-label={`Uyum ${matchScore(row)}`}>{matchScore(row)}</span> : null}
          </div>
        );
      })}
    </div>
  );
}
