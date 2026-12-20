"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { EmptyState, Skeleton, useOffice } from "@/components/portal/office/ui";
import { COOP, INVOICE, STATUS, dateTr, settlementMoney, settlementQuery, signed } from "@/lib/closing-settlement";

type Person = { id: number | null; name: string } | null;
type Agent = {
  earning_transaction_id: number;
  name: string | null;
  role: string;
  rate: number | null;
  auto_amount: number;
  current_amount: number;
  adjusted: boolean;
  editable: boolean;
};
type HistoryItem = {
  id: number;
  at: string;
  by: string | null;
  field_label: string;
  action_label: string;
  old_value: number | null;
  new_value: number | null;
  reason: string | null;
};
type Row = {
  source: string;
  id: number;
  deal_no: string;
  closed_at: string | null;
  title: string | null;
  district_name: string | null;
  deal_type: string | null;
  closer: Person;
  listing_agent: Person;
  demand_agent: Person;
  coop_mode: string | null;
  external_agency_broker: string | null;
  external_coop_split_percent: number | null;
  closing_price: number;
  currency: string;
  service_fee: number;
  service_fee_try: number | null;
  invoiced_fee: number;
  non_invoiced_fee?: number;
  vat_amount: number;
  invoice_status: string;
  has_earning: boolean;
  agents: Agent[];
  agent_earning: { auto: number; current: number; adjusted: boolean };
  office_share: { auto: number; current: number; adjusted: boolean };
  earning_status: string;
  adjusted: boolean;
  locked: boolean;
  version: string;
  history?: HistoryItem[];
  unallocated_difference?: number | null;
};
type Summary = {
  deal_count: number;
  failure_count: number;
  service_fee_try: number;
  agent_earning: { auto: number; current: number; adjustment_delta: number };
  office_share: { auto: number; current: number; adjustment_delta: number };
  invoiced_fee_try: number;
  vat_amount: number;
  non_invoiced_fee_try?: number;
  buyer_non_invoiced_fee_try?: number;
  seller_non_invoiced_fee_try?: number;
  rows_without_earning: number;
  rows_without_try_equivalent: number;
};

const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (d: Date) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
function monthBounds() {
  const now = new Date();
  return { from: fmt(new Date(now.getFullYear(), now.getMonth(), 1)), to: fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
}
function periodRange(period: string): { from: string; to: string } | null {
  const now = new Date();
  if (period === "month") return monthBounds();
  if (period === "last_month") return { from: fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: fmt(new Date(now.getFullYear(), now.getMonth(), 0)) };
  if (period === "year") return { from: now.getFullYear() + "-01-01", to: now.getFullYear() + "-12-31" };
  if (period === "all") return { from: "", to: "" };
  return null;
}
const m0 = monthBounds();
const DEFAULTS = {
  period: "month", from: m0.from, to: m0.to, agent_id: "", deal_type: "", coop_mode: "", invoice: "",
  adjustment: "", result: "success", source: "", sort: "date", dir: "desc", page: "1",
};
type Filters = typeof DEFAULTS;

function parseAmount(v: string): number | null {
  const t = v.replace(/\s|₺/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : null;
}

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

export function ClosingSettlementReport({ onForbidden }: { onForbidden?: () => void }) {
  const { officeId } = useOffice();
  const filters = usePersistentFilters("office-closings-settlement", DEFAULTS);
  const f = filters.values as Filters;
  const set = (patch: Partial<Filters>, keepPage = false) => filters.setValues({ ...f, ...patch, ...(keepPage ? {} : { page: "1" }) });
  const query = settlementQuery(f, true);
  const [rows, setRows] = useState<Row[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [perms, setPerms] = useState({ can_view_non_invoiced: false, can_adjust: false });
  const [pagination, setPagination] = useState({ page: 1, per_page: 50, total: 0, last_page: 1 });
  const [vatRate, setVatRate] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [team, setTeam] = useState<Array<{ id: number; name: string }>>([]);
  const [more, setMore] = useState(false);
  const [moreCols, setMoreCols] = useState(false);
  const [drawer, setDrawer] = useState<{ source: string; id: number } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    officeCall("reports/closings-settlements?" + query, officeId)
      .then((payload) => {
        if (cancelled) return;
        const meta = record(payload.meta);
        setRows(Array.isArray(payload.data) ? (payload.data as Row[]) : []);
        setSummary((meta.summary as Summary) ?? null);
        setPerms((meta.permissions as typeof perms) ?? { can_view_non_invoiced: false, can_adjust: false });
        setPagination((meta.pagination as typeof pagination) ?? { page: 1, per_page: 50, total: 0, last_page: 1 });
        setVatRate(typeof meta.vat_rate === "number" ? meta.vat_rate : 20);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        if (e instanceof OfficeError && e.status === 403) {
          setForbidden(true);
          onForbidden?.();
        } else if (e instanceof OfficeError && e.status === 422) setError(e.message);
        else setError("Rapor yüklenemedi. Tekrar deneyin.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query, officeId, version]);

  useEffect(() => {
    officeCall("team", officeId).then((payload) => {
      const list = Array.isArray(payload.data) ? (payload.data as Record<string, unknown>[]) : [];
      setTeam(list.map((m) => {
        const u = record(m.user);
        const id = Number(m.user_id ?? u.id ?? m.id);
        const name = [m.first_name ?? u.first_name ?? m.name, m.last_name ?? u.last_name].filter(Boolean).join(" ");
        return { id, name: name || "#" + id };
      }).filter((m) => m.id > 0));
    }).catch(() => setTeam([]));
  }, [officeId]);

  const seeNon = perms.can_view_non_invoiced;
  const dateInvalid = Boolean(f.from && f.to && f.to < f.from);
  const isDefault = (Object.keys(DEFAULTS) as Array<keyof Filters>).every((k) => k === "page" || k === "sort" || k === "dir" || f[k] === DEFAULTS[k]);

  if (forbidden) return <p className="glass-muted">Bu raporu görüntüleme yetkiniz yok.</p>;

  return (
    <div className="sk-settlement" style={{ display: "grid", gap: 16 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <h2 style={{ margin: 0 }}>Kapanış ve Hakediş</h2>
          <p className="glass-muted" style={{ margin: 0 }}>
            Ofis geneli{f.from || f.to ? " · " + (f.from ? dateTr(f.from) : "…") + " – " + (f.to ? dateTr(f.to) : "…") : " · Tümü"}
          </p>
        </div>
        {pagination.total > 0 ? (
          <ExportButton
            report="kapanis-hakedis"
            href={"/api/v1/portal/office/reports/closings-settlements/export?" + settlementQuery(f, false)}
            headers={officeId ? { "X-Portal-Office": String(officeId) } : undefined}
          />
        ) : (
          <button className="glass-btn" type="button" disabled>Excel&apos;e Aktar</button>
        )}
      </header>

      <section aria-label="Özet" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {loading || !summary ? (
          <Skeleton />
        ) : (
          <>
            <Kpi title="İşlem adedi" value={String(summary.deal_count)} sub={summary.failure_count + " başarısız"} />
            <Kpi title={seeNon ? "Hizmet bedeli" : "Hizmet bedeli (faturalı)"} value={settlementMoney(summary.service_fee_try)} />
            <Kpi title="Danışman hakedişi" value={settlementMoney(summary.agent_earning.current)}
              sub={summary.agent_earning.adjustment_delta !== 0 ? "Otomatik: " + settlementMoney(summary.agent_earning.auto) + " · Düzeltme: " + signed(summary.agent_earning.adjustment_delta) : undefined}
              onSub={() => set({ adjustment: "adjusted" })} />
            <Kpi title="Ofis payı" value={settlementMoney(summary.office_share.current)}
              sub={summary.office_share.adjustment_delta !== 0 ? "Otomatik: " + settlementMoney(summary.office_share.auto) + " · Düzeltme: " + signed(summary.office_share.adjustment_delta) : undefined}
              onSub={() => set({ adjustment: "adjusted" })} />
            <Kpi title="Faturalı hizmet bedeli" value={settlementMoney(summary.invoiced_fee_try)} sub={"KDV: " + settlementMoney(summary.vat_amount) + " (%" + vatRate + ")"} />
            {seeNon ? (
              <Kpi title="Faturasız hizmet bedeli" value={settlementMoney(summary.non_invoiced_fee_try ?? 0)}
                sub={"Alıcı/Kiracı " + settlementMoney(summary.buyer_non_invoiced_fee_try ?? 0) + " · Satıcı/Kiraya veren " + settlementMoney(summary.seller_non_invoiced_fee_try ?? 0)} />
            ) : null}
          </>
        )}
      </section>

      <section className="sk-filter" aria-label="Filtrele">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[["month", "Bu ay"], ["last_month", "Geçen ay"], ["year", "Bu yıl"], ["all", "Tümü"]].map(([k, label]) => (
            <button key={k} type="button" className={f.period === k ? "glass-btn" : "glass-btn-lite"} onClick={() => {
              const r = periodRange(k)!;
              set({ period: k, from: r.from, to: r.to });
            }}>{label}</button>
          ))}
        </div>
        <div className="sk-filter-fields">
          <label className="ux-field"><span>Başlangıç</span>
            <input type="date" value={f.from} onChange={(e) => set({ from: e.target.value, period: "custom" })} /></label>
          <label className="ux-field"><span>Bitiş</span>
            <input type="date" value={f.to} onChange={(e) => set({ to: e.target.value, period: "custom" })} />
            {dateInvalid ? <small className="ux-field-error">Bitiş tarihi başlangıçtan önce olamaz.</small> : null}</label>
          <label className="ux-field"><span>Danışman</span>
            <select value={f.agent_id} onChange={(e) => set({ agent_id: e.target.value })}>
              <option value="">Tümü</option>
              {team.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
            </select></label>
          <label className="ux-field"><span>İşlem türü</span>
            <select value={f.deal_type} onChange={(e) => set({ deal_type: e.target.value })}>
              <option value="">Tümü</option><option value="sale">Satılık (S)</option><option value="rent">Kiralık (K)</option>
            </select></label>
          <label className="ux-field"><span>Fatura durumu</span>
            <select value={f.invoice} onChange={(e) => set({ invoice: e.target.value })}>
              <option value="">Tümü</option><option value="issued">Fatura kesildi</option><option value="not_issued">Kesilmedi</option>{seeNon ? <option value="partial">Kısmi faturalı</option> : null}
            </select></label>
          <label className="ux-field"><span>Sonuç</span>
            <select value={f.result} onChange={(e) => set({ result: e.target.value })}>
              <option value="all">Tümü</option><option value="success">Başarılı</option><option value="failure">Başarısız</option>
            </select></label>
          {more ? (
            <>
              <label className="ux-field"><span>İşbirliği</span>
                <select value={f.coop_mode} onChange={(e) => set({ coop_mode: e.target.value })}>
                  <option value="">Tümü</option><option value="none">Yok</option><option value="internal">İç</option><option value="external">Harici</option>
                </select></label>
              <label className="ux-field"><span>Düzeltme durumu</span>
                <select value={f.adjustment} onChange={(e) => set({ adjustment: e.target.value })}>
                  <option value="">Tümü</option><option value="auto">Otomatik</option><option value="adjusted">Düzeltilmiş</option>
                </select></label>
              <label className="ux-field"><span>Kaynak</span>
                <select value={f.source} onChange={(e) => set({ source: e.target.value })}>
                  <option value="">Tümü</option><option value="portfolio">Portföy</option><option value="demand">Talep</option><option value="legacy">Geçmiş aktarım</option>
                </select></label>
            </>
          ) : null}
          <label className="ux-field"><span>Sıralama</span>
            <select value={f.sort + ":" + f.dir} onChange={(e) => { const [sort, dir] = e.target.value.split(":"); set({ sort, dir }); }}>
              <option value="date:desc">Tarih (yeniden eskiye)</option>
              <option value="date:asc">Tarih (eskiden yeniye)</option>
              <option value="service_fee_try:desc">Hizmet Bedeli TL (azalan)</option>
              <option value="service_fee_try:asc">Hizmet Bedeli TL (artan)</option>
              <option value="agent_earning:desc">Danışman Hakedişi (azalan)</option>
              <option value="agent_earning:asc">Danışman Hakedişi (artan)</option>
              <option value="office_share:desc">Ofis Payı (azalan)</option>
              <option value="office_share:asc">Ofis Payı (artan)</option>
            </select></label>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button type="button" className="glass-btn-lite" onClick={() => setMore((v) => !v)}>{more ? "Daha az filtre" : "Daha fazla filtre"}</button>
          <button type="button" className="glass-btn-lite sk-settlement-desktop" onClick={() => setMoreCols((v) => !v)}>{moreCols ? "Daha az sütun" : "Daha fazla sütun"}</button>
          <button type="button" className="glass-btn-lite" onClick={() => filters.clear()}>Temizle</button>
        </div>
      </section>

      {summary && summary.rows_without_earning > 0 ? <p className="glass-muted">{summary.rows_without_earning} işlemde hakediş kaydı yok</p> : null}
      {summary && summary.rows_without_try_equivalent > 0 ? <p className="glass-muted">{summary.rows_without_try_equivalent} dövizli işlem TL karşılığı olmadığı için toplama katılmadı</p> : null}
      {error ? <ErrorNote message={error} onRetry={() => setVersion((v) => v + 1)} /> : null}
      {!loading && !error && rows.length === 0 ? (
        isDefault ? (
          <div><EmptyState message="Bu dönemde kapanış yok." /><button type="button" className="glass-btn-lite" onClick={() => { const r = periodRange("year")!; set({ period: "year", ...r }); }}>Bu yıl</button></div>
        ) : (
          <div><EmptyState message="Bu filtreyle kayıt yok." /><button type="button" className="glass-btn-lite" onClick={() => filters.clear()}>Filtreleri temizle</button></div>
        )
      ) : null}

      {rows.length > 0 ? (
        <div className="sk-settlement-desktop" style={{ overflowX: "auto" }}>
          <table className="ux-table sk-settlement-table" style={{ fontSize: 12 }}>
            <thead>
              <tr>
                {["İşlem No", "Tarih", "Portföy / İşlem", "İlçe", "Tür", "Kapatan Danışman"].map((h) => <th key={h}>{h}</th>)}
                {moreCols ? <><th>Portföy Danışmanı</th><th>Talep Danışmanı</th></> : null}
                <th>İşbirliği</th><th>Harici Paylaşım Oranı</th><th>İşlem Bedeli</th>
                <th>Hizmet Bedeli (KDV dahil)</th><th>Hizmet Bedeli TL</th><th>Faturalı Hizmet Bedeli</th>
                {seeNon ? <th>Faturasız Hizmet Bedeli</th> : null}
                <th>KDV</th><th>Fatura Durumu</th><th>Danışman Hakedişi</th><th>Ofis Payı</th><th>Hakediş Durumu</th><th>Düzeltme</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.source + "-" + r.id} onClick={() => setDrawer({ source: r.source, id: r.id })} style={{ cursor: "pointer" }}>
                  <td>{r.adjusted ? "✎ " : ""}{r.deal_no}</td>
                  <td>{dateTr(r.closed_at)}</td>
                  <td>{r.title ?? "—"}</td>
                  <td>{r.district_name ?? "—"}</td>
                  <td>{r.deal_type === "rent" ? "K" : r.deal_type === "sale" ? "S" : "—"}</td>
                  <td>{r.closer?.name ?? "—"}</td>
                  {moreCols ? <><td>{r.listing_agent?.name ?? "—"}</td><td>{r.demand_agent?.name ?? "—"}</td></> : null}
                  <td>{r.coop_mode ? COOP[r.coop_mode] ?? r.coop_mode : "—"}{r.coop_mode === "external" && r.external_agency_broker ? " · " + r.external_agency_broker : ""}</td>
                  <td>{r.external_coop_split_percent !== null ? "%" + r.external_coop_split_percent : "—"}</td>
                  <td>{Number(r.closing_price).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} {r.currency}</td>
                  <td>{settlementMoney(r.service_fee)}</td>
                  <td>{r.service_fee_try === null ? "TL karşılığı alınamadı" : settlementMoney(r.service_fee_try)}</td>
                  <td>{settlementMoney(r.invoiced_fee)}</td>
                  {seeNon ? <td>{settlementMoney(r.non_invoiced_fee ?? 0)}</td> : null}
                  <td>{settlementMoney(r.vat_amount)}</td>
                  <td>{INVOICE[r.invoice_status] ?? r.invoice_status}</td>
                  <td style={{ fontWeight: r.agent_earning.adjusted ? 800 : 400 }} title={r.agent_earning.adjusted ? "Otomatik: " + settlementMoney(r.agent_earning.auto) + " → Düzeltilmiş: " + settlementMoney(r.agent_earning.current) : undefined}>
                    {r.has_earning ? settlementMoney(r.agent_earning.current) : "—"}{r.agent_earning.adjusted ? " ✎" : ""}
                  </td>
                  <td style={{ fontWeight: r.office_share.adjusted ? 800 : 400 }} title={r.office_share.adjusted ? "Otomatik: " + settlementMoney(r.office_share.auto) + " → Düzeltilmiş: " + settlementMoney(r.office_share.current) : undefined}>
                    {r.has_earning || r.office_share.adjusted ? settlementMoney(r.office_share.current) : "—"}{r.office_share.adjusted ? " ✎" : ""}
                  </td>
                  <td>{STATUS[r.earning_status] ?? r.earning_status}</td>
                  <td>{r.adjusted ? "✎ Düzeltildi" : ""}</td>
                  <td><button type="button" className="glass-btn-lite" onClick={(e) => { e.stopPropagation(); setDrawer({ source: r.source, id: r.id }); }}>{perms.can_adjust ? "Düzelt" : "Ayrıntı"}</button></td>
                </tr>
              ))}
            </tbody>
            {summary ? (
              <tfoot>
                <tr style={{ fontWeight: 800 }}>
                  <td colSpan={moreCols ? 10 : 8}>Dönem toplamı</td>
                  <td>{settlementMoney(summary.service_fee_try)}</td>
                  <td>{settlementMoney(summary.invoiced_fee_try)}</td>
                  {seeNon ? <td>{settlementMoney(summary.non_invoiced_fee_try ?? 0)}</td> : null}
                  <td>{settlementMoney(summary.vat_amount)}</td>
                  <td></td>
                  <td>{settlementMoney(summary.agent_earning.current)}</td>
                  <td>{settlementMoney(summary.office_share.current)}</td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <div className="sk-settlement-mobile">
          {rows.map((r) => (
            <button type="button" key={"m-" + r.source + "-" + r.id} className="ux-card" onClick={() => setDrawer({ source: r.source, id: r.id })} style={{ textAlign: "left", padding: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>{dateTr(r.closed_at)} · {r.title ?? r.deal_no} · {r.deal_type === "rent" ? "K" : r.deal_type === "sale" ? "S" : ""}</span>{r.adjusted ? <span>✎</span> : null}</div>
              <div className="glass-muted">{r.closer?.name ?? "—"} · {r.district_name ?? "—"}</div>
              <div>Hizmet {r.service_fee_try === null ? "TL karşılığı alınamadı" : settlementMoney(r.service_fee_try)}</div>
              <div>Hakediş {r.has_earning ? settlementMoney(r.agent_earning.current) : "—"} · Ofis {r.has_earning || r.office_share.adjusted ? settlementMoney(r.office_share.current) : "—"}</div>
              <div className="glass-muted">Fatura: {INVOICE[r.invoice_status] ?? r.invoice_status}</div>
            </button>
          ))}
          {summary ? <p style={{ fontWeight: 700 }}>Dönem toplamı: Hakediş {settlementMoney(summary.agent_earning.current)} · Ofis {settlementMoney(summary.office_share.current)}</p> : null}
        </div>
      ) : null}

      {pagination.total > 0 ? (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button type="button" disabled={pagination.page <= 1} onClick={() => set({ page: String(pagination.page - 1) }, true)}>‹</button>
          <span>{(pagination.page - 1) * pagination.per_page + 1}–{Math.min(pagination.page * pagination.per_page, pagination.total)} / {pagination.total}</span>
          <button type="button" disabled={pagination.page >= pagination.last_page} onClick={() => set({ page: String(pagination.page + 1) }, true)}>›</button>
        </div>
      ) : null}

      <style>{`
.sk-settlement-mobile{display:none;gap:8px}
@media (max-width:767px){.sk-settlement-desktop{display:none!important}.sk-settlement-mobile{display:grid!important}}
.sk-settlement .sk-filter-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px 12px;align-items:end;width:100%}
.sk-settlement .sk-filter-fields .ux-field{min-width:0;max-width:none}
.sk-settlement .sk-filter-fields input,.sk-settlement .sk-filter-fields select{width:100%;min-width:0}
@media (max-width:767px){.sk-settlement .sk-filter-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
.sk-settlement-desktop{overflow-x:auto;max-width:100%}
.sk-settlement-table{table-layout:auto;width:max-content;min-width:100%}
.sk-settlement-table th,.sk-settlement-table td{white-space:nowrap;overflow-wrap:normal;word-break:normal}
.sk-settlement-table th:last-child,.sk-settlement-table td:last-child{position:sticky;right:0;background:var(--ux-card,#fff);z-index:1}
`}</style>

      {drawer ? <Drawer target={drawer} officeId={officeId} canAdjust={perms.can_adjust} seeNon={seeNon} onClose={() => setDrawer(null)} onSaved={() => setVersion((v) => v + 1)} /> : null}
    </div>
  );
}

function Kpi({ title, value, sub, onSub }: { title: string; value: string; sub?: string; onSub?: () => void }) {
  return (
    <div className="ux-card" style={{ padding: 14 }}>
      <p className="glass-muted" style={{ margin: 0, fontSize: 12 }}>{title}</p>
      <p style={{ margin: "4px 0", fontWeight: 800, fontSize: 18 }}>{value}</p>
      {sub ? (onSub ? <button type="button" onClick={onSub} style={{ fontSize: 11, background: "none", border: 0, padding: 0, textAlign: "left" }}>{sub}</button> : <p className="glass-muted" style={{ margin: 0, fontSize: 11 }}>{sub}</p>) : null}
    </div>
  );
}

function Drawer({ target, officeId, canAdjust, seeNon, onClose, onSaved }: {
  target: { source: string; id: number };
  officeId: number | null;
  canAdjust: boolean;
  seeNon: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [row, setRow] = useState<Row | null>(null);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [officeManual, setOfficeManual] = useState(false);
  const [officeValue, setOfficeValue] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [revertTarget, setRevertTarget] = useState<{ field: string; tx?: number; label: string; auto: number } | null>(null);
  const base = "reports/closings-settlements/" + target.source + "/" + target.id;

  const load = useCallback(() => {
    officeCall(base, officeId).then((payload) => {
      const d = payload.data as Row;
      setRow(d);
      const a: Record<number, string> = {};
      (d.agents ?? []).forEach((ag) => { a[ag.earning_transaction_id] = String(ag.current_amount).replace(".", ","); });
      setAmounts(a);
      setOfficeManual(d.office_share.adjusted);
      setOfficeValue(String(d.office_share.current).replace(".", ","));
    }).catch(() => setMessage("Rapor yüklenemedi. Tekrar deneyin."));
  }, [base, officeId]);
  useEffect(() => { load(); }, [load]);

  const dirty = useMemo(() => {
    if (!row) return false;
    if (reason) return true;
    if (row.agents.some((ag) => parseAmount(amounts[ag.earning_transaction_id] ?? "") !== ag.current_amount)) return true;
    return officeManual && parseAmount(officeValue) !== row.office_share.current;
  }, [row, amounts, officeManual, officeValue, reason]);

  function close() {
    if (dirty && !window.confirm("Değişiklikler kaydedilmedi. Çıkılsın mı?")) return;
    onClose();
  }

  function fail(e: unknown) {
    if (e instanceof OfficeError && e.status === 409) return "Bu kayıt siz açtıktan sonra değişti. Yenileyip tekrar deneyin.";
    return e instanceof Error && e.message ? e.message : "İşlem yapılamadı.";
  }

  async function save() {
    if (!row) return;
    if (reason.trim().length < 10) { setMessage("Gerekçe en az 10 karakter olmalı."); return; }
    const agents = row.agents
      .filter((ag) => parseAmount(amounts[ag.earning_transaction_id] ?? "") !== null && parseAmount(amounts[ag.earning_transaction_id]) !== ag.current_amount)
      .map((ag) => ({ earning_transaction_id: ag.earning_transaction_id, amount: parseAmount(amounts[ag.earning_transaction_id]) }));
    const body: Record<string, unknown> = { reason: reason.trim(), expected_version: row.version, agents };
    if (officeManual) body.office_share = parseAmount(officeValue);
    setSaving(true);
    setMessage(null);
    try {
      await officeCall(base + "/adjustments", officeId, { method: "POST", body });
      setSaved("Düzeltme kaydedildi.");
      setReason("");
      onSaved();
      load();
    } catch (e) {
      setMessage(fail(e));
    } finally {
      setSaving(false);
    }
  }

  async function revert() {
    if (!row || !revertTarget) return;
    try {
      await officeCall(base + "/adjustments/revert", officeId, { method: "POST", body: { field: revertTarget.field, earning_transaction_id: revertTarget.tx, expected_version: row.version } });
      setRevertTarget(null);
      onSaved();
      load();
    } catch (e) {
      setMessage(fail(e));
      setRevertTarget(null);
    }
  }

  const editable = canAdjust && row !== null && !row.locked;

  return (
    <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", zIndex: 60, display: "flex", justifyContent: "flex-end" }}>
      <aside role="dialog" aria-label="Hakediş düzeltme" onClick={(e) => e.stopPropagation()}
        style={{ width: "min(100%, 460px)", height: "100%", overflowY: "auto", background: "var(--surface, #fff)", padding: 20, display: "grid", gap: 14, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>{row ? "İşlem " + row.deal_no + " · " + (row.title ?? "") + " · " + dateTr(row.closed_at) : "Yükleniyor…"}</h3>
          <button type="button" onClick={close} aria-label="Kapat">✕</button>
        </div>
        {row ? (
          <>
            <div className="ux-card" style={{ padding: 12, fontSize: 13 }}>
              <p>Hizmet bedeli {settlementMoney(row.service_fee)} (KDV dahil)</p>
              <p>Faturalı {settlementMoney(row.invoiced_fee)}{seeNon && row.non_invoiced_fee !== undefined ? " · Faturasız " + settlementMoney(row.non_invoiced_fee) : ""} · KDV {settlementMoney(row.vat_amount)}</p>
              <p>İşbirliği: {row.coop_mode ? COOP[row.coop_mode] ?? row.coop_mode : "—"}{row.external_agency_broker ? " · " + row.external_agency_broker : ""}{row.external_coop_split_percent !== null ? " · %" + row.external_coop_split_percent : ""}</p>
              <p className="glass-muted">İlçe: {row.district_name ?? "—"} · Kapatan: {row.closer?.name ?? "—"} · Portföy danışmanı: {row.listing_agent?.name ?? "—"} · Talep danışmanı: {row.demand_agent?.name ?? "—"} · Tür: {row.deal_type === "rent" ? "K" : row.deal_type === "sale" ? "S" : "—"}</p>
            </div>
            <section>
              <h4>Danışman hakedişleri</h4>
              {row.agents.length === 0 ? <p className="glass-muted">Bu işlem için hakediş kaydı yok.</p> : null}
              {row.agents.map((ag) => (
                <div key={ag.earning_transaction_id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0 }}>{ag.name ?? "—"} <span className="glass-muted">({ag.role}) {ag.rate !== null ? "%" + ag.rate : ""}</span></p>
                    <p className="glass-muted" style={{ margin: 0, fontSize: 12 }}>Oto {settlementMoney(ag.auto_amount)}</p>
                    {editable && ag.adjusted ? <button type="button" className="glass-btn-lite" onClick={() => setRevertTarget({ field: "agent_earning", tx: ag.earning_transaction_id, label: ag.name ?? "Hakediş", auto: ag.auto_amount })}>Otomatiğe dön</button> : null}
                  </div>
                  {editable && ag.editable ? (
                    <input inputMode="decimal" aria-label={(ag.name ?? "Danışman") + " hakediş tutarı"} style={{ width: 120 }} value={amounts[ag.earning_transaction_id] ?? ""} onChange={(e) => setAmounts({ ...amounts, [ag.earning_transaction_id]: e.target.value })} />
                  ) : <strong>{settlementMoney(ag.current_amount)}</strong>}
                </div>
              ))}
            </section>
            <section>
              <h4>Ofis payı <span className="glass-muted" style={{ fontWeight: 400, fontSize: 12 }}>Oto {settlementMoney(row.office_share.auto)}</span></h4>
              {editable ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <label><input type="checkbox" checked={officeManual} onChange={(e) => setOfficeManual(e.target.checked)} /> Elle belirle</label>
                  {officeManual ? <input inputMode="decimal" aria-label="Ofis payı" style={{ width: 120 }} value={officeValue} onChange={(e) => setOfficeValue(e.target.value)} /> : <strong>{settlementMoney(row.office_share.current)}</strong>}
                </div>
              ) : <strong>{settlementMoney(row.office_share.current)}</strong>}
              {editable && row.office_share.adjusted ? <button type="button" className="glass-btn-lite" onClick={() => setRevertTarget({ field: "office_share", label: "Ofis payı", auto: row.office_share.auto })}>Otomatiğe dön</button> : null}
              {row.unallocated_difference !== undefined && row.unallocated_difference !== null ? <p className="glass-muted" style={{ fontSize: 12 }}>Dağıtılmayan fark: {settlementMoney(row.unallocated_difference)}</p> : null}
              {row.locked ? <p style={{ fontSize: 12 }}>Ödenmiş hakediş bu ekrandan düzeltilemez.</p> : null}
            </section>
            {editable ? (
              <label className="ux-field"><span>Gerekçe (zorunlu)</span>
                <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            ) : null}
            {message ? <p role="alert">{message}</p> : null}
            {saved ? <p role="status">{saved}</p> : null}
            <section>
              <h4>Düzeltme geçmişi</h4>
              {(row.history ?? []).length === 0 ? <p className="glass-muted">Düzeltme yok.</p> : null}
              <ul className="ux-plain">
                {(row.history ?? []).map((h) => (
                  <li key={h.id} style={{ fontSize: 12 }}>
                    {h.at} · {h.by ?? "—"} · {h.action_label}<br />
                    {h.field_label}: {settlementMoney(h.old_value)} → {settlementMoney(h.new_value)}{h.reason ? " · «" + h.reason + "»" : ""}
                  </li>
                ))}
              </ul>
            </section>
            {editable ? (
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="glass-btn-lite" onClick={close}>Vazgeç</button>
                <button type="button" className="glass-btn" disabled={saving} onClick={() => void save()}>Kaydet</button>
              </div>
            ) : null}
          </>
        ) : null}
        {revertTarget ? (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 70 }}>
            <div className="ux-card" style={{ padding: 20 }}>
              <p>{revertTarget.label} otomatik hesaba ({settlementMoney(revertTarget.auto)}) dönecek.</p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="glass-btn-lite" onClick={() => setRevertTarget(null)}>Vazgeç</button>
                <button type="button" className="glass-btn" onClick={() => void revert()}>Dön</button>
              </div>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
