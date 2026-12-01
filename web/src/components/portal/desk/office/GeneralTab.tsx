"use client";

import { OfficePinEditor } from "@/components/portal/OfficePinEditor";
import { presenceText } from "@/components/portal/desk/office/format";
import { CURRENCIES, PRESENCES, type OfficeTabScreenProps } from "@/components/portal/desk/office/types";

export function GeneralTab({ office, send, readOnly }: OfficeTabScreenProps) {
  return (
    <>
      <p className="glass-muted">{presenceText(office.presence)}</p>
      {office.phone || office.email ? (
        <p className="glass-muted">{[office.phone, office.email].filter(Boolean).join(" · ")}</p>
      ) : null}
      {readOnly ? <p className="glass-muted">Yalnız görüntüleme.</p> : null}
      {readOnly ? null : (
        <div className="glass-fields">
          <label>
            Durum
            <select
              value={office.presence}
              onChange={(event) =>
                send(`/api/v1/portal/offices/${office.id}/presence`, { presence: event.target.value }, "PUT")
              }
            >
              {PRESENCES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Portföy para birimi
            <select
              value={office.currency || "TRY"}
              onChange={(event) =>
                send(`/api/v1/portal/offices/${office.id}/currency`, { currency: event.target.value }, "PUT")
              }
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {readOnly ? null : <p className="glass-muted">Yeni portföyler bu para birimiyle açılır. Mevcut portföyler ve StartKey faturaları aynı kalır.</p>}
      {readOnly ? null : (
        <OfficePinEditor
          officeId={office.id}
          latitude={office.latitude ?? null}
          longitude={office.longitude ?? null}
          send={send}
        />
      )}
      <div className="glass-section">
        <h4>StartKey sitesindeki portföyler</h4>
        {office.portfolios.length === 0 ? <p className="glass-muted">Sitede portföy yok.</p> : null}
        {office.portfolios.map((portfolio) => (
          <div key={portfolio.id} className="glass-item">
            <p>
              {portfolio.title}
              {portfolio.held ? <span className="glass-muted"> — siteden kaldırıldı</span> : null}
            </p>
            {readOnly ? null : (
              <button
                className="glass-btn-lite"
                type="button"
                onClick={() => send(`/api/v1/portal/portfolios/${portfolio.id}/catalogue`, { held: !portfolio.held })}
              >
                {portfolio.held ? "Kaldırmayı geri al" : "Siteden kaldır"}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
