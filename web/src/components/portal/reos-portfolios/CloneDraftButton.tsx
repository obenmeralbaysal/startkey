"use client";

import { useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";

import { createdPortfolioId } from "./logic";

const MESSAGE = "Fotoğraflar ve mülk sahibi kopyalanmaz; taslak olarak açılır.";

export function CloneDraftButton({ portfolioId }: { portfolioId: string }) {
  const { officeId, notice } = useOffice();
  const [busy, setBusy] = useState(false);

  async function run() {
    if (busy) return;
    setBusy(true);
    try {
      const payload = await officeCall(`portfolios/${portfolioId}/clone-as-draft`, officeId, { method: "POST", body: {} });
      const id = createdPortfolioId(payload);
      notice("Taslak açıldı");
      if (id) window.location.assign(`/portal/office/portfolios/${id}`);
    } catch (error) {
      notice(error instanceof Error ? error.message : "Kopyalanamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="glass-muted">
      <button className="glass-btn-lite" type="button" title={MESSAGE} disabled={busy} onClick={() => void run()}>
        Kopyala & Yenisini Oluştur
      </button>
      <small>{MESSAGE}</small>
    </span>
  );
}
