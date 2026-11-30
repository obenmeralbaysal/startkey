"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { DeskStats } from "@/components/portal/DeskStats";
import { DeskApplications, loadApplicationCounts } from "@/components/portal/desk/applications";
import { DeskConsultants, DeskPortfolios } from "@/components/portal/desk/hq-pages";
import { DuesApp } from "@/components/portal/dues";
import { FranchiseDesk } from "@/components/portal/FranchiseDesk";
import { officeCall } from "@/components/portal/office/api";
import { HqApprovalInbox } from "@/components/portal/office/hq-inbox";
import { TurnoverInvoiceForm } from "@/components/portal/office/turnover-invoice";
import { Skeleton, useOffice } from "@/components/portal/office/ui";
import { HqDeskShell } from "@/components/portal/desk/HqDeskShell";
import { PORTAL_NETWORK_COPY } from "@/content/portal-network";
import { countPendingStatus, type DeskSection, type OfficeTab, type PendingCounters } from "@/lib/desk-routes";
import type { HqDeskAccount } from "@/lib/desk-shell";
import { canUploadTurnoverDirect, HQ_REQUESTS_PATH, parseHqRequests } from "@/lib/hq-approval";
import { networkApiUrl, toSummary } from "@/lib/portal-network";
import type { Locale } from "@/lib/locales";
import type { NetworkSummary } from "@/types/portal-network";

export function DeskApp({ section, officeId, officeTab }: { section: DeskSection; officeId: string | null; officeTab: OfficeTab | null }) {
  return (
    <HqDeskShell current={section} screen={`desk-${section}`}>
      {(user) => <DeskScreen section={section} officeId={officeId} officeTab={officeTab} user={user} />}
    </HqDeskShell>
  );
}

function DeskScreen({ section, officeId, officeTab, user }: { section: DeskSection; officeId: string | null; officeTab: OfficeTab | null; user: HqDeskAccount }) {
  const params = useSearchParams();
  const lang = (params.get("lang") === "en" || params.get("lang") === "de" ? params.get("lang") : "tr") as Locale;
  const canWrite = user.canSeeHq;
  const { notice } = useOffice();
  return (
    <>
      {section === "panel" ? <PanelScreen lang={lang} isAdmin={user.is_admin} role={user.role} canDecide={canWrite} /> : null}
      {section === "basvurular" ? <DeskApplications canWrite={canWrite} showPackage={user.is_admin} /> : null}
      {section === "ofisler" ? <FranchiseDesk officeId={officeId} officeTab={officeTab} searchable readOnly={!canWrite} /> : null}
      {section === "danismanlar" ? (canWrite ? <DeskConsultants /> : <DeskDenied />) : null}
      {section === "portfoyler" ? (canWrite ? <DeskPortfolios /> : <DeskDenied />) : null}
      {section === "aidat" ? (canWrite ? <DuesApp officeId={officeId} canWrite={canWrite} lang={lang} onNotice={notice} /> : <DeskDenied />) : null}
    </>
  );
}

function PanelScreen({ lang, isAdmin, role, canDecide }: { lang: Locale; isAdmin: boolean; role: string; canDecide: boolean }) {
  const canDirect = canUploadTurnoverDirect(role, isAdmin);
  return (
    <>
      <PendingCounterRow />
      <NetworkSummaryCards lang={lang} />
      {isAdmin ? <DeskStats /> : null}
      <HqApprovalInbox canDecide={canDecide} sourcePath={HQ_REQUESTS_PATH} />
      {canDirect ? <DeskTurnoverInvoice canDirect /> : null}
    </>
  );
}

function PendingCounterRow() {
  const [counters, setCounters] = useState<PendingCounters | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [hqPayload, applications] = await Promise.all([
        officeCall(HQ_REQUESTS_PATH, null).catch(() => ({ data: [] })),
        loadApplicationCounts().catch(() => ({ officeApplications: 0, consultantApplications: 0 })),
      ]);
      if (cancelled) return;
      setCounters({
        hq: countPendingStatus(parseHqRequests(hqPayload)),
        officeApplications: applications.officeApplications,
        consultantApplications: applications.consultantApplications,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const value = counters ?? { hq: 0, officeApplications: 0, consultantApplications: 0 };
  return (
    <section className="glass-card" data-row="pending-counters">
      <h1>Panel</h1>
      <div className="glass-kpis">
        <article className="glass-kpi">
          <small>Bekleyen onay</small>
          <strong>{counters ? value.hq : "—"}</strong>
        </article>
        <article className="glass-kpi">
          <small>Ofis başvuruları</small>
          <strong>{counters ? value.officeApplications : "—"}</strong>
        </article>
        <article className="glass-kpi">
          <small>Danışman başvuruları</small>
          <strong>{counters ? value.consultantApplications : "—"}</strong>
        </article>
      </div>
    </section>
  );
}

function NetworkSummaryCards({ lang }: { lang: Locale }) {
  const copy = PORTAL_NETWORK_COPY[lang];
  const [summary, setSummary] = useState<NetworkSummary | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(networkApiUrl("summary"), { credentials: "include", headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) return null;
        return toSummary(body);
      })
      .then((next) => {
        if (!cancelled) setSummary(next);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!summary) {
    return (
      <section className="glass-card" data-screen="network-summary">
        <h2>{copy.summary}</h2>
        <Skeleton />
      </section>
    );
  }
  const cards = [
    [copy.officesCount, summary.offices],
    [copy.consultantsCount, summary.consultants],
    [copy.portfolios, summary.active_portfolios],
    [copy.branches, summary.branches],
  ] as const;
  return (
    <section className="glass-card" data-screen="network-summary">
      <h2>{copy.summary}</h2>
      <div className="glass-kpis glass-kpis-5">
        {cards.map(([label, value]) => (
          <article key={label} className="glass-kpi">
            <small>{label}</small>
            <strong>{new Intl.NumberFormat(lang === "en" ? "en-GB" : lang).format(value)}</strong>
          </article>
        ))}
      </div>
    </section>
  );
}

function DeskDenied() {
  return (
    <section className="glass-card">
      <p>Bu işlem için yetkiniz yok.</p>
    </section>
  );
}

function DeskTurnoverInvoice({ canDirect }: { canDirect: boolean }) {
  const [offices, setOffices] = useState<{ id: number; name: string }[]>([]);
  useEffect(() => {
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then((response) => response.json().catch(() => ({})))
      .then((body) => {
        const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
        setOffices(rows.map((row: { id?: number; name?: string }) => ({ id: Number(row.id), name: String(row.name ?? row.id) })).filter((row: { id: number }) => row.id > 0));
      })
      .catch(() => setOffices([]));
  }, []);
  return <TurnoverInvoiceForm offices={offices} canDirect={canDirect} />;
}
