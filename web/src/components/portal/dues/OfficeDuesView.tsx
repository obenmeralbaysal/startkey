"use client";

import { useEffect, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { money, typeLabel, type DuesAging, type DuesMovement } from "@/components/portal/dues/api";

type BillingPayload = {
  balance?: number;
  overdue?: number;
  aging?: DuesAging;
  ledger?: DuesMovement[];
  currency?: string;
};

/** Owner/manager read-only office cari. Agents never see this screen. */
export function OfficeDuesView() {
  const { officeId, notice } = useOffice();
  const [data, setData] = useState<BillingPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    officeCall("hq/office/billing", officeId)
      .then((payload) => {
        if (cancelled) return;
        const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
        const inner = record.data && typeof record.data === "object" ? (record.data as BillingPayload) : (record as BillingPayload);
        setData(inner);
      })
      .catch((error: Error) => notice(`Hata: ${error.message}`));
    return () => {
      cancelled = true;
    };
  }, [officeId, notice]);

  const ledger = Array.isArray(data?.ledger) ? data.ledger : [];
  const currency = data?.currency ?? "TRY";

  return (
    <div data-screen="office-dues">
      <section className="glass-card">
        <h1>Aidat</h1>
        <p className="glass-muted">Ofisinizin merkez carisi. Tahsilat ve borçlandırma yalnızca merkez tarafından yapılır.</p>
        <div className="glass-kpis">
          <article className="glass-kpi">
            <small>Açık borç</small>
            <strong>{data ? money(Number(data.balance ?? 0), currency) : "—"}</strong>
          </article>
          <article className="glass-kpi">
            <small>Vadesi geçmiş</small>
            <strong>{data ? money(Number(data.overdue ?? 0), currency) : "—"}</strong>
          </article>
        </div>
      </section>
      <section className="glass-card">
        <h2>Hareketler</h2>
        {ledger.length === 0 ? (
          <p className="glass-muted">Henüz hareket yok.</p>
        ) : (
          <table className="glass-table">
            <thead>
              <tr>
                <th>Tür</th>
                <th>Açıklama</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Bakiye</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row.id}>
                  <td>{typeLabel(row.type)}</td>
                  <td>{row.description}</td>
                  <td>{row.debit ? money(Number(row.debit), currency) : "—"}</td>
                  <td>{row.credit ? money(Number(row.credit), currency) : "—"}</td>
                  <td>{money(Number(row.balance_after), currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
