"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import {
  ACTION_LABEL, EXPENSE_DEFAULTS, METHOD_LABEL, PERIOD_LABEL, STATUS_LABEL, VAT_RATES, activeFilterCount, categoryLabel, deleteConfirmText,
  expenseExportQuery, expenseQuery, fmtDate, fmtDateTime, fmtMoney, fmtPct, parseAmount, todayIstanbul, vatFromInclusive,
  type ExpenseCategory, type ExpenseDetail, type ExpenseMeta, type ExpenseRow,
} from "@/lib/expense-ledger";

const STORE_KEY = "sk:filters:office-expense-ledger";
const LAST_METHOD_KEY = "sk:office-expense-ledger-last-method";

function useExpenseFilters() {
  const [values, setValues] = useState<Record<string, string>>(EXPENSE_DEFAULTS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stored: Record<string, string> = {};
    try { stored = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}"); } catch { stored = {}; }
    const params = new URLSearchParams(window.location.search);
    const next = { ...EXPENSE_DEFAULTS };
    Object.keys(EXPENSE_DEFAULTS).forEach((k) => { if (typeof stored[k] === "string") next[k] = stored[k]; });
    Object.keys(EXPENSE_DEFAULTS).forEach((k) => {
      const many = params.getAll(k + "[]");
      const v = many.length ? many.join(",") : params.get(k);
      if (v !== null) next[k] = v;
    });
    // localStorage/URL okuması effect içinde; setState mikro göreve ertelenir (set-state-in-effect).
    queueMicrotask(() => { setValues(next); setReady(true); });
  }, []);
  const commit = (next: Record<string, string>) => {
    setValues(next);
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    const params = new URLSearchParams(window.location.search);
    Object.keys(EXPENSE_DEFAULTS).forEach((k) => { params.delete(k); params.delete(k + "[]"); });
    Object.keys(EXPENSE_DEFAULTS).forEach((k) => { if (next[k] && next[k] !== EXPENSE_DEFAULTS[k]) params.set(k, next[k]); });
    params.set("view", "expenses");
    const q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : ""));
  };
  return { values, ready, setValues: commit, clear: () => commit({ ...EXPENSE_DEFAULTS }) };
}

function errorInfo(e: unknown): { status: number; message: string; fields: Record<string, string[]> } {
  if (e instanceof OfficeError) {
    return { status: e.status, message: e.message, fields: (e.fields ?? {}) as unknown as Record<string, string[]> };
  }
  return { status: 0, message: "", fields: {} };
}

/** StartKey API proxy üzerinden Reonix'e giden binary indirme (belge eki). */
async function fetchBlob(path: string, officeId: number | null): Promise<Blob> {
  const headers: Record<string, string> = { Accept: "*/*" };
  if (officeId) headers["X-Portal-Office"] = String(officeId);
  const res = await fetch("/api/v1/portal/office/" + path, { credentials: "include", headers });
  if (!res.ok) throw new OfficeError("Belge bulunamadı.", [], [], res.status);
  return res.blob();
}

type DrawerState = { mode: "new" } | { mode: "edit"; id: number } | null;

export function ExpenseLedgerReport({ onForbidden }: { onForbidden?: () => void }) {
  const { officeId } = useOffice();
  const { values: f, ready, setValues, clear } = useExpenseFilters();
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ExpenseRow[]>([]);
  const [meta, setMeta] = useState<ExpenseMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status: number; fields: Record<string, string[]> } | null>(null);
  const [reload, setReload] = useState(0);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ExpenseRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const query = useMemo(() => expenseQuery(f, page), [f, page]);
  const set = (patch: Record<string, string>) => { setPage(1); setValues({ ...f, ...patch }); };
  const canWrite = meta?.permissions.can_write ?? false;
  // Açık çekmece, kategori çekmecesi, silme onayı veya mobil filtre sayfası varken mobil «+ Gider Ekle» düğmesi gizlenir.
  const overlayOpen = drawer !== null || categoriesOpen || confirmDelete !== null || mobileFilters;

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
    officeCall("reports/expenses?" + query, officeId)
      .then((raw) => {
        const res = raw as unknown as { data: ExpenseRow[]; meta: ExpenseMeta };
        if (cancelled) return;
        const more = page > 1 && typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
        setRows((prev) => (more ? [...prev, ...res.data.filter((r) => !prev.some((p) => p.id === r.id))] : res.data));
        setMeta(res.meta);
      })
      .catch((e) => { if (!cancelled) { setRows([]); setError(errorInfo(e)); if (e instanceof OfficeError && e.status === 403) onForbidden?.(); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query, ready, reload, page, officeId, onForbidden]);

  const refresh = () => { setPage(1); setReload((n) => n + 1); };

  const exportExcel = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const headers: Record<string, string> = { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
      if (officeId) headers["X-Portal-Office"] = String(officeId);
      const res = await fetch("/api/v1/portal/office/reports/expenses/export?" + expenseExportQuery(f), { credentials: "include", headers });
      if (!res.ok) throw new Error("export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ofis-gider-defteri-" + todayIstanbul() + ".xlsx";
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

  const openAttachment = async (r: ExpenseRow) => {
    setAttachmentError(null);
    try {
      const blob = await fetchBlob("reports/expenses/" + r.id + "/attachment", officeId);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setAttachmentError("Belge bulunamadı.");
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await officeCall("reports/expenses/" + confirmDelete.id, officeId, { method: "DELETE" });
      setConfirmDelete(null);
      setDrawer(null);
      setToast("Gider kaydı silindi.");
      refresh();
    } catch (e) {
      setToast(errorInfo(e).status === 404 ? "Gider kaydı bulunamadı." : "Gider silinemedi. Tekrar deneyin.");
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const sortBy = (key: string) => set({ sort: key, dir: f.sort === key && f.dir === "asc" ? "desc" : "asc" });
  const arrow = (key: string) => (f.sort === key ? (f.dir === "asc" ? " ▲" : " ▼") : "");
  const hasBranches = meta?.has_branches ?? false;
  const total = meta?.pagination.total ?? 0;
  const fieldError = (k: string) => error?.fields[k]?.[0];
  const filterCount = activeFilterCount(f);
  const categories = meta?.options.categories ?? [];
  const selectedCats = f.category_ids ? f.category_ids.split(",") : [];

  const filtersUi = (
    <div className="exp-filters">
      <label>Kategori
        <select multiple aria-label="Kategori" value={selectedCats} onChange={(e) => set({ category_ids: Array.from(e.target.selectedOptions).map((o) => o.value).join(",") })}>
          {categories.map((c) => <option key={c.id} value={c.id}>{categoryLabel(c)}</option>)}
        </select>
      </label>
      <label>Ödeme durumu
        <select value={f.payment_status} onChange={(e) => set({ payment_status: e.target.value })}>
          <option value="">Tümü</option>
          <option value="paid">Ödendi</option>
          <option value="pending">Bekliyor</option>
        </select>
      </label>
      <label>Ödeme yöntemi
        <select value={f.payment_method} onChange={(e) => set({ payment_method: e.target.value })}>
          <option value="">Tümü</option>
          {Object.keys(METHOD_LABEL).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
        </select>
      </label>
      {hasBranches ? (
        <label>Şube
          <select value={f.branch_id} onChange={(e) => set({ branch_id: e.target.value })}>
            <option value="">Tümü</option>
            {(meta?.options.branches ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      ) : null}
      <label>Belge eki
        <select value={f.attachment} onChange={(e) => set({ attachment: e.target.value })}>
          <option value="">Tümü</option>
          <option value="with">Ekli</option>
          <option value="without">Eksik</option>
        </select>
      </label>
      {f.period === "custom" ? (
        <label className="exp-range-field">Tarih aralığı
          <span className="exp-range">
            <input type="date" aria-label="Başlangıç tarihi" value={f.from} onChange={(e) => set({ from: e.target.value })} />
            <span>–</span>
            <input type="date" aria-label="Bitiş tarihi" value={f.to} onChange={(e) => set({ to: e.target.value })} />
          </span>
          {fieldError("from") || fieldError("to") ? <small className="exp-err">{fieldError("from") ?? fieldError("to")}</small> : null}
        </label>
      ) : null}
      <label>Ara
        <input type="search" placeholder="açıklama, tedarikçi, belge no" value={f.q} onChange={(e) => set({ q: e.target.value })} />
      </label>
      <button type="button" className="exp-btn" onClick={() => { setPage(1); clear(); }}>Temizle</button>
      <button type="button" className="exp-link exp-cat-link" onClick={() => { setMobileFilters(false); setCategoriesOpen(true); }}>Kategoriler</button>
    </div>
  );

  if (error?.status === 403) {
    return <p role="alert" className="exp-alert">Bu raporu görüntüleme yetkiniz yok.</p>;
  }

  const k = meta?.kpis;
  const periodChips = (
    <div className="exp-periods" role="group" aria-label="Dönem">
      {["this_month", "last_month", "this_year", "custom"].map((p) => (
        <button key={p} type="button" aria-pressed={(f.period || "this_month") === p} className={"exp-chip" + ((f.period || "this_month") === p ? " exp-chip-on" : "")}
          onClick={() => set(p === "custom" ? { period: "custom", from: f.from || meta?.period.from || "", to: f.to || meta?.period.to || "" } : { period: p, from: "", to: "" })}>{PERIOD_LABEL[p]}</button>
      ))}
    </div>
  );

  return (
    <div className="exp-root">
      <style>{EXP_CSS}</style>
      <header className="exp-head">
        <h2>Gider Defteri</h2>
        <div className="exp-head-actions">
          {canWrite ? <button type="button" className="exp-btn exp-primary" onClick={() => setDrawer({ mode: "new" })}>+ Gider Ekle</button> : null}
          <button type="button" className="exp-btn" disabled={exporting || total === 0} onClick={exportExcel}>{exporting ? "Hazırlanıyor…" : "Excel'e Aktar"}</button>
        </div>
      </header>
      {exportError ? <p role="alert" className="exp-err">{exportError}</p> : null}
      {attachmentError ? <p role="alert" className="exp-err">{attachmentError}</p> : null}

      <section className="exp-kpis" aria-label="Özet">
        <div className="exp-kpi">
          <span>Dönem toplam gideri</span>
          <strong>{loading && !meta ? "…" : fmtMoney(k?.total ?? 0)}</strong>
          <small>{k?.count ?? 0} kayıt{k && k.vat_total > 0 ? " · KDV: " + fmtMoney(k.vat_total) : ""}</small>
        </div>
        <button type="button" className="exp-kpi" onClick={() => set({ payment_status: "paid" })}>
          <span>Ödenen</span>
          <strong>{loading && !meta ? "…" : fmtMoney(k?.paid ?? 0)}</strong>
          <small>{k?.paid_count ?? 0} kayıt</small>
        </button>
        <button type="button" className="exp-kpi" onClick={() => set({ payment_status: "pending" })}>
          <span>Bekleyen</span>
          <strong>{loading && !meta ? "…" : fmtMoney(k?.pending ?? 0)}</strong>
          <small>{k?.pending_count ?? 0} kayıt</small>
        </button>
        <button type="button" className="exp-kpi" disabled={!k?.top_category} onClick={() => { if (k?.top_category) set({ category_ids: String(k.top_category.id) }); }}>
          <span>En büyük kategori</span>
          <strong>{k?.top_category ? k.top_category.name : "—"}</strong>
          <small>{k?.top_category ? fmtPct(k.top_category.share) + " · " + fmtMoney(k.top_category.total) : ""}</small>
        </button>
        <div className="exp-kpi">
          <span>Aylık ortalama</span>
          <strong>{loading && !meta ? "…" : fmtMoney(k?.monthly_average ?? 0)}</strong>
          <small>{k?.month_count ?? 0} ay</small>
        </div>
      </section>

      <div className="exp-desktop-periods">{periodChips}</div>
      <div className="exp-desktop-filters">{filtersUi}</div>
      <div className="exp-mobile-bar">
        <select aria-label="Dönem" value={f.period || "this_month"} onChange={(e) => set(e.target.value === "custom" ? { period: "custom", from: f.from || meta?.period.from || "", to: f.to || meta?.period.to || "" } : { period: e.target.value, from: "", to: "" })}>
          {["this_month", "last_month", "this_year", "custom"].map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
        </select>
        <button type="button" className="exp-btn" onClick={() => setMobileFilters(true)}>Filtrele ({filterCount})</button>
        <button type="button" className="exp-btn" disabled={exporting || total === 0} onClick={exportExcel}>Excel</button>
      </div>
      {mobileFilters && typeof document !== "undefined" ? createPortal(
        <div className="exp-sheet-bg exp-portal" onClick={() => setMobileFilters(false)}>
          <style>{EXP_CSS}</style>
          <div className="exp-sheet" role="dialog" aria-modal="true" aria-label="Filtreler" onClick={(e) => e.stopPropagation()}>
            {filtersUi}
            <button type="button" className="exp-btn exp-primary" onClick={() => setMobileFilters(false)}>Uygula</button>
          </div>
        </div>,
        document.body,
      ) : null}

      {error && error.status !== 403 ? (
        <div role="alert" className="exp-alert">
          <p>Gider defteri alınamadı. Tekrar deneyin.</p>
          <button type="button" className="exp-btn" onClick={() => setReload((n) => n + 1)}>Tekrar dene</button>
        </div>
      ) : null}

      {!error && loading && rows.length === 0 ? <div className="exp-skeleton" aria-busy="true">Yükleniyor…</div> : null}

      {!error && !loading && rows.length === 0 ? (
        <div className="exp-empty">
          {meta && !meta.has_any ? (
            <>
              <p>Henüz gider kaydı yok.</p>
              {canWrite ? <button type="button" className="exp-btn exp-primary" onClick={() => setDrawer({ mode: "new" })}>+ Gider Ekle</button> : null}
            </>
          ) : (
            <>
              <p>Bu filtreyle kayıt yok.</p>
              <button type="button" className="exp-btn" onClick={() => { setPage(1); clear(); }}>Filtreleri temizle</button>
            </>
          )}
        </div>
      ) : null}

      {rows.length > 0 ? (
        <>
          <div className="exp-scroll exp-desktop-table">
            <table className="exp-table">
              <thead>
                <tr>
                  <th><button type="button" onClick={() => sortBy("date")}>Tarih{arrow("date")}</button></th>
                  <th><button type="button" onClick={() => sortBy("category")}>Kategori{arrow("category")}</button></th>
                  <th>Açıklama / Tedarikçi</th>
                  {hasBranches ? <th>Şube</th> : null}
                  <th>Ödeme yöntemi</th>
                  <th>Durum</th>
                  <th className="exp-num"><button type="button" onClick={() => sortBy("amount")}>Tutar{arrow("amount")}</button></th>
                  <th>Belge</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => setDrawer({ mode: "edit", id: r.id })} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setDrawer({ mode: "edit", id: r.id }); }}>
                    <td>{fmtDate(r.spent_on)}{r.edited && r.last_edit ? <span className="exp-edited" title={"Son değişiklik: " + (r.last_edit.by ?? "—") + " · " + fmtDateTime(r.last_edit.at)}>düzenlendi</span> : null}</td>
                    <td>{r.category_name}{!r.category_active ? <span className="exp-muted"> (pasif)</span> : null}</td>
                    <td className="exp-desc"><span>{r.description}</span>{r.vendor ? <small>{r.vendor}</small> : null}</td>
                    {hasBranches ? <td>{r.branch_name ?? "—"}</td> : null}
                    <td>{r.payment_method ? (METHOD_LABEL[r.payment_method] ?? r.payment_method) : "—"}</td>
                    <td><span className={"exp-badge " + (r.payment_status === "pending" ? "exp-pending" : "exp-paid")}>{STATUS_LABEL[r.payment_status] ?? r.payment_status}</span></td>
                    <td className="exp-num"><span>{fmtMoney(r.amount)}</span>{r.vat_amount !== null ? <small>KDV {fmtMoney(r.vat_amount)}</small> : null}</td>
                    <td>{r.has_attachment ? <button type="button" className="exp-link" aria-label="Belge ekini aç" title={r.attachment_name ?? "Belge eki"} onClick={(e) => { e.stopPropagation(); openAttachment(r); }}>📎</button> : "—"}</td>
                    <td className="exp-actions">
                      {canWrite ? (
                        <>
                          <button type="button" className="exp-link" onClick={(e) => { e.stopPropagation(); setDrawer({ mode: "edit", id: r.id }); }}>Düzenle</button>
                          <button type="button" className="exp-link exp-danger" onClick={(e) => { e.stopPropagation(); setConfirmDelete(r); }}>Sil</button>
                        </>
                      ) : (
                        <button type="button" className="exp-link" onClick={(e) => { e.stopPropagation(); setDrawer({ mode: "edit", id: r.id }); }}>Görüntüle</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              {meta ? (
                <tfoot>
                  <tr>
                    <td colSpan={hasBranches ? 6 : 5}>Dönem toplamı · {meta.totals.count} kayıt</td>
                    <td className="exp-num"><span>{fmtMoney(meta.totals.amount)}</span>{meta.totals.vat_amount > 0 ? <small>KDV {fmtMoney(meta.totals.vat_amount)}</small> : null}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>

          <ul className="exp-cards">
            {rows.map((r) => (
              <li key={r.id}>
                <button type="button" className="exp-card" onClick={() => setDrawer({ mode: "edit", id: r.id })}>
                  <span className="exp-card-title"><span>{fmtDate(r.spent_on)} · {r.category_name}</span><strong>{fmtMoney(r.amount)}</strong></span>
                  <span>{r.description}{r.vendor ? <small className="exp-muted"> · {r.vendor}</small> : null}</span>
                  <span className="exp-card-meta">
                    <span className={"exp-badge " + (r.payment_status === "pending" ? "exp-pending" : "exp-paid")}>{STATUS_LABEL[r.payment_status] ?? r.payment_status}</span>
                    {r.payment_method ? <span> · {METHOD_LABEL[r.payment_method] ?? r.payment_method}</span> : null}
                    {r.has_attachment ? <span> · 📎</span> : null}
                    {r.edited ? <span className="exp-edited">düzenlendi</span> : null}
                  </span>
                </button>
              </li>
            ))}
            {meta ? <li className="exp-card-total">Dönem toplamı · {meta.totals.count} kayıt · <strong>{fmtMoney(meta.totals.amount)}</strong></li> : null}
          </ul>

          {meta ? (
            <div className="exp-pager">
              <span>{meta.pagination.from}–{meta.pagination.to} / {meta.pagination.total}</span>
              <span className="exp-desktop-pager">
                <button type="button" className="exp-btn" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Önceki</button>
                <button type="button" className="exp-btn" disabled={page >= meta.pagination.last_page || loading} onClick={() => setPage((p) => p + 1)}>Sonraki</button>
              </span>
              {meta.pagination.page < meta.pagination.last_page ? (
                <button type="button" className="exp-btn exp-more" disabled={loading} onClick={() => setPage(meta.pagination.page + 1)}>Daha fazla göster</button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {canWrite && !overlayOpen && typeof document !== "undefined" ? createPortal(
        <div className="exp-portal exp-fab-portal">
          <style>{EXP_CSS}</style>
          <button type="button" className="exp-btn exp-primary exp-fab" onClick={() => setDrawer({ mode: "new" })}>+ Gider Ekle</button>
        </div>,
        document.body,
      ) : null}

      {drawer !== null && meta ? (
        <ExpenseDrawer
          officeId={officeId}
          state={drawer}
          meta={meta}
          canWrite={canWrite}
          onClose={() => setDrawer(null)}
          onSaved={(msg) => { setToast(msg); refresh(); }}
          onDelete={(r) => setConfirmDelete(r)}
          onCategoriesChanged={() => setReload((n) => n + 1)}
        />
      ) : null}

      {categoriesOpen ? <CategoryDrawer officeId={officeId} canWrite={canWrite} onClose={() => setCategoriesOpen(false)} onChanged={() => setReload((n) => n + 1)} /> : null}

      {confirmDelete && typeof document !== "undefined" ? createPortal(
        <div className="exp-modal-bg exp-portal" onClick={() => setConfirmDelete(null)}>
          <style>{EXP_CSS}</style>
          <div className="exp-modal" role="alertdialog" aria-modal="true" aria-label="Gider kaydını sil" onClick={(e) => e.stopPropagation()}>
            <p>{deleteConfirmText(confirmDelete)}</p>
            <div className="exp-modal-actions">
              <button type="button" className="exp-btn" onClick={() => setConfirmDelete(null)}>Vazgeç</button>
              <button type="button" className="exp-btn exp-danger-btn" disabled={deleting} onClick={doDelete}>{deleting ? "Siliniyor…" : "Sil"}</button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}

      {toast && typeof document !== "undefined" ? createPortal(
        <div className="exp-toast exp-portal" role="status"><style>{EXP_CSS}</style>{toast}</div>,
        document.body,
      ) : null}
    </div>
  );
}

type FormState = {
  spent_on: string; category_id: string; amount: string; description: string; payment_method: string; payment_status: string;
  vendor: string; document_no: string; vat_included: boolean; vat_rate: string; vat_custom: string; vat_amount: string; vat_manual: boolean;
  branch_id: string; note: string;
};

function emptyForm(meta: ExpenseMeta): FormState {
  let last = "";
  try { last = window.localStorage.getItem(LAST_METHOD_KEY) ?? ""; } catch { last = ""; }
  return {
    spent_on: todayIstanbul(), category_id: "", amount: "", description: "", payment_method: last, payment_status: "paid",
    vendor: "", document_no: "", vat_included: true, vat_rate: String(meta.options.default_vat_rate ?? 20), vat_custom: "", vat_amount: "", vat_manual: false,
    branch_id: "", note: "",
  };
}

function formFromRow(r: ExpenseRow): FormState {
  const hasVat = r.vat_amount !== null;
  const rateStr = r.vat_rate !== null ? String(r.vat_rate) : "";
  const preset = VAT_RATES.map(String).includes(rateStr);
  return {
    spent_on: r.spent_on, category_id: String(r.category_id), amount: String(r.amount).replace(".", ","), description: r.description,
    payment_method: r.payment_method ?? "", payment_status: r.payment_status, vendor: r.vendor ?? "", document_no: r.document_no ?? "",
    vat_included: hasVat, vat_rate: hasVat ? (preset ? rateStr : rateStr ? "custom" : "") : "20", vat_custom: hasVat && !preset ? rateStr.replace(".", ",") : "",
    vat_amount: hasVat ? String(r.vat_amount).replace(".", ",") : "", vat_manual: hasVat && r.vat_rate === null,
    branch_id: r.branch_id !== null ? String(r.branch_id) : "", note: r.note ?? "",
  };
}

function ExpenseDrawer({ officeId, state, meta, canWrite, onClose, onSaved, onDelete, onCategoriesChanged }: {
  officeId: number | null; state: Exclude<DrawerState, null>; meta: ExpenseMeta; canWrite: boolean; onClose: () => void;
  onSaved: (msg: string) => void; onDelete: (r: ExpenseRow) => void; onCategoriesChanged: () => void;
}) {
  const isNew = state.mode === "new";
  const [detail, setDetail] = useState<ExpenseDetail | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(meta));
  const [initial, setInitial] = useState<string>("");
  const [categories, setCategories] = useState<ExpenseCategory[]>(meta.options.categories);
  const [file, setFile] = useState<File | null>(null);
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [askLeave, setAskLeave] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [detailReload, setDetailReload] = useState(0);
  const catRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (isNew) {
      const f0 = emptyForm(meta);
      setForm(f0);
      setInitial(JSON.stringify(f0));
      window.setTimeout(() => catRef.current?.focus(), 50);
      return;
    }
    let cancelled = false;
    officeCall("reports/expenses/" + state.id, officeId)
      .then((raw) => {
        const res = raw as unknown as { data: ExpenseDetail };
        if (cancelled) return;
        setDetail(res.data);
        const f0 = formFromRow(res.data);
        setForm(f0);
        setInitial(JSON.stringify(f0));
        setFile(null);
        setRemoveAttachment(false);
        setMore(!!(res.data.vendor || res.data.document_no || res.data.note || res.data.has_attachment || res.data.branch_id || res.data.vat_amount !== null || res.data.payment_status === "pending"));
        if (canWrite) window.setTimeout(() => catRef.current?.focus(), 50);
      })
      .catch(() => { if (!cancelled) setLoadError("Gider kaydı alınamadı. Tekrar deneyin."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew ? 0 : state.id, detailReload]);

  const dirty = canWrite && (JSON.stringify(form) !== initial || file !== null || removeAttachment);
  const requestClose = useCallback(() => {
    if (dirty) { setAskLeave(true); return; }
    onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") requestClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  const upd = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const amountNum = parseAmount(form.amount);
  const rateNum = form.vat_rate === "custom" ? parseAmount(form.vat_custom) : form.vat_rate === "" ? null : Number(form.vat_rate);
  const computedVat = amountNum !== null && rateNum !== null ? vatFromInclusive(amountNum, rateNum) : null;
  const vatShown = form.vat_manual ? form.vat_amount : computedVat !== null ? String(computedVat).replace(".", ",") : "";

  const addCategory = async () => {
    const name = (newCat ?? "").trim();
    if (!name) return;
    try {
      const res = (await officeCall("reports/expenses/categories", officeId, { method: "POST", body: { name } })) as unknown as { data: ExpenseCategory };
      setCategories((prev) => [...prev, res.data]);
      upd({ category_id: String(res.data.id) });
      setNewCat(null);
      onCategoriesChanged();
    } catch (e) {
      const info = errorInfo(e);
      setErrors((prev) => ({ ...prev, category_id: [info.fields.name?.[0] ?? info.message ?? "Kategori eklenemedi."] }));
    }
  };

  const openAttachment = async () => {
    if (!detail) return;
    setAttachmentError(null);
    try {
      const blob = await fetchBlob("reports/expenses/" + detail.id + "/attachment", officeId);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setAttachmentError("Belge bulunamadı.");
    }
  };

  const save = async (again: boolean) => {
    setSaving(true);
    setErrors({});
    setFormError(null);
    const local: Record<string, string[]> = {};
    if (!form.spent_on) local.spent_on = ["Tarih seçilmelidir."];
    if (!form.category_id) local.category_id = ["Kategori seçilmelidir."];
    if (amountNum === null || amountNum <= 0) local.amount = ["Tutar 0'dan büyük olmalı."];
    if (!form.description.trim()) local.description = ["Açıklama girilmelidir."];
    if (Object.keys(local).length) { setErrors(local); setSaving(false); return; }

    const fd = new FormData();
    fd.append("spent_on", form.spent_on);
    fd.append("category_id", form.category_id);
    fd.append("amount", form.amount.trim());
    fd.append("description", form.description.trim());
    fd.append("payment_method", form.payment_method);
    fd.append("payment_status", form.payment_status || "paid");
    fd.append("vendor", form.vendor.trim());
    fd.append("document_no", form.document_no.trim());
    fd.append("note", form.note.trim());
    fd.append("branch_id", form.branch_id);
    if (form.vat_included && (rateNum !== null || form.vat_manual)) {
      if (rateNum !== null) fd.append("vat_rate", String(rateNum));
      const v = parseAmount(vatShown);
      if (v !== null) fd.append("vat_amount", String(v));
    } else if (!isNew) {
      fd.append("vat_rate", "");
      fd.append("vat_amount", "");
    }
    if (file) fd.append("attachment", file);
    if (!isNew && removeAttachment && !file) fd.append("remove_attachment", "1");
    if (!isNew && detail?.version) fd.append("version", detail.version);

    try {
      if (isNew) {
        await officeCall("reports/expenses", officeId, { method: "POST", form: fd });
      } else {
        await officeCall("reports/expenses/" + state.id, officeId, { method: "POST", form: fd });
      }
      try { if (form.payment_method) window.localStorage.setItem(LAST_METHOD_KEY, form.payment_method); } catch { /* ignore */ }
      onSaved("Gider kaydedildi.");
      if (again && isNew) {
        const next = { ...emptyForm(meta), spent_on: form.spent_on, category_id: form.category_id, payment_method: form.payment_method, payment_status: form.payment_status };
        setForm(next);
        setInitial(JSON.stringify(next));
        setFile(null);
        window.setTimeout(() => catRef.current?.focus(), 50);
      } else {
        onClose();
      }
    } catch (e) {
      const info = errorInfo(e);
      if (info.status === 422) setErrors(info.fields);
      setFormError(info.status === 409 ? "Bu kayıt siz açtıktan sonra değişti. Yenileyip tekrar deneyin." : info.status === 422 ? "Gider kaydedilemedi. Lütfen alanları kontrol edin." : "Gider kaydedilemedi. Tekrar deneyin.");
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) => errors[k]?.[0];
  const readOnly = !canWrite;
  const selectable = categories.filter((c) => c.is_active || String(c.id) === form.category_id);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={isNew ? "Gider ekle" : "Gider detayı"} onClick={requestClose} className="exp-drawer-bg exp-portal">
      <style>{EXP_CSS}</style>
      <aside className="exp-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="exp-drawer-head">
          <h3>{isNew ? "Gider Ekle" : readOnly ? "Gider Detayı" : "Gider Düzenle"}</h3>
          <button type="button" className="exp-btn" onClick={requestClose} aria-label="Kapat">✕</button>
        </div>
        {loadError ? <p role="alert" className="exp-err">{loadError}</p> : null}
        {!isNew && !detail && !loadError ? <p>Yükleniyor…</p> : null}
        {(isNew || detail) ? (
          <form className="exp-form" onSubmit={(e) => { e.preventDefault(); if (!readOnly) save(false); }}>
            <label>Tarih *
              <input type="date" value={form.spent_on} disabled={readOnly} onChange={(e) => upd({ spent_on: e.target.value })} />
              {err("spent_on") ? <small className="exp-err">{err("spent_on")}</small> : null}
            </label>
            <label>Kategori *
              <select ref={catRef} value={form.category_id} disabled={readOnly} onChange={(e) => { if (e.target.value === "__new") { setNewCat(""); return; } upd({ category_id: e.target.value }); }}>
                <option value="">Seçin</option>
                {selectable.map((c) => <option key={c.id} value={c.id}>{categoryLabel(c)}</option>)}
                {!readOnly ? <option value="__new">+ Yeni kategori</option> : null}
              </select>
              {err("category_id") ? <small className="exp-err">{err("category_id")}</small> : null}
            </label>
            {newCat !== null ? (
              <div className="exp-newcat">
                <input type="text" maxLength={80} placeholder="Yeni kategori adı" value={newCat} autoFocus onChange={(e) => setNewCat(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } }} />
                <button type="button" className="exp-btn" onClick={addCategory}>Ekle</button>
                <button type="button" className="exp-btn" onClick={() => setNewCat(null)}>Vazgeç</button>
              </div>
            ) : null}
            <label>Tutar (KDV dahil) *
              <input type="text" inputMode="decimal" placeholder="0,00" value={form.amount} disabled={readOnly} onChange={(e) => upd({ amount: e.target.value })} />
              {err("amount") ? <small className="exp-err">{err("amount")}</small> : null}
            </label>
            <label>Açıklama *
              <input type="text" maxLength={500} value={form.description} disabled={readOnly} onChange={(e) => upd({ description: e.target.value })} />
              {err("description") ? <small className="exp-err">{err("description")}</small> : null}
            </label>

            <button type="button" className="exp-link exp-more-toggle" onClick={() => setMore((m) => !m)} aria-expanded={more}>{more ? "▾" : "▸"} Daha fazla alan</button>
            {more ? (
              <div className="exp-more-fields">
                <label>Ödeme yöntemi
                  <select value={form.payment_method} disabled={readOnly} onChange={(e) => upd({ payment_method: e.target.value })}>
                    <option value="">—</option>
                    {Object.keys(METHOD_LABEL).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
                  </select>
                </label>
                <label>Ödeme durumu
                  <select value={form.payment_status} disabled={readOnly} onChange={(e) => upd({ payment_status: e.target.value })}>
                    <option value="paid">Ödendi</option>
                    <option value="pending">Bekliyor</option>
                  </select>
                </label>
                <label>Tedarikçi
                  <input type="text" maxLength={200} value={form.vendor} disabled={readOnly} onChange={(e) => upd({ vendor: e.target.value })} />
                  {err("vendor") ? <small className="exp-err">{err("vendor")}</small> : null}
                </label>
                <label>Belge no
                  <input type="text" maxLength={80} value={form.document_no} disabled={readOnly} onChange={(e) => upd({ document_no: e.target.value })} />
                </label>
                <div className="exp-vat">
                  <label className="exp-check"><input type="checkbox" checked={form.vat_included} disabled={readOnly} onChange={(e) => upd({ vat_included: e.target.checked, vat_manual: false })} /> KDV dahil</label>
                  {form.vat_included ? (
                    <div className="exp-vat-row">
                      <select aria-label="KDV oranı" value={form.vat_rate} disabled={readOnly} onChange={(e) => upd({ vat_rate: e.target.value, vat_manual: false })}>
                        <option value="">Oran yok</option>
                        {VAT_RATES.map((r) => <option key={r} value={r}>%{r}</option>)}
                        <option value="custom">Özel</option>
                      </select>
                      {form.vat_rate === "custom" ? <input type="text" inputMode="decimal" aria-label="Özel KDV oranı" value={form.vat_custom} disabled={readOnly} onChange={(e) => upd({ vat_custom: e.target.value, vat_manual: false })} /> : null}
                      <input type="text" inputMode="decimal" aria-label="KDV tutarı" placeholder="KDV tutarı" value={vatShown} disabled={readOnly}
                        onChange={(e) => upd({ vat_amount: e.target.value, vat_manual: true })} />
                    </div>
                  ) : null}
                  {err("vat_amount") || err("vat_rate") ? <small className="exp-err">{err("vat_amount") ?? err("vat_rate")}</small> : null}
                </div>
                {meta.has_branches ? (
                  <label>Şube
                    <select value={form.branch_id} disabled={readOnly} onChange={(e) => upd({ branch_id: e.target.value })}>
                      <option value="">—</option>
                      {meta.options.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                    {err("branch_id") ? <small className="exp-err">{err("branch_id")}</small> : null}
                  </label>
                ) : null}
                <label>Belge eki (PDF, JPG, PNG)
                  {detail?.has_attachment && !removeAttachment ? (
                    <span className="exp-attach">
                      <button type="button" className="exp-link" onClick={openAttachment}>📎 {detail.attachment_name ?? "Belge eki"}</button>
                      {!readOnly ? <button type="button" className="exp-link exp-danger" onClick={() => setRemoveAttachment(true)}>Kaldır</button> : null}
                    </span>
                  ) : null}
                  {removeAttachment ? <small className="exp-muted">Belge eki kaydedince kaldırılacak. <button type="button" className="exp-link" onClick={() => setRemoveAttachment(false)}>Geri al</button></small> : null}
                  {!readOnly ? <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRemoveAttachment(false); }} /> : null}
                  {file ? <small>{file.name}</small> : null}
                  {attachmentError ? <small className="exp-err">{attachmentError}</small> : null}
                  {err("attachment") ? <small className="exp-err">{err("attachment")}</small> : null}
                </label>
                <label>Not
                  <textarea rows={3} maxLength={1000} value={form.note} disabled={readOnly} onChange={(e) => upd({ note: e.target.value })} />
                </label>
              </div>
            ) : null}

            {formError ? (
              <div role="alert" className="exp-err">
                {formError}
                {formError.startsWith("Bu kayıt") && !isNew ? <button type="button" className="exp-link" onClick={() => { setFormError(null); setDetailReload((n) => n + 1); }}>Yenile</button> : null}
              </div>
            ) : null}

            {!readOnly ? (
              <div className="exp-drawer-actions">
                <button type="submit" className="exp-btn exp-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Kaydet"}</button>
                {isNew ? <button type="button" className="exp-btn" disabled={saving} onClick={() => save(true)}>Kaydet ve yeni ekle</button> : null}
                <button type="button" className="exp-btn" onClick={requestClose}>Vazgeç</button>
              </div>
            ) : null}

            {!isNew && detail ? (
              <section className="exp-history">
                <h4>Değişiklik geçmişi</h4>
                {detail.created_by_name ? <p className="exp-muted">Kaydeden: {detail.created_by_name}{detail.created_at ? " · " + fmtDateTime(detail.created_at) : ""}</p> : null}
                <ul>
                  {detail.history.map((h, i) => (
                    <li key={i}>
                      <span>{ACTION_LABEL[h.action] ?? h.action}</span> · {h.by ?? "—"} · {fmtDateTime(h.at)}
                      {h.action === "updated" ? <small className="exp-muted"> ({Object.keys(h.changes).map(fieldLabel).join(", ")})</small> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {!isNew && detail && canWrite ? (
              <div className="exp-drawer-delete">
                <button type="button" className="exp-btn exp-danger-btn" onClick={() => onDelete(detail)}>Sil</button>
              </div>
            ) : null}
          </form>
        ) : null}

        {askLeave ? (
          <div className="exp-modal-bg exp-leave" onClick={() => setAskLeave(false)}>
            <div className="exp-modal" role="alertdialog" aria-modal="true" aria-label="Kaydedilmemiş değişiklikler" onClick={(e) => e.stopPropagation()}>
              <p>Değişiklikler kaydedilmedi. Çıkılsın mı?</p>
              <div className="exp-modal-actions">
                <button type="button" className="exp-btn" onClick={() => setAskLeave(false)}>Vazgeç</button>
                <button type="button" className="exp-btn exp-primary" onClick={() => { setAskLeave(false); onClose(); }}>Çık</button>
              </div>
            </div>
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

function fieldLabel(k: string): string {
  const m: Record<string, string> = {
    spent_on: "Tarih", category_id: "Kategori", amount: "Tutar", description: "Açıklama", vendor: "Tedarikçi", document_no: "Belge no",
    branch_id: "Şube", payment_method: "Ödeme yöntemi", payment_status: "Durum", vat_rate: "KDV oranı", vat_amount: "KDV tutarı", note: "Not", attachment: "Belge eki",
  };
  return m[k] ?? k;
}

function CategoryDrawer({ officeId, canWrite, onClose, onChanged }: { officeId: number | null; canWrite: boolean; onClose: () => void; onChanged: () => void }) {
  const [cats, setCats] = useState<ExpenseCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [confirm, setConfirm] = useState<ExpenseCategory | null>(null);
  const [notice, setNotice] = useState<{ cat: ExpenseCategory; text: string } | null>(null);

  const load = useCallback(() => {
    officeCall("reports/expenses/categories", officeId)
      .then((res) => setCats((res as unknown as { data: ExpenseCategory[] }).data))
      .catch(() => setError("Kategoriler alınamadı. Tekrar deneyin."));
  }, [officeId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); load(); onChanged(); } catch (e) { setError(errorInfo(e).message || "İşlem yapılamadı. Tekrar deneyin."); }
  };
  const add = () => { if (!name.trim()) return; run(async () => { await officeCall("reports/expenses/categories", officeId, { method: "POST", body: { name: name.trim() } }); setName(""); }); };
  const rename = () => { if (!editing) return; const e = editing; run(async () => { await officeCall("reports/expenses/categories/" + e.id, officeId, { method: "PUT", body: { name: e.name.trim() } }); setEditing(null); }); };
  const toggle = (c: ExpenseCategory) => run(() => officeCall("reports/expenses/categories/" + c.id, officeId, { method: "PUT", body: { is_active: !c.is_active } }));
  const remove = async (c: ExpenseCategory) => {
    setConfirm(null);
    setError(null);
    try {
      await officeCall("reports/expenses/categories/" + c.id, officeId, { method: "DELETE" });
      load();
      onChanged();
    } catch (e) {
      const info = errorInfo(e);
      if (info.status === 409) setNotice({ cat: c, text: info.message });
      else setError(info.message || "Kategori silinemedi.");
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Kategoriler" onClick={onClose} className="exp-drawer-bg exp-portal">
      <style>{EXP_CSS}</style>
      <aside className="exp-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="exp-drawer-head">
          <h3>Kategoriler</h3>
          <button type="button" className="exp-btn" onClick={onClose} aria-label="Kapat">✕</button>
        </div>
        {error ? <p role="alert" className="exp-err">{error}</p> : null}
        {canWrite ? (
          <div className="exp-newcat">
            <input type="text" maxLength={80} placeholder="Yeni kategori adı" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
            <button type="button" className="exp-btn exp-primary" onClick={add}>Ekle</button>
          </div>
        ) : null}
        <ul className="exp-cat-list">
          {cats.map((c) => (
            <li key={c.id} className={c.is_active ? "" : "exp-cat-passive"}>
              {editing?.id === c.id ? (
                <span className="exp-newcat">
                  <input type="text" maxLength={80} value={editing.name} onChange={(e) => setEditing({ id: c.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); rename(); } }} />
                  <button type="button" className="exp-btn" onClick={rename}>Kaydet</button>
                  <button type="button" className="exp-btn" onClick={() => setEditing(null)}>Vazgeç</button>
                </span>
              ) : (
                <span className="exp-cat-name">{c.name}{c.is_system ? <small className="exp-muted"> · hazır</small> : null}{!c.is_active ? <small className="exp-muted"> · pasif</small> : null}<small className="exp-muted"> · {c.expense_count} gider</small></span>
              )}
              {canWrite && editing?.id !== c.id ? (
                <span className="exp-cat-actions">
                  {!c.is_system ? <button type="button" className="exp-link" onClick={() => setEditing({ id: c.id, name: c.name })}>Yeniden adlandır</button> : null}
                  <button type="button" className="exp-link" onClick={() => toggle(c)}>{c.is_active ? "Pasife al" : "Aktifleştir"}</button>
                  {!c.is_system ? <button type="button" className="exp-link exp-danger" onClick={() => setConfirm(c)}>Sil</button> : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        {confirm ? (
          <div className="exp-modal-bg exp-leave" onClick={() => setConfirm(null)}>
            <div className="exp-modal" role="alertdialog" aria-modal="true" aria-label="Kategoriyi sil" onClick={(e) => e.stopPropagation()}>
              <p>«{confirm.name}» kategorisi silinecek.</p>
              <div className="exp-modal-actions">
                <button type="button" className="exp-btn" onClick={() => setConfirm(null)}>Vazgeç</button>
                <button type="button" className="exp-btn exp-danger-btn" onClick={() => remove(confirm)}>Sil</button>
              </div>
            </div>
          </div>
        ) : null}
        {notice ? (
          <div className="exp-modal-bg exp-leave" onClick={() => setNotice(null)}>
            <div className="exp-modal" role="alertdialog" aria-modal="true" aria-label="Kategori silinemedi" onClick={(e) => e.stopPropagation()}>
              <p>{notice.text}</p>
              <div className="exp-modal-actions">
                <button type="button" className="exp-btn" onClick={() => setNotice(null)}>Vazgeç</button>
                <button type="button" className="exp-btn exp-primary" onClick={() => { const c = notice.cat; setNotice(null); toggle({ ...c, is_active: true }); }}>Pasife al</button>
              </div>
            </div>
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

export const EXPENSE_LEDGER_CSS = [
  ".exp-root{display:grid;gap:12px}",
  ".exp-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.exp-head h2{margin:0;font-size:18px}.exp-head-actions{display:flex;gap:8px;flex-wrap:wrap}",
  ".exp-btn{border:1px solid rgba(0,33,114,.25);background:#fff;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer;text-decoration:none;color:inherit;display:inline-block}",
  ".exp-btn:disabled{opacity:.5;cursor:not-allowed}.exp-primary{background:#002172;color:#fff}.exp-danger-btn{background:#b91c1c;color:#fff;border-color:#b91c1c}",
  ".exp-link{background:none;border:0;padding:0;font:inherit;cursor:pointer;text-decoration:underline;color:#002172}.exp-danger{color:#b91c1c}",
  ".exp-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}",
  ".exp-kpi{border:1px solid rgba(0,33,114,.12);border-radius:10px;background:#fff;padding:10px;text-align:left;font:inherit;cursor:pointer;display:grid;gap:4px;min-width:0}.exp-kpi span{font-size:12px;color:#555}.exp-kpi strong{font-size:18px;overflow-wrap:anywhere}.exp-kpi small{color:#555}",
  ".exp-periods{display:flex;gap:6px;align-items:center;flex-wrap:wrap}",
  ".exp-chip{border:1px solid rgba(0,33,114,.25);background:#fff;border-radius:999px;padding:4px 12px;font:inherit;cursor:pointer;width:auto;flex:0 0 auto}.exp-chip-on{background:#002172;color:#fff}",
  ".exp-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;align-items:end}",
  ".exp-filters>label{min-width:0}",
  ".exp-range-field{grid-column:span 2;min-width:0}",
  ".exp-filters label{display:grid;gap:4px;font-size:12px}.exp-filters select,.exp-filters input{font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px;min-width:0;width:100%;box-sizing:border-box}",
  ".exp-filters select[multiple]{min-height:38px;height:38px}",
  ".exp-range{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:4px;align-items:center}.exp-range input{min-width:0}",
  ".exp-cat-link{justify-self:end;align-self:center}",
  ".exp-scroll{overflow-x:auto}",
  ".exp-table{width:100%;border-collapse:collapse;table-layout:auto;font-size:13px}",
  ".exp-table th,.exp-table td{padding:8px;border-bottom:1px solid #e5e7eb;text-align:left;white-space:nowrap;vertical-align:top}",
  ".exp-table th button{background:none;border:0;font:inherit;font-weight:700;cursor:pointer;padding:0}",
  ".exp-table tbody tr{cursor:pointer}.exp-table tbody tr:hover{background:#f5f7fb}",
  ".exp-table tfoot td{font-weight:700;border-top:2px solid #ccd}",
  ".exp-num{text-align:right!important}.exp-num small,.exp-desc small{display:block;color:#666;font-size:11px}.exp-desc span{display:block;max-width:320px;overflow:hidden;text-overflow:ellipsis}",
  ".exp-actions{display:flex;gap:8px}",
  ".exp-badge{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11px}.exp-paid{background:#e3f5e8;color:#166534}.exp-pending{background:#fff4d6;color:#854d0e}",
  ".exp-edited{font-size:10px;color:#666;margin-left:4px;font-style:italic}.exp-muted{color:#777}",
  ".exp-cards{display:none;list-style:none;padding:0;margin:0;gap:8px}",
  ".exp-card{width:100%;text-align:left;border:1px solid #e5e7eb;border-radius:10px;background:#fff;padding:10px;display:grid;gap:4px;font:inherit;cursor:pointer}.exp-card-title{font-weight:700;display:flex;justify-content:space-between;gap:8px}.exp-card-meta{font-size:12px}.exp-card-total{padding:8px;font-size:13px}",
  ".exp-mobile-bar{display:none;gap:8px}.exp-mobile-bar select{flex:1;min-width:0;font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px}.exp-more{display:none}.exp-fab{display:none}.exp-fab-portal{display:contents}",
  ".exp-pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}",
  ".exp-err{color:#b91c1c}.exp-alert{padding:12px;border:1px solid #f3c2c2;border-radius:8px;background:#fff5f5}",
  ".exp-empty,.exp-skeleton{padding:16px;border:1px dashed #ccd;border-radius:8px;display:grid;gap:8px;justify-items:start}",
  ".exp-portal{font:inherit;color:#111;box-sizing:border-box}.exp-portal *,.exp-portal *::before,.exp-portal *::after{box-sizing:border-box}",
  ".exp-drawer-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1000;display:flex;justify-content:flex-end}",
  ".exp-drawer{position:relative;width:520px;max-width:100%;height:100%;overflow-y:auto;background:#fff;padding:16px;display:grid;gap:10px;align-content:start}",
  ".exp-drawer-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.exp-drawer-head h3{margin:0}",
  ".exp-form{display:grid;gap:10px}.exp-form label,.exp-more-fields label{display:grid;gap:4px;font-size:12px}",
  ".exp-form input,.exp-form select,.exp-form textarea,.exp-newcat input{font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px;min-width:0;width:100%;box-sizing:border-box}",
  ".exp-form input[type=checkbox],.exp-check input[type=checkbox]{width:16px!important;height:16px!important;min-width:16px;min-height:16px;flex:0 0 auto!important;margin:0!important;padding:0!important;-webkit-appearance:auto!important;appearance:auto!important;position:static!important;border-radius:3px;background:none;accent-color:#002172}.exp-check input[type=checkbox]::after,.exp-check input[type=checkbox]::before{content:none!important;display:none!important}",
  ".exp-more-toggle{justify-self:start}.exp-more-fields{display:grid;gap:10px}",
  ".exp-newcat{display:flex;gap:6px;align-items:center}.exp-newcat input{flex:1}",
  ".exp-vat{display:grid;gap:6px}.exp-check{display:inline-flex!important;align-items:center;gap:8px!important;justify-self:start;cursor:pointer}.exp-vat-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr);gap:6px}",
  ".exp-attach{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
  ".exp-drawer-actions{display:flex;gap:8px;flex-wrap:wrap}.exp-drawer-delete{display:flex;justify-content:flex-start;border-top:1px solid #eee;padding-top:10px}",
  ".exp-history h4{margin:0 0 4px;font-size:13px;color:#555}.exp-history ul{margin:0;padding-left:18px;font-size:12px}",
  ".exp-cat-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}.exp-cat-list li{display:flex;justify-content:space-between;gap:8px;align-items:center;border-bottom:1px solid #eee;padding:6px 0;flex-wrap:wrap}.exp-cat-passive{opacity:.6}.exp-cat-actions{display:flex;gap:8px;flex-wrap:wrap}",
  ".exp-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1001;display:flex;align-items:flex-end}",
  ".exp-sheet{background:#fff;width:100%;max-height:85vh;overflow:auto;padding:16px;border-radius:16px 16px 0 0;display:grid;gap:12px}",
  ".exp-modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1002;display:flex;align-items:center;justify-content:center;padding:16px}",
  ".exp-leave{position:absolute;z-index:1002}",
  ".exp-modal{background:#fff;border-radius:12px;padding:16px;max-width:420px;width:100%;display:grid;gap:12px}.exp-modal p{margin:0}.exp-modal-actions{display:flex;gap:8px;justify-content:flex-end}",
  ".exp-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:8px;z-index:1003}",
  "@media (max-width: 1023px){.exp-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}",
  "@media (max-width: 420px){.exp-range-field{grid-column:span 1}}",
  "@media (max-width: 767px){.exp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.exp-kpis>.exp-kpi:last-child{grid-column:span 2}.exp-desktop-table,.exp-desktop-filters,.exp-desktop-periods,.exp-desktop-pager,.exp-head-actions{display:none}.exp-cards{display:grid}.exp-mobile-bar{display:flex}.exp-more{display:inline-block}.exp-drawer{width:100%}.exp-fab{display:inline-flex;align-items:center;position:fixed;right:16px;bottom:80px;z-index:950;box-shadow:0 4px 12px rgba(0,0,0,.2)}}",
].join("\n");

const EXP_CSS = EXPENSE_LEDGER_CSS;
