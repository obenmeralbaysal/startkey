"use client";

import { useEffect, useState } from "react";

import { rows } from "@/components/portal/office/api";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { FilterBar, usePersistentFilters } from "@/components/portal/common/FilterBar";
import { EmptyState, PageFrame, RecordTable, Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { roleOf } from "@/components/portal/office/access";
import { ClosingSettlementReport } from "@/components/portal/office/screens/closing-settlement";
import { ConsultantPerformanceReport } from "@/components/portal/office/screens/consultant-performance";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { reportTabFromView, tabSwitchQuery } from "@/lib/report-tabs";
import { AdvisorListReport } from "@/components/portal/office/screens/advisor-list";
import { ExpenseLedgerReport } from "@/components/portal/office/screens/expense-ledger";
import { AdvisorDuesReport } from "@/components/portal/office/screens/advisor-dues";

const CLOSING_FILTERS = { from: "", to: "", status: "" };

export function ReportsHub({ parts, tab }: { parts: string[]; tab: string }) {
  void parts;
  void tab;
  const { locale, office } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const role = roleOf(office);
  const [legacy, setLegacy] = useState(false);
  // Ofis geneli «Kapanış ve Hakediş»: API yalnız finansal rapor yetkisine göre karar verir; 403'te bugünkü liste kalır.
  const managerRole = role === "manager" || role === "office_manager";
  // Ayar bilgisi oturumda varsa kapalı müdür için yeni uç hiç çağrılmaz (gereksiz 403 olmaz).
  const financialOff = managerRole && office?.managers_can_view_financial_reports === false;
  const officeWideCandidate = (role === "owner" || managerRole) && !financialOff;
  // Eski kapanış listesi hakediş ayarı kapalı müdüre 403 döner; bu durumda ikinci 403 çağrısı yapılmaz.
  const legacyBlocked = managerRole && office?.managers_can_view_earnings !== true;
  const showSettlement = officeWideCandidate && !legacy;
  return (
    <PageFrame title={showSettlement ? "Raporlar" : copy.reports} crumb={[copy.office, copy.reports]}>
      {showSettlement ? (
        <OfficeReportTabs onForbidden={() => setLegacy(true)} />
      ) : legacyBlocked ? (
        <EmptyState message="Bu raporu görüntüleme yetkiniz yok." />
      ) : (
        <ReportRows />
      )}
    </PageFrame>
  );
}

export function ReportRows() {
  const filters = usePersistentFilters("office-closings", CLOSING_FILTERS);
  const query = closingSearch(filters.values);
  return (
    <>
      <FilterBar filterKey="office-closings" defaults={CLOSING_FILTERS}>
        {({ values, setValues }) => <ClosingFilters values={values} setValues={setValues} />}
      </FilterBar>
      <ClosingResult key={query} query={query} />
    </>
  );
}

function ClosingResult({ query }: { query: string }) {
  const { locale, officeId } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData(`reports/closings${query}`);
  const data = rows(list.data);
  const loading = list.data === undefined;
  return (
    <>
      {list.failed ? <ErrorNote message="Kapama listesi alınamadı. Tekrar deneyin." onRetry={list.reload} /> : null}
      {!loading && !list.failed && data.length > 0 ? (
        <ExportButton
          report="kapama-listesi"
          href={`/api/v1/portal/office/reports/closings/export${query}`}
          headers={officeId ? { "X-Portal-Office": String(officeId) } : undefined}
        />
      ) : null}
      {loading ? <Skeleton /> : null}
      {!loading && !list.failed && data.length === 0 ? (
        <EmptyState message="Bu filtreyle kayıt yok." hint="Tarih aralığını veya durumu değiştirin." />
      ) : null}
      {!list.failed && data.length > 0 ? <RecordTable rows={data} recordLabel={copy.record} summaryLabel={copy.summaryColumn} /> : null}
    </>
  );
}

function ClosingFilters({
  values,
  setValues,
}: {
  values: { from: string; to: string; status: string };
  setValues: (next: { from: string; to: string; status: string }) => void;
}) {
  const [draft, setDraft] = useState(values);
  useEffect(() => {
    setDraft(values);
  }, [values]);
  return (
    <>
      <label className="ux-field">
        <span>Başlangıç</span>
        <input type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
      </label>
      <label className="ux-field">
        <span>Bitiş</span>
        <input type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
      </label>
      <label className="ux-field">
        <span>Durum</span>
        <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
          <option value="">Tümü</option>
          <option value="success">Başarılı</option>
          <option value="failure">Başarısız</option>
        </select>
      </label>
      <button className="glass-btn" type="button" onClick={() => setValues(draft)}>
        Filtrele
      </button>
    </>
  );
}

function closingSearch(values: { from: string; to: string; status: string }): string {
  const params = new URLSearchParams();
  if (values.from) params.set("from", values.from);
  if (values.to) params.set("to", values.to);
  if (values.status) params.set("result", values.status);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** İki sekmeli şerit: «Kapanış ve Hakediş» · «12 Aylık Danışman Gerçekleşen». Seçili sekme URL'de (?view=). */
function OfficeReportTabs({ onForbidden }: { onForbidden: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const view = reportTabFromView(search.get("view"));
  const go = (next: string) => {
    // Sekmeye özel filtreler URL'de diğer sekmeye taşınmaz (422 önlenir); her sekme kendi localStorage'ından geri yükler.
    const q = tabSwitchQuery(next === "performance" || next === "advisors" || next === "expenses" || next === "advisor-dues" ? next : "closings");
    router.replace(q ? pathname + "?" + q : pathname, { scroll: false });
  };
  return (
    <div>
      <div className="sk-perf-tabs" role="tablist" aria-label="Rapor sekmeleri">
        <button type="button" role="tab" aria-selected={view === "closings"} onClick={() => go("closings")}>Kapanış ve Hakediş</button>
        <button type="button" role="tab" aria-selected={view === "performance"} onClick={() => go("performance")}>12 Aylık Danışman Gerçekleşen</button>
        <button type="button" role="tab" aria-selected={view === "advisors"} onClick={() => go("advisors")}>Danışman Listesi</button>
        <button type="button" role="tab" aria-selected={view === "expenses"} onClick={() => go("expenses")}>Gider Defteri</button>
        <button type="button" role="tab" aria-selected={view === "advisor-dues"} onClick={() => go("advisor-dues")}>Danışman Aidatı</button>
      </div>
      <style>{".sk-perf-tabs{display:flex;gap:4px;border-bottom:1px solid rgba(0,33,114,.12);margin-bottom:12px;flex-wrap:wrap}.sk-perf-tabs button{background:none;border:0;border-bottom:3px solid transparent;padding:8px 14px;font:inherit;cursor:pointer}.sk-perf-tabs button[aria-selected=true]{border-bottom-color:var(--ux-navy,#002172);font-weight:700}"}</style>
      {view === "advisor-dues" ? (
        <AdvisorDuesReport onForbidden={onForbidden} />
      ) : view === "expenses" ? (
        <ExpenseLedgerReport onForbidden={onForbidden} />
      ) : view === "advisors" ? (
        <AdvisorListReport onForbidden={onForbidden} />
      ) : view === "performance" ? (
        <ConsultantPerformanceReport
          onForbidden={onForbidden}
          closingsHref={(agentId, from, to) => pathname + "?agent_id=" + agentId + "&from=" + from + "&to=" + to + "&period=all"}
        />
      ) : (
        <ClosingSettlementReport onForbidden={onForbidden} />
      )}
    </div>
  );
}
