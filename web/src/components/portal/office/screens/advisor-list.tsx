"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { KvkkAuditDrawer, KvkkExportButton, KvkkSection, useKvkkAccess } from "@/components/portal/office/screens/advisor-kvkk";
import {
  ADVISOR_DEFAULTS, STATUS_BADGE, STATUS_LABEL, activeFilterCount, advisorExportQuery, advisorQuery, closingsLink, documentBadge, fmtDate, performanceLink, rateText,
  type AdvisorMeta, type AdvisorRow,
} from "@/lib/advisor-list";

const STORE_KEY = "sk:filters:office-advisor-list";

function useAdvisorFilters() {
  const [values, setValues] = useState<Record<string, string>>(ADVISOR_DEFAULTS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stored: Record<string, string> = {};
    try { stored = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}"); } catch { stored = {}; }
    const params = new URLSearchParams(window.location.search);
    const next = { ...ADVISOR_DEFAULTS };
    Object.keys(ADVISOR_DEFAULTS).forEach((k) => { if (typeof stored[k] === "string") next[k] = stored[k]; });
    Object.keys(ADVISOR_DEFAULTS).forEach((k) => {
      const many = params.getAll(k + "[]");
      const v = many.length ? many.join(",") : params.get(k);
      if (v !== null) next[k] = v;
    });
    setValues(next);
    setReady(true);
  }, []);
  const commit = (next: Record<string, string>) => {
    setValues(next);
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    const params = new URLSearchParams(window.location.search);
    Object.keys(ADVISOR_DEFAULTS).forEach((k) => { params.delete(k); params.delete(k + "[]"); });
    Object.keys(ADVISOR_DEFAULTS).forEach((k) => { if (next[k] && next[k] !== ADVISOR_DEFAULTS[k]) params.set(k, next[k]); });
    const q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : ""));
  };
  return { values, ready, setValues: commit, clear: () => commit({ ...ADVISOR_DEFAULTS }) };
}

function errorText(e: unknown): { status: number; message: string; fields: Record<string, string[]> } {
  if (e instanceof OfficeError) {
    return { status: e.status, message: e.message, fields: (e.fields ?? {}) as unknown as Record<string, string[]> };
  }
  return { status: 0, message: "", fields: {} };
}

export function AdvisorListReport({ onForbidden }: { onForbidden?: () => void }) {
  const { officeId } = useOffice();
  const canKvkk = useKvkkAccess(officeId);
  const [audit, setAudit] = useState<{ open: boolean; subject: number | null }>({ open: false, subject: null });
  const { values: f, ready, setValues, clear } = useAdvisorFilters();
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdvisorRow[]>([]);
  const [meta, setMeta] = useState<AdvisorMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status: number; fields: Record<string, string[]> } | null>(null);
  const [reload, setReload] = useState(0);
  const [drawer, setDrawer] = useState<number | null>(null);
  const [mobileFilters, setMobileFilters] = useState(false);

  const query = useMemo(() => advisorQuery(f, page), [f, page]);
  const set = (patch: Record<string, string>) => { setPage(1); setValues({ ...f, ...patch }); };

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    officeCall("reports/advisors?" + query, officeId)
      .then((raw) => {
        const res = raw as unknown as { data: AdvisorRow[]; meta: AdvisorMeta };
        if (cancelled) return;
        const more = page > 1 && typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
        setRows((prev) => (more ? [...prev, ...res.data.filter((r) => !prev.some((p) => p.user_id === r.user_id))] : res.data));
        setMeta(res.meta);
      })
      .catch((e) => { if (!cancelled) { setRows([]); setError(errorText(e)); if (e instanceof OfficeError && e.status === 403) onForbidden?.(); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query, ready, reload, page, officeId, onForbidden]);

  const sortBy = (key: string) => set({ sort: key, dir: f.sort === key && f.dir === "asc" ? "desc" : "asc" });
  const arrow = (key: string) => (f.sort === key ? (f.dir === "asc" ? " ▲" : " ▼") : "");
  const showLeft = f.status === "left" || f.status === "all";
  const hasBranches = meta?.has_branches ?? false;
  const total = meta?.pagination.total ?? 0;
  const fieldError = (k: string) => error?.fields[k]?.[0];
  const filterCount = activeFilterCount(f);

  const filtersUi = (
    <div className="adv-filters">
      <label>Rol
        <select multiple value={f.roles ? f.roles.split(",") : []} onChange={(e) => set({ roles: Array.from(e.target.selectedOptions).map((o) => o.value).join(",") })}>
          {(meta?.options.roles ?? []).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        {fieldError("roles") ? <small className="adv-err">{fieldError("roles")}</small> : null}
      </label>
      <label>Unvan
        <select multiple value={f.title_ids ? f.title_ids.split(",") : []} onChange={(e) => set({ title_ids: Array.from(e.target.selectedOptions).map((o) => o.value).join(",") })}>
          {(meta?.options.titles ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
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
      <label>Belge durumu
        <select value={f.document_status} onChange={(e) => set({ document_status: e.target.value })}>
          <option value="">Tümü</option>
          <option value="complete">Tam</option>
          <option value="missing">Eksik</option>
          <option value="expiring">Süresi yaklaşan</option>
          <option value="expired">Süresi dolmuş</option>
          <option value="expiring_or_expired">Süresi yaklaşan / dolmuş</option>
        </select>
      </label>
      <label className="adv-range-field">Üyelik başlangıcı
        <span className="adv-range">
          <input type="date" aria-label="Üyelik başlangıcı başlangıç" value={f.joined_from} onChange={(e) => set({ joined_from: e.target.value })} />
          <span>–</span>
          <input type="date" aria-label="Üyelik başlangıcı bitiş" value={f.joined_to} onChange={(e) => set({ joined_to: e.target.value })} />
        </span>
        {fieldError("joined_from") || fieldError("joined_to") ? <small className="adv-err">{fieldError("joined_from") ?? fieldError("joined_to")}</small> : null}
      </label>
      <label>Ara
        <input type="search" placeholder="ad, e-posta, telefon, MYK no" value={f.q} onChange={(e) => set({ q: e.target.value })} />
      </label>
      <button type="button" className="adv-btn" onClick={() => { setPage(1); clear(); }}>Temizle</button>
    </div>
  );

  if (error?.status === 403) {
    return <p role="alert" className="adv-alert">Bu raporu görüntüleme yetkiniz yok.</p>;
  }

  const k = meta?.kpis;
  const kpis: { label: string; value: number | undefined; apply: Record<string, string> }[] = [
    { label: "Toplam kayıt", value: k?.total, apply: {} },
    { label: "Aktif", value: k?.active, apply: { status: "active" } },
    { label: "Askıda", value: k?.suspended, apply: { status: "suspended" } },
    { label: "Ayrılan", value: k?.left, apply: { status: "left" } },
    { label: "Belgesi eksik", value: k?.missing_document, apply: { document_status: "missing" } },
    { label: "Süresi yaklaşan / dolmuş", value: k?.expiring_or_expired, apply: { document_status: "expiring_or_expired", ...(f.status === "left" ? { status: "all" } : {}) } },
  ];

  return (
    <div className="adv-root">
      <style>{ADV_CSS}</style>
      <header className="adv-head">
        <h2>Danışman Listesi</h2>
        <div className="adv-head-actions">
        {canKvkk ? (
          <>
            <button type="button" className="adv-btn" onClick={() => setAudit({ open: true, subject: null })}>Erişim Geçmişi</button>
            <KvkkExportButton filters={f} total={total} officeId={officeId} />
          </>
        ) : null}
        {total > 0 ? (
          <ExportButton report="danisman-listesi" href={"/api/v1/portal/office/reports/advisors/export?" + advisorExportQuery(f)} headers={officeId ? { "X-Portal-Office": String(officeId) } : undefined} />
        ) : (
          <button type="button" className="adv-btn adv-primary" disabled>Excel&apos;e Aktar</button>
        )}
        </div>
      </header>

      <section className="adv-kpis" aria-label="Özet">
        {kpis.map((c) => (
          <button key={c.label} type="button" className="adv-kpi" onClick={() => { if (Object.keys(c.apply).length) set(c.apply); }}>
            <span>{c.label}</span>
            <strong>{loading && !meta ? "…" : (c.value ?? 0)}</strong>
          </button>
        ))}
      </section>

      <div className="adv-status" role="group" aria-label="Durum">
        <span>Durum:</span>
        {["active", "suspended", "left", "all"].map((s) => (
          <button key={s} type="button" aria-pressed={(f.status || "active") === s} className={"adv-chip" + ((f.status || "active") === s ? " adv-chip-on" : "")} onClick={() => set({ status: s })}>{STATUS_LABEL[s]}</button>
        ))}
      </div>

      <div className="adv-desktop-filters">{filtersUi}</div>
      <div className="adv-mobile-bar">
        <select aria-label="Durum" value={f.status || "active"} onChange={(e) => set({ status: e.target.value })}>
          {["active", "suspended", "left", "all"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <button type="button" className="adv-btn" onClick={() => setMobileFilters(true)}>Filtrele ({filterCount})</button>
      </div>
      {mobileFilters && typeof document !== "undefined" ? createPortal(
        <div className="adv-sheet-bg adv-portal" onClick={() => setMobileFilters(false)}>
          <style>{ADV_CSS}</style>
          <div className="adv-sheet" role="dialog" aria-modal="true" aria-label="Filtreler" onClick={(e) => e.stopPropagation()}>
            {filtersUi}
            <button type="button" className="adv-btn adv-primary" onClick={() => setMobileFilters(false)}>Uygula</button>
          </div>
        </div>,
        document.body,
      ) : null}

      {error && error.status !== 403 ? (
        <div role="alert" className="adv-alert">
          <p>Danışman listesi alınamadı. Tekrar deneyin.</p>
          <button type="button" className="adv-btn" onClick={() => setReload((n) => n + 1)}>Tekrar dene</button>
        </div>
      ) : null}

      {!error && loading && rows.length === 0 ? <div className="adv-skeleton" aria-busy="true">Yükleniyor…</div> : null}

      {!error && !loading && rows.length === 0 ? (
        <div className="adv-empty">
          {meta && !meta.has_members ? <p>Kayıtlı danışman yok.</p> : (
            <>
              <p>Bu filtreyle kayıt yok.</p>
              <button type="button" className="adv-btn" onClick={() => { setPage(1); clear(); }}>Filtreleri temizle</button>
            </>
          )}
        </div>
      ) : null}

      {rows.length > 0 ? (
        <>
          <div className="adv-scroll adv-desktop-table">
            <table className="adv-table">
              <thead>
                <tr>
                  <th><button type="button" onClick={() => sortBy("name")}>Danışman{arrow("name")}</button></th>
                  <th><button type="button" onClick={() => sortBy("role")}>Rol{arrow("role")}</button></th>
                  <th><button type="button" onClick={() => sortBy("title")}>Unvan{arrow("title")}</button></th>
                  {hasBranches ? <th><button type="button" onClick={() => sortBy("branch")}>Şube{arrow("branch")}</button></th> : null}
                  <th>İş e-postası</th>
                  <th>Telefon</th>
                  <th>TTBS / MYK No</th>
                  <th><button type="button" onClick={() => sortBy("document_valid_until")}>MYK Belgesi{arrow("document_valid_until")}</button></th>
                  <th><button type="button" onClick={() => sortBy("joined")}>Üyelik başlangıcı{arrow("joined")}</button></th>
                  {showLeft ? <th><button type="button" onClick={() => sortBy("left")}>Ayrılma tarihi{arrow("left")}</button></th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const b = documentBadge(r);
                  return (
                    <tr key={r.user_id} onClick={() => setDrawer(r.user_id)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setDrawer(r.user_id); }}>
                      <td>
                        <span className="adv-name">
                          {r.avatar_url ? <span aria-hidden className="adv-avatar" style={{ backgroundImage: "url(" + JSON.stringify(r.avatar_url) + ")" }} /> : null}
                          <button type="button" className="adv-link" onClick={(e) => { e.stopPropagation(); setDrawer(r.user_id); }}>{r.name}</button>
                          {STATUS_BADGE[r.status] ? <span className={"adv-badge adv-" + r.status}>{STATUS_BADGE[r.status]}</span> : null}
                        </span>
                      </td>
                      <td>{r.role_label ?? "—"}</td>
                      <td>{r.title_name ?? "—"}</td>
                      {hasBranches ? <td>{r.branch_name ?? "—"}</td> : null}
                      <td>{r.email ?? "—"}</td>
                      <td>{r.phone ?? "—"}</td>
                      <td>{r.ttbs_no ?? <span className="adv-badge adv-missing">Eksik</span>}</td>
                      <td><span className={"adv-badge adv-doc-" + b.tone}>{b.text}</span></td>
                      <td>{fmtDate(r.joined_at)}</td>
                      {showLeft ? <td>{r.status === "left" ? fmtDate(r.left_at) : "—"}</td> : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="adv-cards">
            {rows.map((r) => {
              const b = documentBadge(r);
              return (
                <li key={r.user_id}>
                  <button type="button" className="adv-card" onClick={() => setDrawer(r.user_id)}>
                    <span className="adv-card-title">{r.name}{STATUS_BADGE[r.status] ? <span className={"adv-badge adv-" + r.status}>{STATUS_BADGE[r.status]}</span> : null}<span aria-hidden> ›</span></span>
                    <span>{[r.role_label, r.title_name, hasBranches ? r.branch_name : null].filter(Boolean).join(" · ") || "—"}</span>
                    <span><span className={"adv-badge adv-doc-" + b.tone}>{b.text}</span>{r.ttbs_no ? null : <> · <span className="adv-badge adv-missing">MYK no Eksik</span></>} · {fmtDate(r.joined_at)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {meta ? (
            <div className="adv-pager">
              <span>{meta.pagination.from}–{meta.pagination.to} / {meta.pagination.total}</span>
              <span className="adv-desktop-pager">
                <button type="button" className="adv-btn" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Önceki</button>
                <button type="button" className="adv-btn" disabled={page >= meta.pagination.last_page || loading} onClick={() => setPage((p) => p + 1)}>Sonraki</button>
              </span>
              {meta.pagination.page < meta.pagination.last_page ? (
                <button type="button" className="adv-btn adv-more" disabled={loading} onClick={() => setPage(meta.pagination.page + 1)}>Daha fazla göster</button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {drawer !== null ? <AdvisorDrawer userId={drawer} officeId={officeId} onClose={() => setDrawer(null)} canKvkk={canKvkk} onOpenHistory={(id) => setAudit({ open: true, subject: id })} /> : null}
      {canKvkk && audit.open ? <KvkkAuditDrawer subjectId={audit.subject} officeId={officeId} onClose={() => setAudit({ open: false, subject: null })} /> : null}
    </div>
  );
}

function AdvisorDrawer({ userId, officeId, onClose, canKvkk, onOpenHistory }: { userId: number; officeId: number | null; onClose: () => void; canKvkk: boolean; onOpenHistory: (subjectId: number) => void }) {
  const pathname = usePathname();
  const [row, setRow] = useState<AdvisorRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    officeCall("reports/advisors/" + userId, officeId)
      .then((res) => { if (!cancelled) setRow((res as unknown as { data: AdvisorRow }).data); })
      .catch(() => { if (!cancelled) setError("Danışman listesi alınamadı. Tekrar deneyin."); });
    return () => { cancelled = true; };
  }, [userId, officeId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const b = row ? documentBadge(row) : null;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Danışman detayı" onClick={onClose} className="adv-drawer-bg">
      <aside className="adv-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="adv-drawer-head">
          <h3>{row ? row.name + (row.role_label ? " · " + row.role_label : "") : "Danışman"}{row && STATUS_BADGE[row.status] ? <span className={"adv-badge adv-" + row.status}>{STATUS_BADGE[row.status]}</span> : null}</h3>
          <button type="button" className="adv-btn" onClick={onClose} aria-label="Kapat">✕</button>
        </div>
        {error ? <p role="alert">{error}</p> : null}
        {!row && !error ? <p>Yükleniyor…</p> : null}
        {row ? (
          <>
            <section>
              <h4>Kimlik</h4>
              <p className="adv-id">
                {row.avatar_url ? <span aria-hidden className="adv-avatar" style={{ backgroundImage: "url(" + JSON.stringify(row.avatar_url) + ")" }} /> : null}
                {[row.role_label, row.title_name, row.branch_name].filter(Boolean).join(" · ")}
                {STATUS_BADGE[row.status] ? <span className={"adv-badge adv-" + row.status}>{STATUS_BADGE[row.status]}</span> : <span className="adv-badge adv-active">Aktif</span>}
              </p>
            </section>
            <section>
              <h4>İletişim</h4>
              <p>{row.email ? <a href={"mailto:" + row.email}>{row.email}</a> : "—"} · {row.phone ? <a href={"tel:" + row.phone}>{row.phone}</a> : "—"}</p>
            </section>
            <section>
              <h4>Belgeler</h4>
              <p>TTBS / MYK No: {row.ttbs_no ?? <span className="adv-badge adv-missing">Eksik</span>}</p>
              <p>MYK belgesi: {b ? <span className={"adv-badge adv-doc-" + b.tone}>{b.text}</span> : null}{row.myk_document?.uploaded_at ? " · Yüklenme: " + fmtDate(row.myk_document.uploaded_at) : ""}</p>
            </section>
            <section>
              {canKvkk ? <KvkkSection userId={row.user_id} officeId={officeId} onOpenHistory={onOpenHistory} /> : null}
              <h4>Üyelik</h4>
              <p>Üyelik başlangıcı: {fmtDate(row.joined_at)}</p>
              {row.suspended_at ? <p>Askıya alınma: {fmtDate(row.suspended_at)}{row.suspended_reason ? " · " + row.suspended_reason : ""}</p> : null}
              {row.status === "left" ? <p>Ayrılma tarihi: {fmtDate(row.left_at)}</p> : null}
            </section>
            <section>
              <h4>Oranlar</h4>
              <p>Satış {rateText(row.rates.sale)} · Talep {rateText(row.rates.demand)}</p>
            </section>
            <section>
              <h4>İş yükü</h4>
              <p>{row.portfolio_count} portföy · {row.demand_count} talep</p>
            </section>
            <div className="adv-links">
              <a className="adv-btn" href={performanceLink(row.user_id, pathname)}>12 Aylık Gerçekleşen&apos;de göster</a>
              <a className="adv-btn" href={closingsLink(row.user_id, pathname)}>Kapanış ve Hakediş&apos;te göster</a>
            </div>
          </>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

const ADV_CSS = [
  ".adv-root{display:grid;gap:12px}",
  ".adv-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.adv-head h2{margin:0;font-size:18px}",
  ".adv-btn{border:1px solid rgba(0,33,114,.25);background:#fff;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer;text-decoration:none;color:inherit;display:inline-block}",
  ".adv-btn:disabled{opacity:.5;cursor:not-allowed}.adv-primary{background:#002172;color:#fff}",
  ".adv-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}",
  ".adv-kpi{border:1px solid rgba(0,33,114,.12);border-radius:10px;background:#fff;padding:10px;text-align:left;font:inherit;cursor:pointer;display:grid;gap:4px}.adv-kpi span{font-size:12px;color:#555}.adv-kpi strong{font-size:20px}",
  ".adv-status{display:flex;gap:6px;align-items:center;flex-wrap:wrap}",
  ".adv-chip{border:1px solid rgba(0,33,114,.25);background:#fff;border-radius:999px;padding:4px 12px;font:inherit;cursor:pointer;width:auto;flex:0 0 auto}.adv-chip-on{background:#002172;color:#fff}",
  ".adv-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:end}",
  ".adv-filters>label{min-width:0}",
  ".adv-range-field{grid-column:span 2}",
  ".adv-filters label{display:grid;gap:4px;font-size:12px}.adv-filters select,.adv-filters input{font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px;min-width:0;width:100%;box-sizing:border-box}",
  ".adv-filters select[multiple]{min-height:38px;height:38px}",
  ".adv-range{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:4px;align-items:center}.adv-range input{min-width:0}",
  ".adv-scroll{overflow-x:auto}",
  ".adv-table{width:100%;border-collapse:collapse;table-layout:auto;font-size:13px}",
  ".adv-table th,.adv-table td{padding:8px;border-bottom:1px solid #e5e7eb;text-align:left;white-space:nowrap}",
  ".adv-table th button{background:none;border:0;font:inherit;font-weight:700;cursor:pointer;padding:0}",
  ".adv-table tbody tr{cursor:pointer}.adv-table tbody tr:hover{background:#f5f7fb}",
  ".adv-name{display:inline-flex;align-items:center;gap:6px}.adv-avatar{display:inline-block;width:24px;height:24px;border-radius:50%;background-size:cover;background-position:center}",
  ".adv-link{background:none;border:0;padding:0;font:inherit;cursor:pointer;text-decoration:underline}",
  ".adv-badge{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11px;margin-left:4px;background:#eef}",
  ".adv-suspended{background:#fff4d6}.adv-left{background:#eee;color:#555}.adv-active{background:#e3f5e8}.adv-missing{background:#eee;color:#555}",
  ".adv-doc-ok{background:#e3f5e8}.adv-doc-warn{background:#fff4d6}.adv-doc-bad{background:#fde2e2}.adv-doc-muted{background:#eee;color:#555}",
  ".adv-cards{display:none;list-style:none;padding:0;margin:0;gap:8px}",
  ".adv-card{width:100%;text-align:left;border:1px solid #e5e7eb;border-radius:10px;background:#fff;padding:10px;display:grid;gap:4px;font:inherit;cursor:pointer}.adv-card-title{font-weight:700;display:flex;justify-content:space-between}",
  ".adv-mobile-bar{display:none;gap:8px}.adv-more{display:none}",
  ".adv-pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}",
  ".adv-err{color:#b91c1c}.adv-alert{padding:12px;border:1px solid #f3c2c2;border-radius:8px;background:#fff5f5}",
  ".adv-empty,.adv-skeleton{padding:16px;border:1px dashed #ccd;border-radius:8px}",
  ".adv-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1001;display:flex;align-items:flex-end}",
  ".adv-portal{font:inherit;color:inherit;box-sizing:border-box}.adv-portal *,.adv-portal *::before,.adv-portal *::after{box-sizing:border-box}",
  ".adv-sheet{background:#fff;width:100%;max-height:85vh;overflow:auto;padding:16px;border-radius:16px 16px 0 0;display:grid;gap:12px}",
  ".adv-drawer-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1000;display:flex;justify-content:flex-end}",
  ".adv-drawer{width:520px;max-width:100%;height:100%;overflow-y:auto;background:#fff;padding:16px;display:grid;gap:10px;align-content:start}",
  ".adv-drawer h4{margin:0 0 4px;font-size:13px;color:#555}.adv-drawer p{margin:2px 0}.adv-drawer-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.adv-drawer-head h3{margin:0}",
  ".adv-id{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.adv-links{display:flex;gap:8px;flex-wrap:wrap}",
  "@media (max-width: 1023px){.adv-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}",
  "@media (max-width: 420px){.adv-range-field{grid-column:span 1}}",
  "@media (max-width: 767px){.adv-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.adv-desktop-table,.adv-desktop-filters,.adv-status,.adv-desktop-pager{display:none}.adv-cards{display:grid}.adv-mobile-bar{display:flex}.adv-more{display:inline-block}.adv-drawer{width:100%}}",
].join("\n");

export const ADVISOR_LIST_CSS = ADV_CSS;
