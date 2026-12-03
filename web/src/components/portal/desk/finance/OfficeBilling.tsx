"use client";

import { useState } from "react";

import "@/components/portal/desk/finance/finance.css";
import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { StatementView } from "@/components/portal/desk/finance/StatementView";
import { asRecord, filtersToQuery, formatIban, rowsOf } from "@/lib/finance";

export function billingRecord(payload: unknown): unknown {
  if (payload === undefined) return undefined;
  const root = asRecord(payload);
  if (Object.keys(root).length === 0 && payload !== null) return payload;
  if (root.data && typeof root.data === "object" && !Array.isArray(root.data)) {
    const data = { ...asRecord(root.data) };
    delete data.bank_accounts;
    return { ...root, data };
  }
  const copy = { ...root };
  delete copy.bank_accounts;
  return copy;
}

export function OfficeBillingExtras({ payload }: { payload: unknown }) {
  const { officeId, notice } = useOffice();
  const [copied, setCopied] = useState("");
  const accounts = activeAccounts(payload);
  const code = officeCode(payload);

  async function copy(iban: string) {
    try {
      await navigator.clipboard.writeText(iban.replace(/[\s-]+/g, ""));
      setCopied(iban);
      notice("IBAN kopyalandı.");
    } catch {
      notice("Hata: IBAN kopyalanamadı.");
    }
  }

  return (
    <div className="sk-finance">
      <section className="sk-no-print">
        <h3>Banka hesapları</h3>
        {payload === undefined ? <p className="glass-muted">…</p> : null}
        {payload !== undefined && accounts.length === 0 ? <p className="glass-muted">Aktif banka hesabı yok.</p> : null}
        {accounts.map((account) => {
          const iban = String(account.iban ?? "");
          return (
            <article key={String(account.id ?? iban)} className="glass-card">
              <p>{String(account.bank_name ?? "Banka")}</p>
              <p>{String(account.account_holder ?? "")}</p>
              <p className="sk-iban">{formatIban(iban)}</p>
              <button className="glass-btn-lite" type="button" onClick={() => { void copy(iban); }}>
                {copied === iban ? "Kopyalandı" : "Kopyala"}
              </button>
            </article>
          );
        })}
        <p className="glass-muted">{code ? `Açıklamaya ofis kodunu yazın: ${code}` : "Açıklamaya ofis kodunu yazın"}</p>
      </section>
      <StatementView
        load={(period) => officeCall(`hq/office/statement${filtersToQuery(period, ["date_from", "date_to"])}`, officeId)}
      />
    </div>
  );
}

function activeAccounts(payload: unknown): Record<string, unknown>[] {
  const root = asRecord(payload);
  const data = asRecord(root.data);
  const source = Array.isArray(data.bank_accounts) ? data : Array.isArray(root.bank_accounts) ? root : {};
  return rowsOf({ rows: source.bank_accounts }).filter((row) => row.is_active !== false && row.is_active !== 0 && row.is_active !== "0");
}

function officeCode(payload: unknown): string {
  const root = asRecord(payload);
  const data = asRecord(root.data);
  for (const source of [data, asRecord(data.office), root, asRecord(root.office)]) {
    for (const key of ["office_code", "code"]) {
      const value = source[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return "";
}
