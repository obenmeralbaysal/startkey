"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { officeCall } from "@/components/portal/office/api";
import { PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import { SCORE_PENDING_NOTE, scoreNote, stageCounts, type StageCount } from "@/lib/customers";

import styles from "./customers.module.css";

export function CustomerReportScreen() {
  const { officeId } = useOffice();
  const [rows, setRows] = useState<StageCount[] | null>(null);
  const [note, setNote] = useState(SCORE_PENDING_NOTE);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError("");
    officeCall("contacts/report", officeId)
      .then((payload) => {
        if (cancelled) return;
        setRows(stageCounts(payload));
        setNote(scoreNote(payload));
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setRows([]);
          setError(reason.message || "Müşteri raporu yüklenemedi.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, version]);

  return (
    <div className={styles.screen} data-screen="musteri-raporu">
      <PageFrame title="Müşteri Raporu">
        {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
        {rows === null && !error ? <Skeleton label="Rapor yükleniyor" /> : null}
        {rows && rows.length === 0 && !error ? <EmptyState message="Aşama sayısı yok." /> : null}
        {rows && rows.length > 0 ? (
          <>
            <p className="glass-notice">{note}</p>
            <div className="ux-table-wrap">
              <table className="ux-table">
                <thead>
                  <tr>
                    <th>Aşama</th>
                    <th>Adet</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <td data-label="Aşama">{row.label}</td>
                      <td data-label="Adet">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
