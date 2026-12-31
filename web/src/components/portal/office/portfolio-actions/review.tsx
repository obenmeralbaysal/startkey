"use client";

import { useState } from "react";

import { isRecord, officeCall, one, type OfficeRecord } from "@/components/portal/office/api";
import { RemoteState, downloadDetailFile, useRemote } from "@/components/portal/office/portfolio-detail/shared";
import { useOffice } from "@/components/portal/office/ui";
import { isoToTurkishDate, reviewIssues, ruleRows, type ReviewDecision } from "@/lib/portfolio-actions";
import { complianceDocuments, moneyText } from "@/lib/portfolio-detail";
import { missingFieldsMessage } from "@/lib/missing-fields";

import styles from "./actions.module.css";

const STATUS: Record<string, string> = { approved: "Onaylı", pending: "Bekliyor", rejected: "Düzeltme istendi" };

export function ClosingReview({ id, portfolio, canReview, onDone }: { id: string; portfolio: OfficeRecord; canReview: boolean; onDone: () => void }) {
  const { officeId, notice } = useOffice();
  const stage = portfolio.type === "rent" ? "close_rent" : "close_sale";
  const waiting = portfolio.status === "pending_closing_approval";
  const remote = useRemote(waiting ? "portfolios/" + id + "/compliance-requirements?stage=" + stage : "");
  const [decisions, setDecisions] = useState<Record<number, ReviewDecision>>({});
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!waiting) return <p className="glass-muted">Bu portföy kapama onayı beklemiyor.</p>;

  const data = one(remote.data);
  const all = ruleRows(remote.data);
  const visible = all.filter(({ rule, item }) => rule.is_required === true || Boolean(item?.submitted_value || item?.file_path));
  const payload = isRecord(data?.pending_closing_payload) ? data.pending_closing_payload : isRecord(portfolio.pending_closing_payload) ? portfolio.pending_closing_payload : null;
  const documents = complianceDocuments(remote.data, id).filter((d) => d.path !== "");
  const buyer = payload && isRecord(payload.buyer) ? [payload.buyer.first_name, payload.buyer.last_name].filter(Boolean).join(" ") : "";

  async function download(path: string, name: string) {
    try { await downloadDetailFile(path, officeId, name); }
    catch (caught) { notice("Hata: " + (caught instanceof Error ? caught.message : "Dosya indirilemedi.")); }
  }

  async function send() {
    if (busy || !canReview) return;
    const issues = reviewIssues(visible, decisions);
    const pending = visible.filter(({ item }) => item?.status === "pending");
    const rejected = pending.some(({ rule }) => decisions[Number(rule.id)]?.status === "rejected");
    if (!rejected && !checked) issues.push("İnceleme onayı");
    if (issues.length) { setError(missingFieldsMessage(issues)); return; }
    setBusy(true);
    setError("");
    try {
      const result = pending.length === 0
        ? await officeCall("portfolios/" + id + "/finalize-closing", officeId, { method: "POST", body: {} })
        : await officeCall("portfolios/" + id + "/compliance-requirements/batch-review", officeId, {
            method: "POST",
            body: {
              stage,
              finalize: !rejected,
              reviews: pending.map(({ rule }) => {
                const d = decisions[Number(rule.id)];
                return { requirement_id: Number(rule.id), status: d.status, rejection_reason: d.status === "rejected" ? (d.rejection_reason ?? "").trim() : undefined };
              }),
            },
          });
      notice(typeof result.message === "string" ? result.message : rejected ? "Düzeltme notları gönderildi." : "Kapanış onaylandı.");
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "İşlem tamamlanamadı.");
      setBusy(false);
    }
  }

  const rejected = visible.some(({ rule, item }) => item?.status === "pending" && decisions[Number(rule.id)]?.status === "rejected");

  return (
    <div className={styles.stack}>
      <RemoteState remote={remote} empty="" isEmpty={false} />
      {payload ? (
        <section className="glass-form">
          <h3>Kapanış bilgileri</h3>
          <dl className={styles.summary}>
            {buyer ? <><dt>{stage === "close_rent" ? "Kiracı" : "Alıcı"}</dt><dd>{buyer}</dd></> : null}
            <dt>Kapanış fiyatı</dt><dd>{moneyText(payload.closing_price, portfolio.currency) || "—"}</dd>
            <dt>Hizmet bedeli</dt><dd>{moneyText(payload.closing_commission, portfolio.currency) || "—"}</dd>
            <dt>Kapanış tarihi</dt><dd>{isoToTurkishDate(payload.closed_at) || "—"}</dd>
            <dt>Fatura</dt><dd>{payload.invoice_issued === true || payload.invoice_issued === 1 || payload.invoice_issued === "1" ? "Fatura var" : "Fatura yok"}</dd>
          </dl>
        </section>
      ) : null}
      {!remote.loading && !remote.error ? (
        <section className={styles.stack}>
          <h3 className={styles.subhead}>Kapanış evrakları</h3>
          {visible.length === 0 ? <p className="glass-muted">Kapanış evrakı yok.</p> : null}
          <ul className={styles.reviewList}>
            {visible.map(({ rule, item }) => {
              const ruleId = Number(rule.id);
              const d = decisions[ruleId];
              const label = String(rule.label ?? "Evrak");
              const files = documents.filter((doc) => doc.title === label);
              return (
                <li key={ruleId}>
                  <div className={styles.rowHead}>
                    <strong>{label}</strong>
                    <span className="ux-port-pill">{item ? STATUS[String(item.status)] ?? String(item.status ?? "") : "Gönderilmedi"}</span>
                  </div>
                  {item?.submitted_value && rule.input_type !== "file" ? <p className="glass-muted">{rule.input_type === "date" ? isoToTurkishDate(item.submitted_value) : String(item.submitted_value)}</p> : null}
                  {item?.status === "rejected" && item.rejection_reason ? <p className="glass-muted">{String(item.rejection_reason)}</p> : null}
                  {files.map((doc) => <div key={doc.id}><button type="button" className="glass-btn-lite" onClick={() => { void download(doc.path, doc.fileName); }}>{doc.fileName} · İndir</button></div>)}
                  {canReview && item?.status === "pending" ? (
                    <>
                      <div className={styles.inline} role="group" aria-label={label + " incelemesi"}>
                        <label className={styles.check}><input type="radio" name={"review-" + ruleId} checked={d?.status === "approved"} disabled={busy} onChange={() => setDecisions((c) => ({ ...c, [ruleId]: { status: "approved" } }))} />Onayla</label>
                        <label className={styles.check}><input type="radio" name={"review-" + ruleId} checked={d?.status === "rejected"} disabled={busy} onChange={() => setDecisions((c) => ({ ...c, [ruleId]: { status: "rejected", rejection_reason: "" } }))} />Düzeltme iste</label>
                      </div>
                      {d?.status === "rejected" ? (
                        <label className={styles.labeled}><span>Düzeltme nedeni *</span>
                          <textarea value={d.rejection_reason ?? ""} minLength={3} maxLength={2000} disabled={busy} onChange={(event) => setDecisions((c) => ({ ...c, [ruleId]: { status: "rejected", rejection_reason: event.target.value } }))} />
                        </label>
                      ) : null}
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {canReview ? (
            <div className={styles.stack}>
              {!rejected ? <label className={styles.check}><input type="checkbox" checked={checked} disabled={busy} onChange={(event) => setChecked(event.target.checked)} />Finansal rakamları, tahsilat dekontunu ve sözleşmeyi inceledim, onaylıyorum.</label> : null}
              {error ? <p className="glass-notice" data-tone="error" role="alert">{error}</p> : null}
              <div className={styles.inline}>
                <button className="glass-btn" type="button" disabled={busy} onClick={() => { void send(); }}>{busy ? "Gönderiliyor" : rejected ? "Düzeltme Notlarını Danışmana Gönder" : "Kapanışı Onayla"}</button>
              </div>
            </div>
          ) : <p className="glass-muted">Evraklar kontrol bekliyor.</p>}
        </section>
      ) : null}
    </div>
  );
}
