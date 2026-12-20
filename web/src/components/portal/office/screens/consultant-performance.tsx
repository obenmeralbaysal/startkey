"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { EmptyState, Skeleton, useOffice } from "@/components/portal/office/ui";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { PERFORMANCE_DEFAULTS as DEFAULTS, performanceQuery, money, pct, num } from "@/lib/consultant-performance";

type Num = number | null;
type Portfolio = { active_end: number; added: number; closed_success: number; closed_failure: number; prospect_end: number; closing_conversion: Num; intake_conversion: Num; active_avg?: number; active_last?: number };
type Deals = { count: number; revenue_try: number; agent_earning: number; non_invoiced_revenue_try?: number };
type Owner = { owners_met: number; meetings: number; portfolios_won: number; rate: Num; maturing: boolean };
type Buyer = { buyers_met: number; successful_closings: number; rate: Num; revenue_try: number; maturing: boolean };
type Cell = { key: string; portfolio: Portfolio | null; deals: Deals | null; owner_conversion: Owner | null; buyer_conversion: Buyer | null };
type Totals = { portfolio: Portfolio; deals: Deals; owner_conversion: Owner; buyer_conversion: Buyer; months?: Cell[] };
type Row = { user_id: number; name: string; membership: "active" | "suspended" | "left"; months: Cell[]; totals: Totals; shares: { deals_pct: Num; revenue_pct: Num } };
type MonthInfo = { key: string; label: string; state: "closed" | "current" | "future" };
type Meta = {
  period: { mode: string; year: number; from: string; to: string; months: MonthInfo[] };
  summary: { active_portfolios_last_month: number; added_in_period: number; deal_count: number; failure_count: number; revenue_try: number; non_invoiced_revenue_try?: number; owner_conversion: { portfolios_won: number; owners_met: number; rate: Num }; buyer_conversion: { successful_closings: number; buyers_met: number; rate: Num; revenue_try: number } };
  office_total: Totals;
  office_average: Totals;
  permissions: { can_view_non_invoiced: boolean };
  rows_without_try_equivalent: number;
  has_data: boolean;
  consultants: { id: number; name: string; membership: string }[];
};

const MEMBERSHIP: Record<string, string> = { suspended: "askıda", left: "ayrıldı" };

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

export function ConsultantPerformanceReport({ onForbidden, closingsHref }: { onForbidden?: () => void; closingsHref: (agentId: number, from: string, to: string) => string }) {
  const { officeId } = useOffice();
  const filters = usePersistentFilters("office-consultant-performance", DEFAULTS);
  const f = filters.values;
  const query = useMemo(() => performanceQuery(f), [f]);
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFieldErrors(null);
    officeCall("reports/consultant-performance?" + query, officeId)
      .then((payload) => {
        if (cancelled) return;
        setRows(Array.isArray(payload.data) ? (payload.data as unknown as Row[]) : []);
        setMeta(record(payload.meta) as unknown as Meta);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        if (e instanceof OfficeError && e.status === 403) onForbidden?.();
        else if (e instanceof OfficeError && e.status === 422) setFieldErrors(e.message);
        else setError("Rapor yüklenemedi. Tekrar deneyin.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [query, officeId, reload, onForbidden]);

  const set = (patch: Record<string, string>) => filters.setValues({ ...f, ...patch });
  const seeNon = meta?.permissions.can_view_non_invoiced === true;
  const months = meta?.period.months ?? [];
  const block = f.block || "portfolio";
  const allStates = f.all_states === "1";
  const blocks = block === "all" ? ["portfolio", "deals", "owner", "buyer"] : [block];
  const isDefault = !f.agent_ids && (!f.consultant_status || f.consultant_status === "all") && !f.deal_type;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => thisYear - i);
  const s = meta?.summary;

  return (
    <div className="sk-perf" style={{ display: "grid", gap: 16 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <p className="glass-muted" style={{ margin: 0 }}>Ofis geneli{meta ? " · " + meta.period.from + " – " + meta.period.to : ""}</p>
        {meta?.has_data ? (
          <ExportButton report="danisman-gerceklesen" href={"/api/v1/portal/office/reports/consultant-performance/export?" + query} headers={officeId ? { "X-Portal-Office": String(officeId) } : undefined} />
        ) : (
          <button className="glass-btn" type="button" disabled>Excel&apos;e Aktar</button>
        )}
      </header>

      <section aria-label="Özet" className="sk-perf-kpis">
        {loading || !s ? [0, 1, 2, 3].map((i) => <Skeleton key={i} />) : (
          <>
            <Kpi title="Aktif portföy" value={num(s.active_portfolios_last_month)} sub={"Bu dönem eklenen: " + s.added_in_period} />
            <Kpi title="İşlem adedi" value={num(s.deal_count)} sub={s.failure_count + " başarısız"} />
            <Kpi title={seeNon ? "Ciro (hizmet bedeli, TL)" : "Ciro (faturalı)"} value={money(s.revenue_try)} />
            <Kpi title="Mülk sahibi dönüşümü" value={s.owner_conversion.portfolios_won + " portföy / " + s.owner_conversion.owners_met + " görüşülen sahip · " + pct(s.owner_conversion.rate)} />
            <Kpi title="Alıcı/kiracı dönüşümü" value={s.buyer_conversion.successful_closings + " başarılı kapanış / " + s.buyer_conversion.buyers_met + " görüşülen alıcı-kiracı · " + pct(s.buyer_conversion.rate)} sub={"Ciro: " + money(s.buyer_conversion.revenue_try)} />
            {seeNon && s.non_invoiced_revenue_try !== undefined ? <Kpi title="Faturasız ciro" value={money(s.non_invoiced_revenue_try)} /> : null}
          </>
        )}
      </section>

      <section aria-label="Filtreler" className="ux-card" style={{ padding: 12, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[["this_year", "Bu yıl"], ["last_year", "Geçen yıl"], ["last_12", "Son 12 ay"]].map(([k, label]) => (
            <button key={k} type="button" className={"sk-perf-chip " + (!f.year && (f.period || "this_year") === k ? "glass-btn" : "glass-btn-lite")} onClick={() => set({ period: k, year: "" })}>{label}</button>
          ))}
        </div>
        <div className="sk-perf-filters">
          <label className="ux-field"><span>Yıl</span>
            <select value={f.year} onChange={(e) => set({ year: e.target.value, period: e.target.value ? "year" : "this_year" })}>
              <option value="">Seçin</option>
              {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </select></label>
          <label className="ux-field"><span>Danışman (Ctrl ile çoklu)</span>
            <select multiple value={f.agent_ids ? f.agent_ids.split(",") : []} onChange={(e) => set({ agent_ids: Array.from(e.target.selectedOptions).map((o) => o.value).join(",") })} style={{ minHeight: 38 }}>
              {(meta?.consultants ?? []).map((c) => <option key={c.id} value={String(c.id)}>{c.name}{MEMBERSHIP[c.membership] ? " (" + MEMBERSHIP[c.membership] + ")" : ""}</option>)}
            </select></label>
          <label className="ux-field"><span>Danışman durumu</span>
            <select value={f.consultant_status || "all"} onChange={(e) => set({ consultant_status: e.target.value })}>
              <option value="all">Tümü</option><option value="active">Aktif</option><option value="left">Ayrılan/askıda</option>
            </select></label>
          <label className="ux-field"><span>İşlem türü</span>
            <select value={f.deal_type} onChange={(e) => set({ deal_type: e.target.value })}>
              <option value="">Tümü</option><option value="sale">Satılık</option><option value="rent">Kiralık</option>
            </select></label>
          <label className="ux-field"><span>Sıralama</span>
            <select value={(f.sort || "name") + ":" + (f.dir || "asc")} onChange={(e) => { const [sort, dir] = e.target.value.split(":"); set({ sort, dir }); }}>
              <option value="name:asc">Danışman adı (A–Z)</option>
              <option value="deals:desc">Yıl toplam işlem (azalan)</option>
              <option value="revenue:desc">Yıl cirosu (azalan)</option>
              <option value="owner_conversion:desc">Mülk sahibi dönüşümü (azalan)</option>
              <option value="buyer_conversion:desc">Alıcı/kiracı dönüşümü (azalan)</option>
            </select></label>
        </div>
        {fieldErrors ? <p role="alert" style={{ color: "var(--ux-red, #b00)", margin: 0 }}>{fieldErrors}</p> : null}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="glass-muted">Görünüm:</span>
          {[["portfolio", "Portföy"], ["deals", "İşlem ve Ciro"], ["owner", "Mülk sahibi dönüşümü"], ["buyer", "Alıcı/kiracı dönüşümü"], ["all", "Tümü"]].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={block === k} className={"sk-perf-chip " + (block === k ? "glass-btn" : "glass-btn-lite")} onClick={() => set({ block: k })}>{label}</button>
          ))}
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={allStates} onChange={(e) => set({ all_states: e.target.checked ? "1" : "" })} /> Tüm durumlar
          </label>
          <button type="button" className="glass-btn-lite" onClick={() => filters.clear()}>Temizle</button>
        </div>
      </section>

      {meta && meta.rows_without_try_equivalent > 0 ? <p className="glass-muted">{meta.rows_without_try_equivalent} işlemde TL karşılığı yok</p> : null}
      {error ? <div role="alert"><p>{error}</p><button type="button" className="glass-btn-lite" onClick={() => setReload((v) => v + 1)}>Tekrar dene</button></div> : null}

      {loading ? <Skeleton /> : null}
      {!loading && !error && meta && (rows.length === 0 || !meta.has_data) ? (
        isDefault ? <div><EmptyState message="Bu dönemde kayıt yok." /><button type="button" className="glass-btn-lite" onClick={() => set({ period: "last_year", year: "" })}>Geçen yıl</button></div>
          : <div><EmptyState message="Bu filtreyle kayıt yok." /><button type="button" className="glass-btn-lite" onClick={() => filters.clear()}>Filtreleri temizle</button></div>
      ) : null}

      {!loading && !error && meta && rows.length > 0 && meta.has_data ? (
        <>
          <div className="sk-perf-desktop">
            {blocks.map((b) => (
              <BlockTable key={b} block={b} rows={rows} meta={meta} months={months} seeNon={seeNon} allStates={allStates} highlight={highlight} onHighlight={(k) => setHighlight((h) => (h === k ? null : k))} onOpen={setDrawer} />
            ))}
          </div>
          <div className="sk-perf-mobile">
            {rows.map((r) => (
              <button type="button" key={r.user_id} className="ux-card sk-perf-card" onClick={() => setDrawer(r.user_id)}>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>{r.name} {MEMBERSHIP[r.membership] ? <span className="sk-perf-badge">{MEMBERSHIP[r.membership]}</span> : null}</span><span>›</span></div>
                <div>Yıl: Aktif ort. {num(r.totals.portfolio.active_avg, 1)} · Eklenen {num(r.totals.portfolio.added)}</div>
                <div className="sk-perf-strip">{months.map((m, i) => <span key={m.key}>{m.label.slice(0, 3)} {r.months[i]?.portfolio ? num(r.months[i].portfolio!.active_end) : "—"}</span>)}</div>
                <div className="glass-muted">MS dön. {pct(r.totals.owner_conversion.rate)} · AK dön. {pct(r.totals.buyer_conversion.rate)}</div>
              </button>
            ))}
            <p style={{ fontWeight: 700 }}>Ofis toplamı: İşlem {num(meta.office_total.deals.count)} · {seeNon ? "Ciro" : "Ciro (faturalı)"} {money(meta.office_total.deals.revenue_try)}</p>
          </div>
        </>
      ) : null}

      <style>{PERF_CSS}</style>

      {drawer !== null && meta ? <Drawer userId={drawer} officeId={officeId} query={query} meta={meta} closingsHref={closingsHref} onClose={() => setDrawer(null)} /> : null}
    </div>
  );
}

const PERF_CSS = [
".sk-perf-kpis{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}",
".sk-perf-filters{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px 12px;align-items:end}",
".sk-perf-filters .ux-field{min-width:0}",
".sk-perf-filters select{width:100%;min-width:0}",
".sk-perf-desktop{display:grid;gap:18px;min-width:0}",
".sk-perf-mobile{display:none;gap:10px}",
".sk-perf-scroll{overflow-x:auto;max-width:100%}",
".sk-perf-table{border-collapse:separate;border-spacing:0;table-layout:auto;width:max-content;min-width:100%;font-size:12px}",
".sk-perf-table th,.sk-perf-table td{white-space:nowrap;padding:6px 8px;border-bottom:1px solid rgba(0,33,114,.08);text-align:right}",
".sk-perf-table th:first-child,.sk-perf-table td:first-child{position:sticky;left:0;background:var(--ux-card,#fff);text-align:left;z-index:2}",
".sk-perf-table .sk-perf-total{position:sticky;right:0;background:var(--ux-card,#fff);font-weight:700;z-index:1}",
".sk-perf-table th{text-align:center}",
".sk-perf-hl{background:rgba(255,213,79,.25)!important}",
".sk-perf-badge{font-size:10px;border:1px solid #999;border-radius:8px;padding:0 5px;margin-left:4px;font-weight:400}",
".sk-perf-card{text-align:left;padding:12px;display:grid;gap:4px}",
".sk-perf-strip{display:flex;flex-wrap:wrap;gap:6px;font-size:11px}",
".sk-perf-foot td{font-weight:700}",
".sk-perf-chip{width:auto;flex:0 0 auto}",
".sk-perf-tabs{display:flex;gap:4px;border-bottom:1px solid rgba(0,33,114,.12);margin-bottom:12px;flex-wrap:wrap}",
".sk-perf-tabs button{background:none;border:0;border-bottom:3px solid transparent;padding:8px 14px;font:inherit;cursor:pointer}",
".sk-perf-tabs button[aria-selected=true]{border-bottom-color:var(--ux-navy,#002172);font-weight:700}",
"@media (max-width:767px){",
" .sk-perf-desktop{display:none!important}",
" .sk-perf-mobile{display:grid!important}",
" .sk-perf-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}",
" .sk-perf-filters{grid-template-columns:repeat(2,minmax(0,1fr))}",
" .sk-perf-drawer{width:100%!important;max-width:100%!important}",
"}",
].join("\n");

function Kpi({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="ux-card" style={{ padding: 14 }}>
      <p className="glass-muted" style={{ margin: 0, fontSize: 12 }}>{title}</p>
      <p style={{ margin: "4px 0", fontWeight: 800, fontSize: 17 }}>{value}</p>
      {sub ? <p className="glass-muted" style={{ margin: 0, fontSize: 11 }}>{sub}</p> : null}
    </div>
  );
}

type Sub = { label: string; get: (c: Cell) => string; getAvg: (c: Cell) => string; total: (t: Totals, shares?: Row["shares"]) => string };

function subsFor(block: string, seeNon: boolean, allStates: boolean): { title: string; subs: Sub[] } {
  if (block === "portfolio") {
    const subs: Sub[] = [
      { label: "Aktif", get: (c) => num(c.portfolio?.active_end), getAvg: (c) => num(c.portfolio?.active_end, 1), total: (t) => num(t.portfolio.active_avg, 1) + " / " + num(t.portfolio.active_last) },
      { label: "Eklenen", get: (c) => num(c.portfolio?.added), getAvg: (c) => num(c.portfolio?.added, 1), total: (t) => num(t.portfolio.added) },
      { label: "Başarılı", get: (c) => num(c.portfolio?.closed_success), getAvg: (c) => num(c.portfolio?.closed_success, 1), total: (t) => num(t.portfolio.closed_success) },
      { label: "Dönüşüm", get: (c) => pct(c.portfolio?.closing_conversion), getAvg: (c) => pct(c.portfolio?.closing_conversion), total: (t) => pct(t.portfolio.closing_conversion) },
    ];
    if (allStates) {
      subs.push(
        { label: "Başarısız", get: (c) => num(c.portfolio?.closed_failure), getAvg: (c) => num(c.portfolio?.closed_failure, 1), total: (t) => num(t.portfolio.closed_failure) },
        { label: "Potansiyel", get: (c) => num(c.portfolio?.prospect_end), getAvg: (c) => num(c.portfolio?.prospect_end, 1), total: (t) => num(t.portfolio.prospect_end) },
        { label: "Giriş dön.", get: (c) => pct(c.portfolio?.intake_conversion), getAvg: (c) => pct(c.portfolio?.intake_conversion), total: (t) => pct(t.portfolio.intake_conversion) },
      );
    }
    return { title: "Portföy", subs };
  }
  if (block === "deals") {
    const subs: Sub[] = [
      { label: "İşlem", get: (c) => num(c.deals?.count), getAvg: (c) => num(c.deals?.count, 1), total: (t, sh) => num(t.deals.count) + (sh && sh.deals_pct !== null ? " · " + pct(sh.deals_pct) : "") },
      { label: seeNon ? "Ciro" : "Ciro (faturalı)", get: (c) => money(c.deals?.revenue_try), getAvg: (c) => money(c.deals?.revenue_try), total: (t, sh) => money(t.deals.revenue_try) + (sh && sh.revenue_pct !== null ? " · " + pct(sh.revenue_pct) : "") },
      { label: "Hakediş", get: (c) => money(c.deals?.agent_earning), getAvg: (c) => money(c.deals?.agent_earning), total: (t) => money(t.deals.agent_earning) },
    ];
    if (seeNon) subs.push({ label: "Faturasız", get: (c) => money(c.deals?.non_invoiced_revenue_try ?? 0), getAvg: (c) => money(c.deals?.non_invoiced_revenue_try ?? 0), total: (t) => money(t.deals.non_invoiced_revenue_try ?? 0) });
    return { title: "İşlem ve Ciro", subs };
  }
  if (block === "owner") {
    return { title: "Mülk sahibi dönüşümü", subs: [
      { label: "Görüşülen sahip", get: (c) => num(c.owner_conversion?.owners_met), getAvg: (c) => num(c.owner_conversion?.owners_met, 1), total: (t) => num(t.owner_conversion.owners_met) },
      { label: "Görüşme", get: (c) => num(c.owner_conversion?.meetings), getAvg: (c) => num(c.owner_conversion?.meetings, 1), total: (t) => num(t.owner_conversion.meetings) },
      { label: "Kazanılan portföy", get: (c) => num(c.owner_conversion?.portfolios_won), getAvg: (c) => num(c.owner_conversion?.portfolios_won, 1), total: (t) => num(t.owner_conversion.portfolios_won) },
      { label: "Dönüşüm", get: (c) => pct(c.owner_conversion?.rate) + (c.owner_conversion?.maturing ? " ◷" : ""), getAvg: (c) => pct(c.owner_conversion?.rate) + (c.owner_conversion?.maturing ? " ◷" : ""), total: (t) => pct(t.owner_conversion.rate) },
    ] };
  }
  return { title: "Alıcı/kiracı dönüşümü", subs: [
    { label: "Görüşülen alıcı/kiracı", get: (c) => num(c.buyer_conversion?.buyers_met), getAvg: (c) => num(c.buyer_conversion?.buyers_met, 1), total: (t) => num(t.buyer_conversion.buyers_met) },
    { label: "Başarılı kapanış", get: (c) => num(c.buyer_conversion?.successful_closings), getAvg: (c) => num(c.buyer_conversion?.successful_closings, 1), total: (t) => num(t.buyer_conversion.successful_closings) },
    { label: "Dönüşüm", get: (c) => pct(c.buyer_conversion?.rate) + (c.buyer_conversion?.maturing ? " ◷" : ""), getAvg: (c) => pct(c.buyer_conversion?.rate) + (c.buyer_conversion?.maturing ? " ◷" : ""), total: (t) => pct(t.buyer_conversion.rate) },
    { label: seeNon ? "Ciro" : "Ciro (faturalı)", get: (c) => money(c.buyer_conversion?.revenue_try), getAvg: (c) => money(c.buyer_conversion?.revenue_try), total: (t) => money(t.buyer_conversion.revenue_try) },
  ] };
}

function BlockTable({ block, rows, meta, months, seeNon, allStates, highlight, onHighlight, onOpen }: {
  block: string; rows: Row[]; meta: Meta; months: MonthInfo[]; seeNon: boolean; allStates: boolean; highlight: string | null;
  onHighlight: (k: string) => void; onOpen: (id: number) => void;
}) {
  const { title, subs } = subsFor(block, seeNon, allStates);
  const n = subs.length;
  const hl = (k: string) => (highlight === k ? "sk-perf-hl" : undefined);
  const foot = (label: string, t: Totals, avg = false) => (
    <tr className="sk-perf-foot">
      <td>{label}</td>
      {months.map((m, i) => subs.map((sb, j) => {
        const c = t.months?.[i];
        return <td key={m.key + j} className={hl(m.key)}>{!c || c.portfolio === null ? "—" : avg ? sb.getAvg(c) : sb.get(c)}</td>;
      }))}
      <td className="sk-perf-total">{subs.map((sb) => sb.total(t)).join(" · ")}</td>
    </tr>
  );
  return (
    <section aria-label={title}>
      <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>
        {title}
        {block === "portfolio" ? <span className="glass-muted" title="Ay sonu değerleri kayıt tarihlerinden yaklaşık hesaplanır." style={{ fontSize: 11, marginLeft: 8 }}>ⓘ Ay sonu değerleri kayıt tarihlerinden yaklaşık hesaplanır.</span> : null}
        {block === "owner" || block === "buyer" ? <span className="glass-muted" title={"Sonuçlar görüşmeden sonraki " + (block === "owner" ? 90 : 180) + " gün içinde oluşabilir."} style={{ fontSize: 11, marginLeft: 8 }}>◷ olgunlaşıyor: Sonuçlar görüşmeden sonraki {block === "owner" ? 90 : 180} gün içinde oluşabilir.</span> : null}
      </h3>
      <div className="sk-perf-scroll">
        <table className="sk-perf-table">
          <thead>
            <tr>
              <th rowSpan={2}>Danışman</th>
              {months.map((m) => (
                <th key={m.key} colSpan={n} className={hl(m.key)}>
                  <button type="button" onClick={() => onHighlight(m.key)} style={{ background: "none", border: 0, font: "inherit", cursor: "pointer" }}>
                    {m.label}{m.state === "current" ? <small> devam ediyor</small> : null}
                  </button>
                </th>
              ))}
              <th rowSpan={2} className="sk-perf-total">Yıl (Ort./Top.)</th>
            </tr>
            <tr>
              {months.map((m) => subs.map((sb, j) => <th key={m.key + j} className={hl(m.key)}>{sb.label}</th>))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user_id}>
                <td><button type="button" onClick={() => onOpen(r.user_id)} style={{ background: "none", border: 0, padding: 0, font: "inherit", cursor: "pointer", textDecoration: "underline" }}>{r.name}</button>{MEMBERSHIP[r.membership] ? <span className="sk-perf-badge">{MEMBERSHIP[r.membership]}</span> : null}</td>
                {months.map((m, i) => subs.map((sb, j) => {
                  const c = r.months[i];
                  return <td key={m.key + j} className={hl(m.key)}>{!c || c.portfolio === null ? "—" : sb.get(c)}</td>;
                }))}
                <td className="sk-perf-total">{subs.map((sb) => sb.total(r.totals, r.shares)).join(" · ")}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {foot("Ofis toplamı", meta.office_total)}
            {foot("Danışman ortalaması", meta.office_average, true)}
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function Drawer({ userId, officeId, query, meta, closingsHref, onClose }: { userId: number; officeId: number | null; query: string; meta: Meta; closingsHref: (a: number, f: string, t: string) => string; onClose: () => void }) {
  const [row, setRow] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    officeCall("reports/consultant-performance/" + userId + "?" + query, officeId)
      .then((p) => { if (!cancelled) setRow(p.data as unknown as Row); })
      .catch(() => { if (!cancelled) setError("Rapor yüklenemedi. Tekrar deneyin."); });
    return () => { cancelled = true; };
  }, [userId, officeId, query]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const seeNon = meta.permissions.can_view_non_invoiced;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <aside className="sk-perf-drawer" onClick={(e) => e.stopPropagation()} style={{ width: 760, maxWidth: "100%", height: "100%", overflowY: "auto", background: "var(--ux-card,#fff)", padding: 16, display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>{row?.name ?? "Danışman"} · {meta.period.year}{row && MEMBERSHIP[row.membership] ? <span className="sk-perf-badge">{MEMBERSHIP[row.membership]}</span> : null}</h3>
          <button type="button" className="glass-btn-lite" onClick={onClose} aria-label="Kapat">✕</button>
        </div>
        <div><a className="glass-btn-lite" href={closingsHref(userId, meta.period.from, meta.period.to)}>Kapanış ve Hakediş&apos;te göster</a></div>
        {error ? <p role="alert">{error}</p> : null}
        {!row && !error ? <Skeleton /> : null}
        {row ? (
          <div className="sk-perf-scroll">
            <table className="sk-perf-table">
              <thead>
                <tr><th>Ay</th><th>Aktif</th><th>Eklenen</th><th>Başarılı</th><th>İşlem</th><th>{seeNon ? "Ciro" : "Ciro (faturalı)"}</th><th>Hakediş</th><th>MS dön.</th><th>AK dön.</th></tr>
              </thead>
              <tbody>
                {meta.period.months.map((m, i) => {
                  const c = row.months[i];
                  const empty = !c || c.portfolio === null;
                  return (
                    <tr key={m.key}>
                      <td>{m.label}{m.state === "current" ? <small> devam ediyor</small> : null}</td>
                      {empty ? <td colSpan={8}>—</td> : <>
                        <td>{num(c.portfolio!.active_end)}</td><td>{num(c.portfolio!.added)}</td><td>{num(c.portfolio!.closed_success)}</td>
                        <td>{num(c.deals!.count)}</td><td>{money(c.deals!.revenue_try)}</td><td>{money(c.deals!.agent_earning)}</td>
                        <td>{c.owner_conversion!.portfolios_won}/{c.owner_conversion!.owners_met} {pct(c.owner_conversion!.rate)}{c.owner_conversion!.maturing ? " ◷" : ""}</td>
                        <td>{c.buyer_conversion!.successful_closings}/{c.buyer_conversion!.buyers_met} {pct(c.buyer_conversion!.rate)}{c.buyer_conversion!.maturing ? " ◷" : ""}</td>
                      </>}
                    </tr>
                  );
                })}
                <tr className="sk-perf-foot">
                  <td>Yıl</td>
                  <td>{num(row.totals.portfolio.active_avg, 1)}</td><td>{num(row.totals.portfolio.added)}</td><td>{num(row.totals.portfolio.closed_success)}</td>
                  <td>{num(row.totals.deals.count)}</td><td>{money(row.totals.deals.revenue_try)}</td><td>{money(row.totals.deals.agent_earning)}</td>
                  <td>{row.totals.owner_conversion.portfolios_won}/{row.totals.owner_conversion.owners_met} {pct(row.totals.owner_conversion.rate)}</td>
                  <td>{row.totals.buyer_conversion.successful_closings}/{row.totals.buyer_conversion.buyers_met} {pct(row.totals.buyer_conversion.rate)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}
