"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { financeGet } from "@/components/portal/desk/finance/api";
import { StatementView } from "@/components/portal/desk/finance/StatementView";
import { FinanceTable, Pager } from "@/components/portal/desk/finance/table";
import { Skeleton } from "@/components/portal/office/ui";
import { filtersToQuery, formatMoney, moneyNumber, rowsOf } from "@/lib/finance";

type Notice = (message: string) => void;

export function CariTab(_props: { notice: Notice }) {
  const [page, setPage] = useState(1);
  const [body, setBody] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [office, setOffice] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const query = filtersToQuery({}, [], { page: String(page), per_page: "20" });
    financeGet(`desk/finance/cari${query}`)
      .then((next) => {
        if (!cancelled) {
          setError("");
          setBody(next);
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setBody(null);
          setError(reason.message || "Cari listesi alınamadı.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [page, version]);

  if (office) {
    const officeId = String(office.office_id ?? "");
    return (
      <div>
        <p className="sk-no-print">
          <button className="glass-btn-lite" type="button" onClick={() => setOffice(null)}>Listeye dön</button>
        </p>
        <StatementView
          load={(period) => financeGet(`desk/finance/cari/${officeId}/statement${filtersToQuery(period, ["date_from", "date_to"])}`)}
        />
      </div>
    );
  }

  const rows = rowsOf(body);
  return (
    <div>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((current) => current + 1)} /> : null}
      {body === undefined && !error ? <Skeleton label="Cari listesi yükleniyor" /> : null}
      {body !== undefined && !error && rows.length === 0 ? <EmptyState message="Cari kaydı yok." /> : null}
      {rows.length > 0 ? (
        <FinanceTable
          columns={[
            { key: "office", label: "Ofis", render: (row) => String(row.office_name ?? "—") },
            { key: "place", label: "İl/İlçe", render: (row) => place(row) },
            { key: "debit", label: "Toplam Borç", render: (row) => formatMoney(moneyNumber(row.total_debit)) },
            { key: "credit", label: "Toplam Alacak", render: (row) => formatMoney(moneyNumber(row.total_credit)) },
            { key: "balance", label: "Toplam Bakiye", render: (row) => formatMoney(moneyNumber(row.balance)) },
            {
              key: "action",
              label: "İşlem",
              render: (row) => (
                <button className="glass-btn-lite" type="button" onClick={() => setOffice(row)}>Cari Ekstre</button>
              ),
            },
          ]}
          rows={rows}
          rowKey={(row, index) => String(row.office_id ?? index)}
        />
      ) : null}
      <Pager body={body} page={page} onPage={setPage} />
    </div>
  );
}

function place(row: Record<string, unknown>): string {
  const city = typeof row.city === "string" ? row.city : "";
  const district = typeof row.district === "string" ? row.district : "";
  if (city && district) return `${city} / ${district}`;
  return city || district || "—";
}
