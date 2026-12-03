"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { DuesOfficePanel } from "@/components/portal/dues/DuesOfficePanel";
import {
  duesGet,
  duesWrite,
  money,
  type DuesOfficeSummary,
  type DuesSettings,
} from "@/components/portal/dues/api";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { ConfirmDialog } from "@/components/portal/office/ui";
import { deskPath } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";
import type { Locale } from "@/lib/locales";

export function DuesApp({
  officeId,
  canWrite,
  lang,
  onNotice,
}: {
  officeId: string | null;
  canWrite: boolean;
  lang: Locale;
  onNotice: (message: string) => void;
}) {
  const notice = useCallback((message: string) => onNotice(message), [onNotice]);
  if (officeId) {
    return (
      <>
        <p>
          <Link className="glass-btn-lite" href={withLang(deskPath("aidat"), lang)}>
            Tüm ofisler
          </Link>
        </p>
        <DuesOfficePanel officeId={Number(officeId)} canWrite={canWrite} onNotice={notice} />
      </>
    );
  }
  return <DuesOverview canWrite={canWrite} lang={lang} onNotice={notice} />;
}

function DuesOverview({ canWrite, lang, onNotice }: { canWrite: boolean; lang: Locale; onNotice: (message: string) => void }) {
  const [offices, setOffices] = useState<DuesOfficeSummary[]>([]);
  const [settings, setSettings] = useState<DuesSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    duesGet("dues/offices")
      .then((data) => {
        if (cancelled) return;
        const record = data && typeof data === "object" ? (data as { offices?: DuesOfficeSummary[]; settings?: DuesSettings }) : {};
        setOffices(Array.isArray(record.offices) ? record.offices : []);
        setSettings(record.settings ?? null);
      })
      .catch((error: Error) => onNotice(`Hata: ${error.message}`))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onNotice]);

  return (
    <div data-screen="dues-list">
      <section className="glass-card">
        <h1>Aidat</h1>
        <p className="glass-muted">Ağınızdaki ofislerin cari bakiyesi. Tahsilatlar faturaya eşlenmez; açık borç bakiyeden FIFO ile hesaplanır.</p>
      </section>
      {settings ? <DuesSettingsForm settings={settings} canWrite={canWrite} onNotice={onNotice} onSaved={setSettings} /> : null}
      <section className="glass-card">
        <h2>Ofisler</h2>
        {offices.length > 0 ? (
          <ExportButton
            report="aidat-ofisler"
            columns={[
              { key: "office_name", label: "Ofis", type: "text" },
              { key: "balance", label: "Açık borç", type: "money" },
              { key: "overdue", label: "Vadesi geçmiş", type: "money" },
            ]}
            rows={offices.map((row) => ({
              office_name: row.office_name,
              balance: row.balance,
              overdue: row.overdue,
            }))}
          />
        ) : null}
        {loading ? (
          <p>Yükleniyor…</p>
        ) : offices.length === 0 ? (
          <p className="glass-muted">Ağda ofis yok.</p>
        ) : (
          <table className="glass-table">
            <thead>
              <tr>
                <th>Ofis</th>
                <th>Açık borç</th>
                <th>Vadesi geçmiş</th>
              </tr>
            </thead>
            <tbody>
              {offices.map((row) => (
                <tr key={row.office_id}>
                  <td>
                    <Link href={withLang(deskPath("aidat", row.office_id), lang)}>{row.office_name}</Link>
                  </td>
                  <td>{money(row.balance, row.currency)}</td>
                  <td>{money(row.overdue, row.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function DuesSettingsForm({
  settings,
  canWrite,
  onNotice,
  onSaved,
}: {
  settings: DuesSettings;
  canWrite: boolean;
  onNotice: (message: string) => void;
  onSaved: (next: DuesSettings) => void;
}) {
  const [pending, setPending] = useState<DuesSettings | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <section className="glass-card">
      <h2>Ağ ayarları</h2>
      <form
        className="glass-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canWrite) return;
          const form = new FormData(event.currentTarget);
          setPending({
            vat_rate: Number(form.get("vat_rate")),
            default_royalty_rate: Number(form.get("default_royalty_rate")),
            default_office_monthly_fee: Number(form.get("default_office_monthly_fee")),
            late_fee_monthly_percent: Number(form.get("late_fee_monthly_percent")),
            dues_scheduler_enabled: form.get("dues_scheduler_enabled") === "1",
          });
          onNotice("Onay bekleniyor.");
        }}
      >
        <label>
          KDV oranı (%)
          <input name="vat_rate" type="number" step="0.01" min="0" max="100" defaultValue={settings.vat_rate} disabled={!canWrite} />
        </label>
        <label>
          Royalty oranı (%)
          <input name="default_royalty_rate" type="number" step="0.01" min="0" max="100" defaultValue={settings.default_royalty_rate} disabled={!canWrite} />
        </label>
        <label>
          Ofis aidatı (KDV dahil)
          <input name="default_office_monthly_fee" type="number" step="0.01" min="0" defaultValue={settings.default_office_monthly_fee} disabled={!canWrite} />
        </label>
        <label>
          Aylık vade farkı (%)
          <input name="late_fee_monthly_percent" type="number" step="0.01" min="0" max="100" defaultValue={settings.late_fee_monthly_percent} disabled={!canWrite} />
        </label>
        <label>
          Aylık otomatik borçlandırma
          <select name="dues_scheduler_enabled" defaultValue={settings.dues_scheduler_enabled ? "1" : "0"} disabled={!canWrite}>
            <option value="1">Açık</option>
            <option value="0">Kapalı</option>
          </select>
        </label>
        {canWrite ? <button className="glass-btn" type="submit">Ayarları kaydet</button> : <p className="glass-muted">Ayarları yalnızca merkez yöneticisi değiştirebilir.</p>}
      </form>
      <ConfirmDialog
        open={pending !== null}
        title="Ayarları kaydet"
        message="Ağ aidat ayarları güncellenecek."
        confirmLabel={busy ? "Kaydediliyor…" : "Kaydet"}
        cancelLabel="Vazgeç"
        onConfirm={() => {
          if (!pending || busy) return;
          setBusy(true);
          duesWrite("dues/settings", "PUT", pending)
            .then((data) => {
              onSaved(data as DuesSettings);
              setPending(null);
              onNotice("Ayarlar kaydedildi.");
            })
            .catch((error: Error) => onNotice(`Hata: ${error.message}`))
            .finally(() => setBusy(false));
        }}
        onCancel={() => {
          setPending(null);
          onNotice("İşlem iptal edildi.");
        }}
      />
    </section>
  );
}
