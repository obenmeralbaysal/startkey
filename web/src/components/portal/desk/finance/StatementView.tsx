"use client";

import { useEffect, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common";
import { financeGet } from "@/components/portal/desk/finance/api";
import { FinanceTable } from "@/components/portal/desk/finance/table";
import { Skeleton } from "@/components/portal/office/ui";
import {
  asRecord,
  defaultPeriod,
  formatDate,
  formatMoney,
  moneyNumber,
  rowsOf,
  statementTotalsMatch,
} from "@/lib/finance";

export function StatementView({
  load,
  onError,
}: {
  load: (period: { date_from: string; date_to: string }) => Promise<unknown>;
  onError?: (message: string) => void;
}) {
  const initial = defaultPeriod();
  const [dateFrom, setDateFrom] = useState(initial.date_from);
  const [dateTo, setDateTo] = useState(initial.date_to);
  const [body, setBody] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  const onErrorRef = useRef(onError);
  loadRef.current = load;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    setError("");
    loadRef.current({ date_from: dateFrom, date_to: dateTo })
      .then((next) => {
        if (!cancelled) setBody(statementOf(next));
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setBody(null);
          const message = reason.message || "Ekstre alınamadı.";
          setError(message);
          onErrorRef.current?.(`Hata: ${message}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dateFrom, dateTo, version]);

  const statement = asRecord(body);
  const office = asRecord(statement.office);
  const period = asRecord(statement.period);
  const rows = rowsOf(statement);
  const opening = moneyNumber(statement.opening_balance);
  const closing = moneyNumber(statement.closing_balance);
  const totals = asRecord(statement.totals);
  const ready = body !== undefined && body !== null && !error;
  const hasTotals = "debit" in totals || "credit" in totals;
  const mismatch = ready && statementTotalsMatch({
    opening_balance: opening,
    closing_balance: closing,
    ...(hasTotals ? { totals: { debit: moneyNumber(totals.debit), credit: moneyNumber(totals.credit) } } : {}),
    rows: rows.map((row) => ({
      debit: moneyNumber(row.debit),
      credit: moneyNumber(row.credit),
      balance: moneyNumber(row.balance),
    })),
  }) === false;

  const from = typeof period.from === "string" ? period.from : dateFrom;
  const to = typeof period.to === "string" ? period.to : dateTo;
  const code = typeof office.code === "string" ? office.code : "";

  return (
    <section className="sk-statement glass-card">
      <div className="sk-no-print sk-finance-actions">
        <label>
          Başlangıç
          <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
        </label>
        <label>
          Bitiş
          <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        </label>
        <button className="glass-btn" type="button" onClick={() => window.print()}>Yazdır/PDF</button>
      </div>
      <header>
        <h3>Cari Ekstre</h3>
        <p>{String(office.name ?? "Ofis")}{code ? ` · ${code}` : ""}</p>
        <p>{formatDate(from)} – {formatDate(to)}</p>
      </header>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((current) => current + 1)} /> : null}
      {mismatch ? <ErrorNote message="Ekstre toplamı tutmuyor." /> : null}
      {body === undefined && !error ? <Skeleton label="Ekstre yükleniyor" /> : null}
      {body ? (
        <>
          <p>Açılış bakiyesi: {formatMoney(opening)}</p>
          {rows.length === 0 ? <p className="glass-muted">Bu dönemde hareket yok.</p> : (
            <FinanceTable
              columns={[
                { key: "date", label: "Tarih", render: (row) => formatDate(typeof row.date === "string" ? row.date : "") },
                { key: "description", label: "Açıklama", render: (row) => String(row.description ?? "—") },
                { key: "document_no", label: "Evrak No", render: (row) => String(row.document_no ?? "—") },
                { key: "debit", label: "Borç", render: (row) => formatMoney(moneyNumber(row.debit)) },
                { key: "credit", label: "Alacak", render: (row) => formatMoney(moneyNumber(row.credit)) },
                { key: "balance", label: "Bakiye", render: (row) => formatMoney(moneyNumber(row.balance)) },
              ]}
              rows={rows}
              rowKey={(_row, index) => String(index)}
            />
          )}
          <p>Kapanış bakiyesi: {formatMoney(closing)}</p>
        </>
      ) : null}
    </section>
  );
}

function statementOf(body: unknown): unknown {
  const root = asRecord(body);
  const nested = asRecord(root.data);
  if ("opening_balance" in nested || "rows" in nested) return nested;
  return root;
}
