"use client";

import { invoiceTone, limitText, money, requestLabel, resourceLabel, statusLabel } from "@/components/portal/desk/office/format";
import { Meter, submitInvoice, submitLimit } from "@/components/portal/desk/office/OfficeCard";
import { RESOURCES, type OfficeTabScreenProps } from "@/components/portal/desk/office/types";

export function PackageTab({ office, send, readOnly }: OfficeTabScreenProps) {
  return (
    <>
      <div className="glass-stats">
        <div className="glass-stat">
          <small>Paket</small>
          <strong>{office.package_name || office.package_code || "—"}</strong>
        </div>
        <div className="glass-stat">
          <small>Bakiye</small>
          <strong>{money(office.balance)}</strong>
        </div>
        <div className="glass-stat">
          <small>Portföy</small>
          <strong>{limitText(office.limits.portfolios)}</strong>
          <Meter cell={office.limits.portfolios} />
        </div>
        <div className="glass-stat">
          <small>Danışman limiti</small>
          <strong>{limitText(office.limits.users)}</strong>
          <Meter cell={office.limits.users} />
        </div>
      </div>
      {readOnly ? null : (
        <>
          <div className="glass-section">
            <h4>StartKey ödemeleri</h4>
            <p className="glass-muted">Bu kayıtlar StartKey ürün faturalarıdır. Franchise aidatı Aidat sekmesindedir.</p>
            {office.invoices.map((invoice) => (
              <form
                key={invoice.id}
                className="glass-item"
                onSubmit={(event) => {
                  event.preventDefault();
                  const amount = new FormData(event.currentTarget).get("amount");
                  send(`/api/v1/portal/invoices/${invoice.id}/payments`, { amount });
                }}
              >
                <p>
                  <strong>{invoice.invoice_no}</strong> — {invoice.description}
                  <br />
                  <span className="glass-muted">
                    {money(invoice.outstanding)} / {money(invoice.total)}
                    {invoice.due_at ? ` — vade ${invoice.due_at}` : ""}
                  </span>
                </p>
                <span className="glass-pill" data-tone={invoiceTone(invoice.status)}>{statusLabel(invoice.status)}</span>
                {invoice.outstanding > 0 ? (
                  <div className="glass-fields">
                    <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Tahsil edilen" required />
                    <button className="glass-btn-lite" type="submit">
                      Ödemeyi kaydet
                    </button>
                  </div>
                ) : null}
              </form>
            ))}
            <form className="glass-fields" onSubmit={(event) => submitInvoice(event, office.id, send)}>
              <input name="description" placeholder="Fatura açıklaması" required />
              <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Tutar, KDV dahil" required />
              <button className="glass-btn-lite" type="submit">
                Fatura kes
              </button>
            </form>
          </div>
          <div className="glass-section">
            <h4>Limit artışı</h4>
            {(office.limit_requests ?? []).map((row) => (
              <div key={row.id} className="glass-item">
                <p>
                  {resourceLabel(row.resource)} +{row.quantity} — {row.note}
                </p>
                <span className="glass-pill" data-tone={row.status === "done" ? "active" : row.status === "rejected" ? "passive" : "hidden"}>{requestLabel(row.status)}</span>
              </div>
            ))}
            <form className="glass-fields" onSubmit={(event) => submitLimit(event, office.id, send)}>
              <select name="resource" defaultValue="portfolios">
                {RESOURCES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input name="quantity" type="number" inputMode="numeric" min="1" step="1" placeholder="Ek adet" required />
              <input name="note" placeholder="Gerekçe" required />
              <button className="glass-btn-lite" type="submit">
                Limit artışı talep et
              </button>
            </form>
          </div>
        </>
      )}
    </>
  );
}
