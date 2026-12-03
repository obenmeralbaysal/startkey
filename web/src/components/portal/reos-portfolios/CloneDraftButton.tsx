"use client";

import { useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { ConfirmDialog, useOffice } from "@/components/portal/office/ui";

import { createdPortfolioId } from "./logic";

const MESSAGE = "Fotoğraflar ve mülk sahibi kopyalanmaz; taslak olarak açılır.";

export function CloneDraftButton({ portfolioId }: { portfolioId: string }) {
  const { officeId, notice } = useOffice();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const payload = await officeCall(`portfolios/${portfolioId}/clone-as-draft`, officeId, { method: "POST", body: {} });
      const id = createdPortfolioId(payload);
      notice("Taslak oluşturuldu.");
      setOpen(false);
      if (id) window.location.assign(`/portal/office/portfolios/${id}`);
    } catch (error) {
      notice(error instanceof Error ? error.message : "Kopyalanamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="glass-btn-lite" type="button" disabled={busy} onClick={() => setOpen(true)}>
        Kopyala & Yenisini Oluştur
      </button>
      <ConfirmDialog
        open={open}
        title="Kopyala & Yenisini Oluştur"
        message={MESSAGE}
        confirmLabel="Kopyala & Yenisini Oluştur"
        onConfirm={() => void run()}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
