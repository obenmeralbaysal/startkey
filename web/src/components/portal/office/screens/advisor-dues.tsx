'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import {
  DUES_DEFAULTS, DUES_METHOD_LABEL, DUES_STATUS_LABEL, MONTHS_SHORT, activeDuesFilterCount, currentPeriodIstanbul, duesQuery,
  fmtDuesDate, fmtDuesMoney, parseDuesAmount, periodLabelTr, shiftPeriod, todayIstanbulDues,
  type ChargePreview, type DuesDetail, type DuesMeta, type DuesOverride, type DuesPeriod, type DuesRow, type YearGrid,
} from "@/lib/advisor-dues";

const STORE_KEY = "sk:filters:office-advisor-dues";
const LAST_METHOD_KEY = "sk:office-advisor-dues-last-method";

function errorInfo(e: unknown): { status: number; message: string; fields: Record<string, string[]> } {
  if (e instanceof OfficeError) {
    return { status: e.status, message: e.message, fields: (e.fields ?? {}) as unknown as Record<string, string[]> };
  }
  return { status: 0, message: "", fields: {} };
}

function useDuesFilters() {
  const [values, setValues] = useState<Record<string, string>>(DUES_DEFAULTS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stored: Record<string, string> = {};
    try { stored = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}"); } catch { stored = {}; }
    const params = new URLSearchParams(window.location.search);
    const next = { ...DUES_DEFAULTS };
    Object.keys(DUES_DEFAULTS).forEach((k) => { if (typeof stored[k] === "string") next[k] = stored[k]; });
    Object.keys(DUES_DEFAULTS).forEach((k) => { const v = params.get(k); if (v !== null) next[k] = v; });
    if (!next.period) next.period = currentPeriodIstanbul();
    queueMicrotask(() => { setValues(next); setReady(true); });
  }, []);
  const commit = (next: Record<string, string>) => {
    setValues(next);
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    const params = new URLSearchParams(window.location.search);
    Object.keys(DUES_DEFAULTS).forEach((k) => params.delete(k));
    Object.keys(DUES_DEFAULTS).forEach((k) => { if (next[k] && next[k] !== DUES_DEFAULTS[k]) params.set(k, next[k]); });
    params.set("view", "advisor-dues");
    const q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : ""));
  };
  return { values, ready, setValues: commit, clear: () => commit({ ...DUES_DEFAULTS, period: currentPeriodIstanbul() }) };
}

function Portal({ children }: { children: React.ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(<div className="ad-portal">{children}<style>{AD_CSS}</style></div>, document.body);
}

type PayTarget = { userId: number; name: string; period: string } | null;
type ConfirmState = { kind: "payment" | "due"; id: number; userId: number } | null;

export function AdvisorDuesReport({ onForbidden }: { onForbidden?: () => void }) {
  const { officeId } = useOffice();
  const { values: f, ready, setValues, clear } = useDuesFilters();
  const [rows, setRows] = useState<DuesRow[]>([]);
  const [meta, setMeta] = useState<DuesMeta | null>(null);
  const [grid, setGrid] = useState<YearGrid | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status: number; fields: Record<string, string[]> } | null>(null);
  const [reload, setReload] = useState(0);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [history, setHistory] = useState<number | null>(null);
  const [pay, setPay] = useState<PayTarget>(null);
  const [manual, setManual] = useState<{ userId: number; name: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const query = useMemo(() => duesQuery(f), [f]);
  const set = (patch: Record<string, string>) => setValues({ ...f, ...patch });
  const refresh = useCallback(() => setReload((n) => n + 1), []);
  const canWrite = meta?.permissions.can_write ?? false;
  const yearView = f.layout === "year";
  const overlayOpen = chargeOpen || settingsOpen || history !== null || pay !== null || manual !== null || confirm !== null || mobileFilters;

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const list = officeCall("reports/advisor-dues?" + query, officeId) as unknown as Promise<{ data: DuesRow[]; meta: DuesMeta }>;
    const yr = yearView ? officeCall("reports/advisor-dues/year?" + query, officeId) as unknown as Promise<{ data: YearGrid }> : Promise.resolve(null);
    Promise.all([list, yr])
      .then(([res, y]) => {
        if (cancelled) return;
        setRows(res.data);
        setMeta(res.meta);
        setGrid(y ? y.data : null);
      })
      .catch((e) => { if (!cancelled) { setRows([]); setGrid(null); const info = errorInfo(e); setError(info); if (info.status === 403) onForbidden?.(); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query, ready, reload, yearView, officeId, onForbidden]);

  const exportExcel = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const headers: Record<string, string> = { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
      if (officeId) headers["X-Portal-Office"] = String(officeId);
      const res = await fetch("/api/v1/portal/office/reports/advisor-dues/export?" + query, { credentials: "include", headers });
      if (!res.ok) throw new Error("export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "danisman-aidati-" + todayIstanbulDues() + ".xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setExportError("Excel dosyası hazırlanamadı. Tekrar deneyin.");
    } finally {
      setExporting(false);
    }
  };

  const sortBy = (key: string) => set({ sort: key, dir: f.sort === key && f.dir === "asc" ? "desc" : "asc" });
  const arrow = (key: string) => (f.sort === key ? (f.dir === "asc" ? " ▲" : " ▼") : "");
  const period = f.period || currentPeriodIstanbul();
  const hasBranches = meta?.options.has_branches ?? false;
  const kpi = meta?.kpi;
  const fieldError = (k: string) => error?.fields[k]?.[0];
  const forbidden = error?.status === 403;

  const filtersUi = (
    <div className="ad-filters">
      <label>Durum
        <select value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Tümü</option>
          {Object.keys(DUES_STATUS_LABEL).map((s) => <option key={s} value={s}>{DUES_STATUS_LABEL[s]}</option>)}
        </select>
        {fieldError("status") ? <span className="ad-err">{fieldError("status")}</span> : null}
      </label>
      {hasBranches ? (
        <label>Şube
          <select value={f.branch_id} onChange={(e) => set({ branch_id: e.target.value })}>
            <option value="">Tümü</option>
            {(meta?.options.branches ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      ) : null}
      <label className="ad-check"><input type="checkbox" checked={f.include_left === "1"} onChange={(e) => set({ include_left: e.target.checked ? "1" : "" })} /> Ayrılanları da göster</label>
      <label>Ad ara
        <input type="search" value={f.q} placeholder="Ad soyad" onChange={(e) => set({ q: e.target.value })} />
      </label>
      <button type="button" className="ad-btn" onClick={clear}>Temizle</button>
    </div>
  );

  return (
    <section className="ad-root" aria-label="Danışman Aidatı">
      <style>{AD_CSS}</style>
      <div className="ad-head">
        <h2>Danışman Aidatı</h2>
        {!forbidden ? (
          <div className="ad-head-actions">
            {canWrite ? <button type="button" className="ad-btn ad-primary" disabled={loading} onClick={() => setChargeOpen(true)}>Dönem Borçlandır</button> : null}
            <button type="button" className="ad-btn" disabled={exporting || loading || rows.length === 0} onClick={exportExcel}>{exporting ? "Hazırlanıyor…" : "Excel'e Aktar"}</button>
            {canWrite ? <button type="button" className="ad-btn" aria-label="Aidat ayarları" title="Aidat ayarları" onClick={() => setSettingsOpen(true)}>⚙</button> : null}
          </div>
        ) : null}
      </div>
      {exportError ? <p className="ad-err" role="alert">{exportError}</p> : null}

      {forbidden ? <p className="ad-empty">Bu raporu görüntüleme yetkiniz yok.</p> : null}
      {error && !forbidden ? <div className="ad-empty" role="alert">Aidat bilgileri yüklenemedi. Tekrar deneyin. <button type="button" className="ad-btn" onClick={refresh}>Tekrar dene</button></div> : null}

      {!forbidden && !error ? (
        <>
          <div className="ad-kpis">
            <div className="ad-kpi"><span>Dönem tahakkuk</span><strong>{kpi ? fmtDuesMoney(kpi.accrued) : "—"}</strong><small>{kpi ? kpi.accrued_advisors + " danışman" : ""}</small></div>
            <div className="ad-kpi"><span>Tahsil edilen</span><strong>{kpi ? fmtDuesMoney(kpi.collected) : "—"}</strong><small>{kpi ? "%" + new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(kpi.collection_rate) : ""}</small><button type="button" className="ad-link" onClick={() => set({ status: "paid" })}>Ödenenleri göster</button></div>
            <div className="ad-kpi"><span>Kalan alacak</span><strong>{kpi ? fmtDuesMoney(kpi.remaining) : "—"}</strong><small>{kpi ? kpi.remaining_advisors + " danışman" : ""}</small><small>{kpi ? "Tüm dönemler toplam açık alacak: " + fmtDuesMoney(kpi.open_total_all_periods) : ""}</small><button type="button" className="ad-link" onClick={() => set({ status: "" })}>Tümünü göster</button></div>
            <div className="ad-kpi"><span>Muaf danışman</span><strong>{kpi ? kpi.exempt_advisors : "—"}</strong><button type="button" className="ad-link" onClick={() => set({ status: "exempt" })}>Muafları göster</button></div>
            <div className="ad-kpi"><span>Geciken danışman</span><strong>{kpi ? kpi.overdue_advisors : "—"}</strong><button type="button" className="ad-link" onClick={() => set({ status: "overdue" })}>Gecikenleri göster</button></div>
          </div>

          <div className="ad-toolbar">
            <div className="ad-period">
              <span>Dönem:</span>
              {yearView ? (
                <>
                  <button type="button" className="ad-btn" aria-label="Önceki yıl" onClick={() => set({ year: String(Number(f.year || period.slice(0, 4)) - 1) })}>‹</button>
                  <strong>{f.year || period.slice(0, 4)}</strong>
                  <button type="button" className="ad-btn" aria-label="Sonraki yıl" onClick={() => set({ year: String(Number(f.year || period.slice(0, 4)) + 1) })}>›</button>
                </>
              ) : (
                <>
                  <button type="button" className="ad-btn" aria-label="Önceki ay" onClick={() => set({ period: shiftPeriod(period, -1) })}>‹</button>
                  <input type="month" aria-label="Dönem" value={period} onChange={(e) => { if (e.target.value) set({ period: e.target.value }); }} />
                  <button type="button" className="ad-btn" aria-label="Sonraki ay" onClick={() => set({ period: shiftPeriod(period, 1) })}>›</button>
                </>
              )}
              {fieldError("period") ? <span className="ad-err">{fieldError("period")}</span> : null}
            </div>
            <div className="ad-seg" role="group" aria-label="Görünüm">
              <button type="button" aria-pressed={!yearView} onClick={() => set({ layout: "period" })}>Dönem</button>
              <button type="button" aria-pressed={yearView} onClick={() => set({ layout: "year", year: f.year || period.slice(0, 4) })}>Yıl ızgarası</button>
            </div>
            <button type="button" className="ad-btn ad-mobile-filter" onClick={() => setMobileFilters(true)}>Filtre{activeDuesFilterCount(f) ? " (" + activeDuesFilterCount(f) + ")" : ""}</button>
            <div className="ad-desktop-filters">{filtersUi}</div>
          </div>

          {loading && rows.length === 0 ? <div className="ad-skeleton" aria-busy="true">Yükleniyor…</div> : null}

          {!loading && meta?.needs_default_amount ? (
            <div className="ad-empty">Danışman aidatını takip etmek için önce aylık aidat tutarını belirleyin. {canWrite ? <button type="button" className="ad-btn ad-primary" onClick={() => setSettingsOpen(true)}>Aidat tutarını belirle</button> : null}</div>
          ) : !loading && !yearView && meta && !meta.period_charged ? (
            <div className="ad-empty">{periodLabelTr(period)} için henüz borçlandırma yapılmadı. {canWrite ? <button type="button" className="ad-btn ad-primary" onClick={() => setChargeOpen(true)}>Bu ayı borçlandır</button> : null}</div>
          ) : null}

          {!loading && rows.length === 0 && meta && !meta.needs_default_amount ? (
            <div className="ad-empty">Bu filtreyle kayıt yok. <button type="button" className="ad-btn" onClick={clear}>Temizle</button></div>
          ) : null}

          {!yearView && rows.length > 0 ? (
            <>
              <div className="ad-table-wrap ad-desktop-table">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Danışman</th>
                      {hasBranches ? <th>Şube</th> : null}
                      <th>Aidat tutarı</th>
                      <th>Tahsil</th>
                      <th><button type="button" className="ad-link" onClick={() => sortBy("remaining")}>Kalan{arrow("remaining")}</button></th>
                      <th><button type="button" className="ad-link" onClick={() => sortBy("status")}>Durum{arrow("status")}</button></th>
                      <th>Son ödeme</th>
                      <th>Geçmiş borç</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.user_id} onClick={() => setHistory(r.user_id)} className="ad-clickable">
                        <td>{r.name}{r.has_left ? <span className="ad-badge">ayrıldı</span> : null}{r.role && r.role !== "agent" ? <span className="ad-badge">{r.role_label}</span> : null}</td>
                        {hasBranches ? <td>{r.branch_name ?? "—"}</td> : null}
                        <td>{amountCell(r)}</td>
                        <td>{r.status === "not_charged" ? "—" : fmtDuesMoney(r.paid)}</td>
                        <td>{r.status === "not_charged" ? "—" : fmtDuesMoney(r.remaining)}</td>
                        <td><StatusBadge status={r.status} label={r.status_label} /></td>
                        <td>{fmtDuesDate(r.last_payment_on)}</td>
                        <td>{r.past_debt > 0 ? fmtDuesMoney(r.past_debt) : "—"}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {canWrite && r.remaining > 0 ? <button type="button" className="ad-link" onClick={() => setPay({ userId: r.user_id, name: r.name, period: r.status === "cancelled" || r.status === "not_charged" ? period : period })}>Tahsilat Ekle</button> : null}
                          {canWrite && (r.status === "not_charged" || r.status === "cancelled") ? <button type="button" className="ad-link" onClick={() => setManual({ userId: r.user_id, name: r.name })}>Borç ekle</button> : null}
                          <button type="button" className="ad-link" onClick={() => setHistory(r.user_id)}>Geçmiş</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {meta ? (
                    <tfoot>
                      <tr><td>Toplam</td>{hasBranches ? <td /> : null}<td>{fmtDuesMoney(meta.totals.amount)}</td><td>{fmtDuesMoney(meta.totals.paid)}</td><td>{fmtDuesMoney(meta.totals.remaining)}</td><td colSpan={4} /></tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
              <ul className="ad-cards">
                {rows.map((r) => (
                  <li key={r.user_id} className="ad-card">
                    <div className="ad-card-title">{r.name}{r.has_left ? <span className="ad-badge">ayrıldı</span> : null}{r.branch_name ? <small> · {r.branch_name}</small> : null}</div>
                    <div>{amountCell(r)} · Kalan {r.status === "not_charged" ? "—" : fmtDuesMoney(r.remaining)}</div>
                    <div><StatusBadge status={r.status} label={r.status_label} />{r.past_debt > 0 ? <span> Geçmiş borç {fmtDuesMoney(r.past_debt)}</span> : null}</div>
                    <div className="ad-card-actions">
                      {canWrite && r.remaining > 0 ? <button type="button" className="ad-btn" onClick={() => setPay({ userId: r.user_id, name: r.name, period })}>Tahsilat Ekle</button> : null}
                      {canWrite && (r.status === "not_charged" || r.status === "cancelled") ? <button type="button" className="ad-btn" onClick={() => setManual({ userId: r.user_id, name: r.name })}>Borç ekle</button> : null}
                      <button type="button" className="ad-btn" onClick={() => setHistory(r.user_id)}>Geçmiş</button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {yearView && grid && grid.rows.length > 0 ? (
            <div className="ad-table-wrap">
              <table className="ad-table ad-grid">
                <thead>
                  <tr><th>Danışman</th>{MONTHS_SHORT.map((m) => <th key={m}>{m}</th>)}<th>Yıl Tahakkuk</th><th>Yıl Tahsil</th><th>Kalan</th></tr>
                </thead>
                <tbody>
                  {grid.rows.map((r) => (
                    <tr key={r.user_id}>
                      <td><button type="button" className="ad-link" onClick={() => setHistory(r.user_id)}>{r.name}</button>{r.has_left ? <span className="ad-badge">ayrıldı</span> : null}</td>
                      {r.cells.map((c) => (
                        <td key={c.period} className={"ad-cell ad-st-" + c.status}>
                          <button type="button" className="ad-cell-btn" title={periodLabelTr(c.period) + " · " + (DUES_STATUS_LABEL[c.status] ?? c.status)} onClick={() => setHistory(r.user_id)}>
                            {c.status === "not_charged" ? "·" : c.is_exempt ? "Muaf" : c.status === "cancelled" ? "İptal" : fmtShort(c.paid) + "/" + fmtShort(c.amount)}
                          </button>
                        </td>
                      ))}
                      <td>{fmtDuesMoney(r.year_amount)}</td>
                      <td>{fmtDuesMoney(r.year_paid)}</td>
                      <td>{fmtDuesMoney(r.year_remaining)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}

      {canWrite && !overlayOpen && !forbidden ? (
        <Portal>
          <button type="button" className="ad-btn ad-primary ad-fab" onClick={() => setChargeOpen(true)}>Dönem Borçlandır</button>
        </Portal>
      ) : null}

      {mobileFilters ? (
        <Portal>
          <div className="ad-sheet-bg" onClick={() => setMobileFilters(false)}>
            <div className="ad-sheet" role="dialog" aria-label="Filtreler" onClick={(e) => e.stopPropagation()}>
              <h3>Filtreler</h3>
              {filtersUi}
              <button type="button" className="ad-btn ad-primary" onClick={() => setMobileFilters(false)}>Uygula</button>
            </div>
          </div>
        </Portal>
      ) : null}

      {chargeOpen ? <ChargeDialog period={period} onClose={() => setChargeOpen(false)} onDone={(m) => { setChargeOpen(false); setToast(m); refresh(); }} onSettings={() => { setChargeOpen(false); setSettingsOpen(true); }} /> : null}
      {settingsOpen ? <SettingsDialog onClose={() => setSettingsOpen(false)} onSaved={(m) => { setToast(m); refresh(); }} /> : null}
      {pay ? <PaymentDialog target={pay} onClose={() => setPay(null)} onSaved={(m) => { setPay(null); setToast(m); refresh(); }} /> : null}
      {manual ? <ManualDueDialog target={manual} period={period} onClose={() => setManual(null)} onSaved={(m) => { setManual(null); setToast(m); refresh(); }} /> : null}
      {history !== null ? (
        <HistoryDrawer
          userId={history}
          period={period}
          canWrite={canWrite}
          onClose={() => setHistory(null)}
          onPay={(name) => setPay({ userId: history, name, period })}
          onManual={(name) => setManual({ userId: history, name })}
          onConfirm={(c) => setConfirm(c)}
          onChanged={(m) => { setToast(m); refresh(); }}
          reloadKey={reload}
        />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          state={confirm}
          onClose={() => setConfirm(null)}
          onDone={(m) => { setConfirm(null); setToast(m); refresh(); }}
        />
      ) : null}
      {toast ? <Portal><div className="ad-toast" role="status">{toast}</div></Portal> : null}
    </section>
  );
}

function fmtShort(v: number | null): string {
  if (v === null) return "—";
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(v);
}

function amountCell(r: DuesRow) {
  if (r.status === "not_charged") return <>—</>;
  if (r.is_exempt) return <>Muaf</>;
  return <>{fmtDuesMoney(r.amount)}{r.is_reduced ? <span title="Ofis varsayılanından farklı"> ↓</span> : null}</>;
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={"ad-status ad-st-" + status}>{label}</span>;
}

// ------------------------------------------------------------------ Dönem Borçlandır

function ChargeDialog({ period: initial, onClose, onDone, onSettings }: { period: string; onClose: () => void; onDone: (m: string) => void; onSettings: () => void }) {
  const { officeId } = useOffice();
  const [period, setPeriod] = useState(initial);
  const [preview, setPreview] = useState<ChargePreview | null>(null);
  const [showList, setShowList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsAmount, setNeedsAmount] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPreview(null);
    setErr(null);
    (officeCall("reports/advisor-dues/charges/preview", officeId, { method: "POST", body: { period } }) as unknown as Promise<{ data: ChargePreview }>)
      .then((r) => { if (!cancelled) setPreview(r.data); })
      .catch((e) => { if (!cancelled) setErr(errorInfo(e).message || "Önizleme alınamadı."); });
    return () => { cancelled = true; };
  }, [period, officeId]);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await (officeCall("reports/advisor-dues/charges", officeId, { method: "POST", body: { period } }) as unknown as Promise<{ message: string }>);
      onDone(r.message);
    } catch (e) {
      const info = errorInfo(e);
      setErr(info.message || "Borçlandırma yapılamadı.");
      if (info.status === 422 && info.fields.default_monthly_amount) setNeedsAmount(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <div className="ad-modal-bg" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Dönem Borçlandır" onClick={(e) => e.stopPropagation()}>
          <h3>Dönem Borçlandır — {periodLabelTr(period)}</h3>
          <label>Dönem <input type="month" value={period} onChange={(e) => { if (e.target.value) setPeriod(e.target.value); }} /></label>
          {preview ? (
            <ul className="ad-summary">
              <li>Aktif danışman: <strong>{preview.active_advisors}</strong></li>
              <li>Borçlandırılacak: <strong>{preview.to_charge}</strong> · Muaf: <strong>{preview.exempt}</strong></li>
              <li>Zaten borçlandırılmış (atlanacak): <strong>{preview.already_charged}</strong></li>
              {preview.missing_amount > 0 ? <li>Tutar belirlenmediği için atlanacak: <strong>{preview.missing_amount}</strong></li> : null}
              <li>Toplam tahakkuk: <strong>{fmtDuesMoney(preview.total)}</strong></li>
              <li>Vade: <strong>{fmtDuesDate(preview.due_date)}</strong></li>
            </ul>
          ) : !err ? <p>Önizleme hazırlanıyor…</p> : null}
          {preview ? <button type="button" className="ad-link" onClick={() => setShowList((s) => !s)}>{showList ? "▾" : "▸"} Danışman bazında listeyi gör</button> : null}
          {preview && showList ? (
            <ul className="ad-preview-list">
              {preview.items.map((i) => (
                <li key={i.user_id}><span>{i.name}</span><span>{i.already ? "Zaten borçlandırılmış" : i.exempt ? "Muaf" : i.missing_amount ? "Tutar yok" : fmtDuesMoney(i.amount) + (i.special ? " (özel tutar)" : "")}</span></li>
              ))}
            </ul>
          ) : null}
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          {needsAmount ? <button type="button" className="ad-btn" onClick={onSettings}>Aidat tutarını belirle</button> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            <button type="button" className="ad-btn ad-primary" disabled={busy || !preview} onClick={run}>Borçlandır</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ------------------------------------------------------------------ Tahsilat

function PaymentDialog({ target, onClose, onSaved }: { target: { userId: number; name: string; period: string }; onClose: () => void; onSaved: (m: string) => void }) {
  const { officeId } = useOffice();
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(todayIstanbulDues());
  const [method, setMethod] = useState(() => { try { return window.localStorage.getItem(LAST_METHOD_KEY) || "bank"; } catch { return "bank"; } });
  const [receipt, setReceipt] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"fifo" | "period">("fifo");
  const [period, setPeriod] = useState(target.period);
  const [open, setOpen] = useState<{ due_id: number; period: string; remaining: number; period_label: string }[]>([]);
  const [openTotal, setOpenTotal] = useState<number | null>(null);
  const [plan, setPlan] = useState<{ period: string; period_label: string; amount: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});

  useEffect(() => {
    (officeCall("reports/advisor-dues/payments/preview", officeId, { method: "POST", body: { user_id: target.userId } }) as unknown as Promise<{ data: { open: typeof open; open_total: number } }>)
      .then((r) => {
        setOpen(r.data.open);
        setOpenTotal(r.data.open_total);
        setAmount(new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(r.data.open_total));
        if (!r.data.open.some((o) => o.period === target.period) && r.data.open.length) setPeriod(r.data.open[0].period);
      })
      .catch((e) => setErr(errorInfo(e).message || "Açık borç bilgisi alınamadı."));
  }, [target.userId, target.period, officeId]);

  const parsed = parseDuesAmount(amount);
  useEffect(() => {
    if (!parsed || parsed <= 0) { setPlan([]); return; }
    let cancelled = false;
    const body: Record<string, unknown> = { user_id: target.userId, amount: parsed, allocation_mode: mode };
    if (mode === "period") body.period = period;
    (officeCall("reports/advisor-dues/payments/preview", officeId, { method: "POST", body }) as unknown as Promise<{ data: { plan: typeof plan } }>)
      .then((r) => { if (!cancelled) { setPlan(r.data.plan); setErr(null); } })
      .catch((e) => { if (!cancelled) { setPlan([]); setErr(errorInfo(e).message); } });
    return () => { cancelled = true; };
  }, [parsed, mode, period, target.userId, officeId]);

  const save = async () => {
    if (!parsed || parsed <= 0) { setFields({ amount: ["Geçerli bir tutar girin."] }); return; }
    setBusy(true);
    setErr(null);
    setFields({});
    try {
      const body: Record<string, unknown> = { user_id: target.userId, amount: parsed, paid_on: paidOn, payment_method: method, receipt_no: receipt || null, note: note || null, allocation_mode: mode };
      if (mode === "period") body.period = period;
      await officeCall("reports/advisor-dues/payments", officeId, { method: "POST", body });
      try { window.localStorage.setItem(LAST_METHOD_KEY, method); } catch { /* ignore */ }
      onSaved("Tahsilat kaydedildi.");
    } catch (e) {
      const info = errorInfo(e);
      setErr(info.message || "Tahsilat kaydedilemedi.");
      setFields(info.fields);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <div className="ad-modal-bg" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Tahsilat Ekle" onClick={(e) => e.stopPropagation()}>
          <h3>Tahsilat Ekle — {target.name}</h3>
          <p>Açık borç: <strong>{openTotal === null ? "…" : fmtDuesMoney(openTotal)}</strong>{open.length ? " (" + open.map((o) => o.period_label + " " + fmtDuesMoney(o.remaining)).join(" + ") + ")" : ""}</p>
          <label>Tutar
            <span className="ad-inline">
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <button type="button" className="ad-btn" disabled={openTotal === null} onClick={() => setAmount(new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(openTotal ?? 0))}>Tam ödendi</button>
            </span>
            {fields.amount ? <span className="ad-err">{fields.amount[0]}</span> : null}
          </label>
          <label>Tarih <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></label>
          <fieldset className="ad-seg-field"><legend>Yöntem</legend>
            {Object.keys(DUES_METHOD_LABEL).map((m) => <label key={m} className="ad-radio"><input type="radio" name="ad-method" checked={method === m} onChange={() => setMethod(m)} /> {DUES_METHOD_LABEL[m]}</label>)}
          </fieldset>
          <details><summary>Makbuz no / açıklama</summary>
            <label>Makbuz no <input value={receipt} maxLength={80} onChange={(e) => setReceipt(e.target.value)} /></label>
            <label>Açıklama <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
          </details>
          <fieldset className="ad-seg-field"><legend>Mahsup</legend>
            <label className="ad-radio"><input type="radio" name="ad-mode" checked={mode === "fifo"} onChange={() => setMode("fifo")} /> En eski borçtan başla (önerilen)</label>
            <label className="ad-radio"><input type="radio" name="ad-mode" checked={mode === "period"} onChange={() => setMode("period")} /> Seçili döneme yaz
              <select aria-label="Seçili dönem" value={period} disabled={mode !== "period"} onChange={(e) => setPeriod(e.target.value)}>
                {(open.length ? open.map((o) => o.period) : [target.period]).map((p) => <option key={p} value={p}>{periodLabelTr(p)}</option>)}
              </select>
            </label>
          </fieldset>
          <p className="ad-preview">Önizleme: {plan.length ? plan.map((p) => p.period_label + " " + fmtDuesMoney(p.amount)).join(" · ") : "—"}</p>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            <button type="button" className="ad-btn ad-primary" disabled={busy} onClick={save}>Kaydet</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ------------------------------------------------------------------ Tekil borç

function ManualDueDialog({ target, period: initial, onClose, onSaved }: { target: { userId: number; name: string }; period: string; onClose: () => void; onSaved: (m: string) => void }) {
  const { officeId } = useOffice();
  const [period, setPeriod] = useState(initial);
  const [amount, setAmount] = useState("");
  const [exempt, setExempt] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    const parsed = amount.trim() === "" ? null : parseDuesAmount(amount);
    if (!exempt && amount.trim() !== "" && parsed === null) { setErr("Geçerli bir tutar girin."); return; }
    setBusy(true);
    setErr(null);
    try {
      const body: Record<string, unknown> = { user_id: target.userId, period, is_exempt: exempt, reason: reason || null };
      if (!exempt && parsed !== null) body.amount = parsed;
      await officeCall("reports/advisor-dues", officeId, { method: "POST", body });
      onSaved("Borç kaydedildi.");
    } catch (e) {
      setErr(errorInfo(e).message || "Borç kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <div className="ad-modal-bg" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Borç ekle" onClick={(e) => e.stopPropagation()}>
          <h3>Borç ekle — {target.name}</h3>
          <label>Dönem <input type="month" value={period} onChange={(e) => { if (e.target.value) setPeriod(e.target.value); }} /></label>
          <label className="ad-check"><input type="checkbox" checked={exempt} onChange={(e) => setExempt(e.target.checked)} /> Bu dönem muaf</label>
          {!exempt ? <label>Tutar (boşsa varsayılan / özel tutar) <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label> : null}
          <label>Gerekçe / not <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            <button type="button" className="ad-btn ad-primary" disabled={busy} onClick={save}>Kaydet</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ------------------------------------------------------------------ Geçmiş çekmecesi

function HistoryDrawer({ userId, period, canWrite, onClose, onPay, onManual, onConfirm, onChanged, reloadKey }: {
  userId: number; period: string; canWrite: boolean; onClose: () => void; onPay: (name: string) => void; onManual: (name: string) => void;
  onConfirm: (c: ConfirmState) => void; onChanged: (m: string) => void; reloadKey: number;
}) {
  const { officeId } = useOffice();
  const [d, setD] = useState<DuesDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editPeriod, setEditPeriod] = useState<DuesPeriod | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [local, setLocal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (officeCall("reports/advisor-dues/advisors/" + userId, officeId) as unknown as Promise<{ data: DuesDetail }>)
      .then((r) => { if (!cancelled) setD(r.data); })
      .catch((e) => { if (!cancelled) setErr(errorInfo(e).status === 404 ? "Danışman bulunamadı." : "Aidat geçmişi yüklenemedi."); });
    return () => { cancelled = true; };
  }, [userId, reloadKey, local, officeId]);

  return (
    <Portal>
      <div className="ad-drawer-bg" onClick={onClose}>
        <aside className="ad-drawer" role="dialog" aria-modal="true" aria-label="Aidat geçmişi" onClick={(e) => e.stopPropagation()}>
          <div className="ad-drawer-head"><h3>{d ? d.name : "Aidat geçmişi"} — Aidat geçmişi</h3><button type="button" className="ad-btn" aria-label="Kapat" onClick={onClose}>✕</button></div>
          {err ? <p className="ad-err">{err}</p> : null}
          {!d && !err ? <p>Yükleniyor…</p> : null}
          {d ? (
            <>
              <p>Açık toplam: <strong>{fmtDuesMoney(d.open_total)}</strong> {canWrite && d.open_total > 0 ? <button type="button" className="ad-btn ad-primary" onClick={() => onPay(d.name)}>Tahsilat Ekle</button> : null}</p>
              <p>Özel tutar: {d.override.custom_amount !== null ? fmtDuesMoney(d.override.custom_amount) : "—"} · Muafiyet: {d.override.is_exempt ? ((d.override.exempt_from ? periodLabelTr(d.override.exempt_from) : "başlangıçsız") + " – " + (d.override.exempt_to ? periodLabelTr(d.override.exempt_to) : "süresiz")) : "—"} {canWrite ? <button type="button" className="ad-link" onClick={() => setOverrideOpen(true)}>Düzenle</button> : null}</p>
              {canWrite ? <button type="button" className="ad-btn" onClick={() => onManual(d.name)}>Borç ekle</button> : null}

              <h4>Dönemler</h4>
              <table className="ad-table ad-compact">
                <tbody>
                  {d.periods.map((p) => (
                    <tr key={p.id}>
                      <td>{p.period_label}</td>
                      <td>{p.is_exempt ? "Muaf" : fmtDuesMoney(p.amount)}{p.is_reduced ? " ↓" : ""}</td>
                      <td>{p.is_exempt || p.status === "cancelled" ? "—" : fmtDuesMoney(p.paid)}</td>
                      <td>{p.is_exempt || p.status === "cancelled" ? "—" : fmtDuesMoney(p.remaining)}</td>
                      <td><StatusBadge status={p.status} label={p.status_label} /></td>
                      <td>{canWrite && p.status !== "cancelled" ? <button type="button" className="ad-link" onClick={() => setEditPeriod(p)}>Düzenle</button> : null}
                        {canWrite && p.status !== "cancelled" && p.paid === 0 ? <button type="button" className="ad-link ad-danger" onClick={() => onConfirm({ kind: "due", id: p.id, userId })}>İptal</button> : null}</td>
                    </tr>
                  ))}
                  {d.periods.length === 0 ? <tr><td>Henüz borçlandırma yok.</td></tr> : null}
                </tbody>
              </table>
              {canWrite && !d.periods.some((p) => p.period === period && p.status !== "cancelled") ? (
                <ExemptPeriodButton userId={userId} period={period} onDone={(m) => { setLocal((n) => n + 1); onChanged(m); }} />
              ) : null}

              <h4>Tahsilatlar</h4>
              <ul className="ad-list">
                {d.payments.map((p) => (
                  <li key={p.id} className={p.cancelled ? "ad-cancelled" : ""}>
                    <span>{fmtDuesDate(p.paid_on)}</span> <span>{fmtDuesMoney(p.amount)}</span> <span>{p.payment_method_label ?? ""}</span> <span>{p.receipt_no ?? ""}</span>
                    <small>{p.allocations.map((a) => a.period_label + " " + fmtDuesMoney(a.amount)).join(" · ")}</small>
                    {p.cancelled ? <span className="ad-badge">İptal</span> : canWrite ? <button type="button" className="ad-link ad-danger" onClick={() => onConfirm({ kind: "payment", id: p.id, userId })}>İptal</button> : null}
                  </li>
                ))}
                {d.payments.length === 0 ? <li>Tahsilat yok.</li> : null}
              </ul>

              <h4>İşlem geçmişi</h4>
              <ul className="ad-list">
                {d.history.map((h) => <li key={h.id}><span>{h.created_at}</span> <span>{h.performed_by_name ?? "—"}</span> <span>{h.action_label}</span></li>)}
                {d.history.length === 0 ? <li>İşlem yok.</li> : null}
              </ul>
            </>
          ) : null}
          {editPeriod ? <PeriodEditDialog p={editPeriod} onClose={() => setEditPeriod(null)} onSaved={(m) => { setEditPeriod(null); setLocal((n) => n + 1); onChanged(m); }} /> : null}
          {overrideOpen && d ? <OverrideDialog userId={userId} initial={d.override} onClose={() => setOverrideOpen(false)} onSaved={(m) => { setOverrideOpen(false); setLocal((n) => n + 1); onChanged(m); }} /> : null}
        </aside>
      </div>
    </Portal>
  );
}

function ExemptPeriodButton({ userId, period, onDone }: { userId: number; period: string; onDone: (m: string) => void }) {
  const { officeId } = useOffice();
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    try {
      await officeCall("reports/advisor-dues", officeId, { method: "POST", body: { user_id: userId, period, is_exempt: true } });
      onDone(periodLabelTr(period) + " muaf yapıldı.");
    } catch (e) {
      setErr(errorInfo(e).message || "Muaf yapılamadı.");
    }
  };
  return <p>{periodLabelTr(period)} borçlandırılmamış. <button type="button" className="ad-link" onClick={run}>Bu dönemi muaf yap</button>{err ? <span className="ad-err"> {err}</span> : null}</p>;
}

function PeriodEditDialog({ p, onClose, onSaved }: { p: DuesPeriod; onClose: () => void; onSaved: (m: string) => void }) {
  const { officeId } = useOffice();
  const [amount, setAmount] = useState(new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(p.amount));
  const [reason, setReason] = useState("");
  const [note, setNote] = useState(p.note ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    setErr(null);
    try {
      await officeCall("reports/advisor-dues/" + p.id, officeId, { method: "PUT", body });
      onSaved(msg);
    } catch (e) {
      setErr(errorInfo(e).message || "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Portal>
      <div className="ad-modal-bg ad-modal-top" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Dönem düzenle" onClick={(e) => e.stopPropagation()}>
          <h3>{p.period_label} — Düzenle</h3>
          {!p.is_exempt ? <label>Tutar <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label> : null}
          <label>Gerekçe <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
          <label>Not <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            {p.is_exempt ? (
              <button type="button" className="ad-btn" disabled={busy} onClick={() => send({ is_exempt: false }, "Muafiyet kaldırıldı.")}>Muafiyeti kaldır</button>
            ) : (
              <button type="button" className="ad-btn" disabled={busy || p.paid > 0} onClick={() => send({ is_exempt: true, reason: reason || null }, "Dönem muaf yapıldı.")}>Muaf yap</button>
            )}
            {!p.is_exempt ? <button type="button" className="ad-btn ad-primary" disabled={busy} onClick={() => { const v = parseDuesAmount(amount); if (v === null) { setErr("Geçerli bir tutar girin."); return; } send({ amount: v, reason: reason || null, note: note || null }, "Borç güncellendi."); }}>Kaydet</button> : null}
          </div>
        </div>
      </div>
    </Portal>
  );
}

function OverrideDialog({ userId, initial, onClose, onSaved }: { userId: number; initial: DuesDetail["override"]; onClose: () => void; onSaved: (m: string) => void }) {
  const { officeId } = useOffice();
  const [custom, setCustom] = useState(initial.custom_amount !== null ? new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(initial.custom_amount) : "");
  const [exempt, setExempt] = useState(initial.is_exempt);
  const [from, setFrom] = useState(initial.exempt_from ?? "");
  const [to, setTo] = useState(initial.exempt_to ?? "");
  const [reason, setReason] = useState(initial.reason ?? "");
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    const v = custom.trim() === "" ? null : parseDuesAmount(custom);
    if (custom.trim() !== "" && v === null) { setErr("Geçerli bir tutar girin."); return; }
    try {
      await officeCall("reports/advisor-dues/overrides/" + userId, officeId, { method: "PUT", body: { custom_amount: v, is_exempt: exempt, exempt_from: exempt && from ? from : null, exempt_to: exempt && to ? to : null, reason: reason || null } });
      onSaved("Özel tutar / muafiyet kaydedildi.");
    } catch (e) {
      setErr(errorInfo(e).message || "Kaydedilemedi.");
    }
  };
  return (
    <Portal>
      <div className="ad-modal-bg ad-modal-top" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Özel tutar / muafiyet" onClick={(e) => e.stopPropagation()}>
          <h3>Özel tutar / muafiyet</h3>
          <label>Danışman bazlı özel tutar (boşsa ofis varsayılanı) <input inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} /></label>
          <label className="ad-check"><input type="checkbox" checked={exempt} onChange={(e) => setExempt(e.target.checked)} /> Süreli muafiyet</label>
          {exempt ? (
            <div className="ad-inline">
              <label>Başlangıç <input type="month" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
              <label>Bitiş (boşsa süresiz) <input type="month" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            </div>
          ) : null}
          <label>Gerekçe <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            <button type="button" className="ad-btn ad-primary" onClick={save}>Kaydet</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ------------------------------------------------------------------ İptal onayı

function ConfirmDialog({ state, onClose, onDone }: { state: NonNullable<ConfirmState>; onClose: () => void; onDone: (m: string) => void }) {
  const { officeId } = useOffice();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    try {
      const url = state.kind === "payment" ? "reports/advisor-dues/payments/" + state.id + "/cancel" : "reports/advisor-dues/" + state.id + "/cancel";
      await officeCall(url, officeId, { method: "POST", body: {} });
      onDone(state.kind === "payment" ? "Tahsilat iptal edildi." : "Borç iptal edildi.");
    } catch (e) {
      setErr(errorInfo(e).message || "İptal edilemedi.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Portal>
      <div className="ad-modal-bg ad-modal-top" onClick={onClose}>
        <div className="ad-modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <p>{state.kind === "payment" ? "Bu tahsilatı iptal etmek istiyor musunuz? İlgili dönemlerin kalan borcu geri açılır." : "Bu borcu iptal etmek istiyor musunuz?"}</p>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Vazgeç</button>
            <button type="button" className="ad-btn ad-danger-btn" disabled={busy} onClick={run}>İptal et</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ------------------------------------------------------------------ Ayarlar

function SettingsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (m: string) => void }) {
  const { officeId } = useOffice();
  const [amount, setAmount] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [overrides, setOverrides] = useState<DuesOverride[]>([]);
  const [editing, setEditing] = useState<DuesOverride | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    (officeCall("reports/advisor-dues/settings", officeId) as unknown as Promise<{ data: { default_monthly_amount: number | null; due_day: number | null; overrides: DuesOverride[] } }>)
      .then((r) => {
        setAmount(r.data.default_monthly_amount !== null ? new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(r.data.default_monthly_amount) : "");
        setDueDay(r.data.due_day !== null ? String(r.data.due_day) : "");
        setOverrides(r.data.overrides);
      })
      .catch(() => setErr("Aidat ayarları yüklenemedi."));
  }, [tick, officeId]);
  const save = async () => {
    const v = amount.trim() === "" ? null : parseDuesAmount(amount);
    if (amount.trim() !== "" && v === null) { setErr("Geçerli bir tutar girin."); return; }
    try {
      await officeCall("reports/advisor-dues/settings", officeId, { method: "PUT", body: { default_monthly_amount: v, due_day: dueDay.trim() === "" ? null : Number(dueDay) } });
      onSaved("Aidat ayarları kaydedildi.");
      onClose();
    } catch (e) {
      setErr(errorInfo(e).message || "Ayarlar kaydedilemedi.");
    }
  };
  const special = overrides.filter((o) => o.custom_amount !== null || o.is_exempt);
  return (
    <Portal>
      <div className="ad-modal-bg" onClick={onClose}>
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="Aidat ayarları" onClick={(e) => e.stopPropagation()}>
          <h3>Aidat ayarları</h3>
          <label>Ofis varsayılan aylık aidat tutarı (₺) <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>Vade günü (boşsa ayın son günü) <input type="number" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} /></label>
          <h4>Danışman bazlı özel tutar / muafiyet</h4>
          <ul className="ad-list">
            {special.map((o) => <li key={o.user_id}><span>{o.name}</span> <span>{o.custom_amount !== null ? fmtDuesMoney(o.custom_amount) : ""}</span> {o.is_exempt ? <span className="ad-badge">Muaf</span> : null} <button type="button" className="ad-link" onClick={() => setEditing(o)}>Düzenle</button></li>)}
          </ul>
          <label>Danışman seç
            <select value="" onChange={(e) => { const o = overrides.find((x) => String(x.user_id) === e.target.value); if (o) setEditing(o); }}>
              <option value="">Özel tutar / muafiyet ekle…</option>
              {overrides.map((o) => <option key={o.user_id} value={o.user_id}>{o.name}{o.role_label ? " (" + o.role_label + ")" : ""}</option>)}
            </select>
          </label>
          {err ? <p className="ad-err" role="alert">{err}</p> : null}
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={onClose}>Kapat</button>
            <button type="button" className="ad-btn ad-primary" onClick={save}>Kaydet</button>
          </div>
          {editing ? <OverrideDialog userId={editing.user_id} initial={editing} onClose={() => setEditing(null)} onSaved={(m) => { setEditing(null); setTick((t) => t + 1); onSaved(m); }} /> : null}
        </div>
      </div>
    </Portal>
  );
}

const AD_CSS = [
  ".ad-root{display:grid;gap:12px}",
  ".ad-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.ad-head h2{margin:0;font-size:18px}",
  ".ad-head-actions{display:flex;gap:8px;flex-wrap:wrap}",
  ".ad-btn{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer}.ad-btn:disabled{opacity:.5;cursor:not-allowed}",
  ".ad-primary{background:#002172;color:#fff;border-color:#002172}",
  ".ad-link{background:none;border:0;color:#002172;cursor:pointer;font:inherit;text-decoration:underline;padding:0 4px}",
  ".ad-danger{color:#b91c1c}.ad-danger-btn{background:#b91c1c;color:#fff;border-color:#b91c1c}",
  ".ad-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}",
  ".ad-kpi{border:1px solid #e5e7eb;border-radius:10px;padding:10px;display:grid;gap:2px;background:#fff}.ad-kpi span{font-size:12px;color:#475569}.ad-kpi strong{font-size:18px}.ad-kpi small{font-size:12px;color:#64748b}",
  ".ad-toolbar{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.ad-period{display:flex;gap:6px;align-items:center}",
  ".ad-seg{display:inline-flex;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden}.ad-seg button{border:0;background:#fff;padding:6px 10px;font:inherit;cursor:pointer}.ad-seg button[aria-pressed=true]{background:#002172;color:#fff}",
  ".ad-filters{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}.ad-filters label,.ad-modal label{display:grid;gap:4px;font-size:13px}",
  ".ad-filters input,.ad-filters select,.ad-modal input,.ad-modal select,.ad-period input{border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;font:inherit}",
  ".ad-check,.ad-radio{display:inline-flex!important;flex-direction:row;align-items:center;gap:6px}",
  ".ad-table-wrap{overflow-x:auto}.ad-table{width:100%;border-collapse:collapse;font-size:14px}",
  ".ad-table th,.ad-table td{padding:8px;border-bottom:1px solid #e5e7eb;text-align:left;white-space:nowrap;vertical-align:top}",
  ".ad-table tfoot td{font-weight:700}.ad-clickable{cursor:pointer}",
  ".ad-badge{margin-left:6px;font-size:11px;background:#e2e8f0;border-radius:6px;padding:1px 6px}",
  ".ad-status{font-size:12px;border-radius:6px;padding:2px 8px;background:#e2e8f0}.ad-st-paid{background:#dcfce7}.ad-st-partial{background:#fef9c3}.ad-st-overdue{background:#fee2e2}.ad-st-exempt{background:#e0e7ff}.ad-st-cancelled{background:#f1f5f9;text-decoration:line-through}",
  ".ad-cell-btn{background:none;border:0;font:inherit;cursor:pointer;padding:0}",
  ".ad-cards{display:none;list-style:none;margin:0;padding:0;gap:8px}.ad-card{border:1px solid #e5e7eb;border-radius:10px;padding:10px;display:grid;gap:4px}.ad-card-title{font-weight:700}.ad-card-actions{display:flex;gap:8px;flex-wrap:wrap}",
  ".ad-empty{padding:16px;border:1px dashed #cbd5e1;border-radius:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
  ".ad-skeleton{padding:24px;color:#64748b}",
  ".ad-err{color:#b91c1c;font-size:13px}",
  ".ad-mobile-filter,.ad-fab{display:none}",
  ".ad-portal .ad-drawer-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1000;display:flex;justify-content:flex-end}",
  ".ad-drawer{background:#fff;width:min(560px,100%);height:100%;overflow:auto;padding:16px;display:grid;gap:8px;align-content:start}",
  ".ad-drawer-head{display:flex;justify-content:space-between;align-items:center}",
  ".ad-portal .ad-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1001;display:flex;align-items:flex-end}",
  ".ad-sheet{background:#fff;width:100%;border-radius:12px 12px 0 0;padding:16px;display:grid;gap:12px;max-height:90vh;overflow:auto}",
  ".ad-portal .ad-modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1002;display:flex;align-items:center;justify-content:center;padding:16px}",
  ".ad-portal .ad-modal-top{z-index:1004}",
  ".ad-modal{background:#fff;border-radius:12px;padding:16px;width:min(520px,100%);max-height:90vh;overflow:auto;display:grid;gap:10px}.ad-modal h3{margin:0}",
  ".ad-summary,.ad-preview-list,.ad-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}.ad-preview-list li,.ad-list li{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;border-bottom:1px solid #f1f5f9;padding:4px 0}",
  ".ad-cancelled{opacity:.6;text-decoration:line-through}",
  ".ad-inline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ad-seg-field{border:0;padding:0;margin:0;display:flex;gap:12px;flex-wrap:wrap}",
  ".ad-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}",
  ".ad-portal .ad-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:8px;z-index:1005}",
  "@media (max-width: 767px){.ad-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ad-desktop-table,.ad-desktop-filters,.ad-head-actions{display:none}.ad-cards{display:grid}.ad-mobile-filter{display:inline-block}.ad-drawer{width:100%}.ad-fab{display:inline-flex;align-items:center;position:fixed;right:16px;bottom:80px;z-index:950;box-shadow:0 4px 12px rgba(0,0,0,.2)}.ad-modal{width:100%;max-height:100vh;height:100%;border-radius:0}.ad-portal .ad-modal-bg{padding:0}}",
].join("");
