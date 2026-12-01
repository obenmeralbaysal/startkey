"use client";

import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/portal/office/ui";
import {
  duesGet,
  duesWrite,
  money,
  typeLabel,
  type DuesMovement,
  type DuesOfficeDetail,
  type DuesOfficeSummary,
} from "@/components/portal/dues/api";
import { collectConfirmMessage, openDebtOf, overpayWarning, prepaidCredit } from "@/components/portal/dues/overpay";

type Notice = (message: string) => void;

export type DuesOfficePanelProps = {
  officeId: number;
  canWrite: boolean;
  onNotice: Notice;
  currency?: string;
};

type PendingAction =
  | { kind: "charge"; amount: number; description: string; type: string; due_in_days: number }
  | { kind: "collect"; amount: number; description: string; method: string }
  | { kind: "adjust"; amount: number; description: string; direction: "debit" | "credit" }
  | { kind: "fee"; monthly_dues: number | null };

/**
 * Self-contained HQ dues panel for one office.
 * The later #2971 Aidat tab can mount this without other desk chrome.
 */
export function DuesOfficePanel({ officeId, canWrite, onNotice, currency = "TRY" }: DuesOfficePanelProps) {
  const [detail, setDetail] = useState<DuesOfficeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = (await duesGet(`dues/offices/${officeId}`)) as DuesOfficeDetail;
    setDetail(data);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    duesGet(`dues/offices/${officeId}`)
      .then((data) => {
        if (!cancelled) setDetail(data as DuesOfficeDetail);
      })
      .catch((error: Error) => {
        if (!cancelled) onNotice(`Hata: ${error.message}`);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, onNotice]);

  async function confirm() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      if (pending.kind === "charge") {
        await duesWrite(`dues/offices/${officeId}/charges`, "POST", pending);
        onNotice("Borçlandırma kaydedildi.");
      } else if (pending.kind === "collect") {
        await duesWrite(`dues/offices/${officeId}/collections`, "POST", pending);
        const extra = prepaidCredit(pending.amount, openDebtOf(detail?.balance ?? 0));
        onNotice(extra > 0 ? "Tahsilat kaydedildi. Fazlası peşin bakiye olarak kaldı." : "Tahsilat kaydedildi.");
      } else if (pending.kind === "adjust") {
        await duesWrite(`dues/offices/${officeId}/adjustments`, "POST", pending);
        onNotice("Düzeltme kaydedildi.");
      } else {
        await duesWrite(`dues/offices/${officeId}`, "PUT", { monthly_dues: pending.monthly_dues });
        onNotice("Ofis aidatı kaydedildi.");
      }
      setPending(null);
      await load();
    } catch (error) {
      onNotice(`Hata: ${error instanceof Error ? error.message : "İşlem yapılamadı."}`);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !detail) {
    return (
      <section className="glass-card">
        <p>Yükleniyor…</p>
      </section>
    );
  }
  if (!detail) {
    return (
      <section className="glass-card">
        <p>Ofis aidat bilgisi alınamadı.</p>
      </section>
    );
  }

  const summary = detail as DuesOfficeSummary;
  const movements: DuesMovement[] = Array.isArray(detail.movements) ? detail.movements : [];

  return (
    <div data-screen="dues-office">
      <section className="glass-card">
        <h2>{summary.office_name}</h2>
        <div className="glass-kpis">
          <article className="glass-kpi">
            <small>Açık borç</small>
            <strong>{money(summary.balance, currency)}</strong>
          </article>
          <article className="glass-kpi">
            <small>Vadesi geçmiş</small>
            <strong>{money(summary.overdue, currency)}</strong>
          </article>
        </div>
        {detail.aging ? (
          <p className="glass-muted">
            Yaşlandırma: cari {money(detail.aging.current, currency)} · 1–30 {money(detail.aging.days_1_30, currency)} · 31–60 {money(detail.aging.days_31_60, currency)} · 61+ {money(detail.aging.days_61, currency)}
          </p>
        ) : null}
        <p className="glass-muted">
          Aylık aidat (KDV dahil): {money(summary.effective_monthly_dues ?? 0, currency)}
          {summary.monthly_dues == null ? " (ağ varsayılanı)" : ""}
        </p>
      </section>

      {canWrite ? (
        <section className="glass-card">
          <h3>İşlemler</h3>
          <OfficeFeeForm
            current={summary.monthly_dues ?? null}
            networkDefault={detail.settings?.default_office_monthly_fee ?? 0}
            onSubmit={(monthly_dues) => {
              setPending({ kind: "fee", monthly_dues });
              onNotice("Onay bekleniyor.");
            }}
          />
          <ChargeForm
            onSubmit={(action) => {
              setPending(action);
              onNotice("Onay bekleniyor.");
            }}
          />
          <CollectForm
            openDebt={openDebtOf(summary.balance)}
            currency={currency}
            onSubmit={(action) => {
              setPending(action);
              onNotice("Onay bekleniyor.");
            }}
          />
          <AdjustForm
            onSubmit={(action) => {
              setPending(action);
              onNotice("Onay bekleniyor.");
            }}
          />
        </section>
      ) : (
        <section className="glass-card">
          <p>Bu ekran salt okunur.</p>
        </section>
      )}

      <section className="glass-card">
        <h3>Hareketler</h3>
        {movements.length === 0 ? (
          <p className="glass-muted">Henüz hareket yok.</p>
        ) : (
          <div className="glass-table-wrap">
          <table className="glass-table">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tür</th>
                <th>Açıklama</th>
                <th>Borç</th>
                <th>Alacak</th>
                <th>Bakiye</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((row) => (
                <tr key={row.id}>
                  <td>{row.created_at ? new Date(row.created_at).toLocaleString("tr-TR") : "—"}</td>
                  <td>{typeLabel(row.type)}</td>
                  <td>{row.description}</td>
                  <td>{row.debit ? money(row.debit, currency) : "—"}</td>
                  <td>{row.credit ? money(row.credit, currency) : "—"}</td>
                  <td>{money(row.balance_after, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={pending !== null}
        title="İşlemi onaylayın"
        message={pendingMessage(pending, currency, openDebtOf(summary.balance))}
        confirmLabel={busy ? "Kaydediliyor…" : "Onayla"}
        cancelLabel="Vazgeç"
        onConfirm={() => {
          void confirm();
        }}
        onCancel={() => {
          setPending(null);
          onNotice("İşlem iptal edildi.");
        }}
      />
    </div>
  );
}

function pendingMessage(pending: PendingAction | null, currency: string, openDebt = 0): string {
  if (!pending) return "";
  if (pending.kind === "charge") {
    return `${money(pending.amount, currency)} tutarında KDV dahil borçlandırma kaydedilecek. ${pending.description}`;
  }
  if (pending.kind === "collect") {
    return collectConfirmMessage(pending.amount, openDebt, currency);
  }
  if (pending.kind === "adjust") {
    return `${money(pending.amount, currency)} tutarında ${pending.direction === "debit" ? "borç" : "alacak"} düzeltmesi kaydedilecek. ${pending.description}`;
  }
  if (pending.monthly_dues == null) {
    return "Bu ofis ağın varsayılan ofis aidatını kullanacak.";
  }
  return `${money(pending.monthly_dues, currency)} tutarında ofis aidatı (KDV dahil) bu ofis için kaydedilecek.`;
}

function ChargeForm({ onSubmit }: { onSubmit: (action: Extract<PendingAction, { kind: "charge" }>) => void }) {
  return (
    <form
      className="glass-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const amount = Number(form.get("amount"));
        const description = String(form.get("description") ?? "").trim();
        if (amount <= 0 || !description) return;
        onSubmit({
          kind: "charge",
          amount,
          description,
          type: String(form.get("type") ?? "dues"),
          due_in_days: Number(form.get("due_in_days") || 15),
        });
      }}
    >
      <h4>Borçlandır</h4>
      <label>
        Tutar (KDV dahil)
        <input name="amount" type="number" step="0.01" min="0.01" required />
      </label>
      <label>
        Tür
        <select name="type" defaultValue="dues">
          <option value="dues">Ofis aidatı</option>
          <option value="royalty">Royalty</option>
          <option value="late_fee">Vade farkı</option>
        </select>
      </label>
      <label>
        Vade (gün)
        <input name="due_in_days" type="number" min="0" max="365" defaultValue={15} />
      </label>
      <label>
        Açıklama
        <input name="description" required maxLength={255} />
      </label>
      <button className="glass-btn" type="submit">Borçlandır</button>
    </form>
  );
}

function CollectForm({
  openDebt,
  currency,
  onSubmit,
}: {
  openDebt: number;
  currency: string;
  onSubmit: (action: Extract<PendingAction, { kind: "collect" }>) => void;
}) {
  const [amount, setAmount] = useState("");
  const warning = overpayWarning(Number(amount), openDebt, currency);
  return (
    <form
      className="glass-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const nextAmount = Number(form.get("amount"));
        if (nextAmount <= 0) return;
        onSubmit({
          kind: "collect",
          amount: nextAmount,
          description: String(form.get("description") ?? "").trim(),
          method: String(form.get("method") ?? "havale"),
        });
      }}
    >
      <h4>Tahsil et</h4>
      <p className="glass-muted">
        Yalnız havale/EFT. Fatura olmadan peşin tahsilat yapılabilir; tutar cari alacağına yazılır, sonraki borçlar FIFO düşer.
        {openDebt > 0 ? ` Açık borç ${money(openDebt, currency)}.` : ""}
      </p>
      <label>
        Tutar
        <input name="amount" type="number" step="0.01" min="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      {warning ? <p className="glass-notice" data-tone="warning" role="status" data-warning="overpay">{warning}</p> : null}
      <label>
        Yöntem
        <select name="method" defaultValue="havale">
          <option value="havale">Havale</option>
          <option value="eft">EFT</option>
        </select>
      </label>
      <label>
        Açıklama (dekont no)
        <input name="description" maxLength={255} />
      </label>
      <button className="glass-btn" type="submit">Tahsil et</button>
    </form>
  );
}

function AdjustForm({ onSubmit }: { onSubmit: (action: Extract<PendingAction, { kind: "adjust" }>) => void }) {
  return (
    <form
      className="glass-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const amount = Number(form.get("amount"));
        const description = String(form.get("description") ?? "").trim();
        if (amount <= 0 || !description) return;
        onSubmit({
          kind: "adjust",
          amount,
          description,
          direction: String(form.get("direction")) === "credit" ? "credit" : "debit",
        });
      }}
    >
      <h4>Açılış / düzeltme</h4>
      <label>
        Tutar
        <input name="amount" type="number" step="0.01" min="0.01" required />
      </label>
      <label>
        Yön
        <select name="direction" defaultValue="debit">
          <option value="debit">Borç ekle</option>
          <option value="credit">Alacak ekle</option>
        </select>
      </label>
      <label>
        Açıklama
        <input name="description" required maxLength={255} />
      </label>
      <button className="glass-btn" type="submit">Düzelt</button>
    </form>
  );
}

function OfficeFeeForm({
  current,
  networkDefault,
  onSubmit,
}: {
  current: number | null;
  networkDefault: number;
  onSubmit: (monthly_dues: number | null) => void;
}) {
  return (
    <form
      className="glass-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const raw = String(form.get("monthly_dues") ?? "").trim();
        const useDefault = form.get("use_default") === "1";
        onSubmit(useDefault || raw === "" ? null : Number(raw));
      }}
    >
      <h4>Bu ofisin aylık aidatı</h4>
      <p className="glass-muted">Ağ varsayılanı {money(networkDefault)}. Boş bırakılırsa veya varsayılan seçilirse ağ tutarı kullanılır.</p>
      <label>
        Tutar (KDV dahil)
        <input name="monthly_dues" type="number" step="0.01" min="0" defaultValue={current == null ? "" : String(current)} />
      </label>
      <label>
        <input name="use_default" type="checkbox" value="1" defaultChecked={current == null} />
        Ağ varsayılanını kullan
      </label>
      <button className="glass-btn" type="submit">Ofis aidatını kaydet</button>
    </form>
  );
}
