"use client";

import { useState } from "react";

import "@/components/portal/desk/finance/finance.css";
import { BanksTab } from "@/components/portal/desk/finance/BanksTab";
import { CariTab } from "@/components/portal/desk/finance/CariTab";
import { InstrumentsTab } from "@/components/portal/desk/finance/InstrumentsTab";
import { InvoicesTab } from "@/components/portal/desk/finance/InvoicesTab";

const TABS = [
  ["faturalar", "Ofis Fatura Yönetimi"],
  ["cari", "Ofis Cari Listesi"],
  ["banka", "Banka Hesaplarım"],
  ["cek", "Çek Listesi"],
  ["senet", "Senet Listesi"],
] as const;

type TabId = (typeof TABS)[number][0];

export function FinanceDesk({ notice }: { notice: (message: string) => void }) {
  const [tab, setTab] = useState<TabId>("faturalar");
  return (
    <section className="sk-finance" data-screen="hq-finans">
      <h1 className="sk-no-print">Finans</h1>
      <div className="sk-finance-tabs sk-no-print" role="tablist" aria-label="Finans">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "glass-btn" : "glass-btn-lite"}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "faturalar" ? <InvoicesTab notice={notice} /> : null}
      {tab === "cari" ? <CariTab notice={notice} /> : null}
      {tab === "banka" ? <BanksTab notice={notice} /> : null}
      {tab === "cek" ? <InstrumentsTab kind="cek" notice={notice} /> : null}
      {tab === "senet" ? <InstrumentsTab kind="senet" notice={notice} /> : null}
    </section>
  );
}
