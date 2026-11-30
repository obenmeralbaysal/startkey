"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { DeskStats } from "@/components/portal/DeskStats";
import { DeskApplications, loadApplicationCounts } from "@/components/portal/desk/applications";
import { DeskConsultants, DeskPortfolios } from "@/components/portal/desk/hq-pages";
import { FranchiseDesk } from "@/components/portal/FranchiseDesk";
import { officeCall } from "@/components/portal/office/api";
import { HqApprovalInbox } from "@/components/portal/office/hq-inbox";
import { TurnoverInvoiceForm } from "@/components/portal/office/turnover-invoice";
import { OfficeProvider, Skeleton } from "@/components/portal/office/ui";
import { AppShell, Icon, initials, ToastProvider, useToast, type IconName, type ShellLink } from "@/components/portal/shell";
import { PORTAL_CONTENT_COPY } from "@/content/portal-content";
import { PORTAL_NETWORK_COPY } from "@/content/portal-network";
import { contentHref } from "@/lib/desk-content";
import { countPendingStatus, deskPath, type DeskSection, type PendingCounters } from "@/lib/desk-routes";
import { canUploadTurnoverDirect, HQ_REQUESTS_PATH, parseHqRequests } from "@/lib/hq-approval";
import { networkApiUrl, networkRole, openNetworkHome, toSummary } from "@/lib/portal-network";
import { isAdminUser, withLang } from "@/lib/portal-ux";
import type { Locale } from "@/lib/locales";
import type { NetworkSummary } from "@/types/portal-network";

type DeskUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  is_admin: boolean;
  role: string;
};

const MENU: Array<[DeskSection, string, IconName]> = [
  ["panel", "Panel", "chart"],
  ["basvurular", "Başvurular", "inbox"],
  ["ofisler", "Ofisler", "grid"],
  ["danismanlar", "Danışmanlar", "people"],
  ["portfoyler", "Portföyler", "tag"],
];

const HQ_SECTIONS = new Set<DeskSection>(["danismanlar", "portfoyler"]);

export function DeskApp({ section, officeId }: { section: DeskSection; officeId: string | null }) {
  return (
    <ToastProvider>
      <DeskShell section={section} officeId={officeId} />
    </ToastProvider>
  );
}

function DeskShell({ section, officeId }: { section: DeskSection; officeId: string | null }) {
  const params = useSearchParams();
  const lang = (params.get("lang") === "en" || params.get("lang") === "de" ? params.get("lang") : "tr") as Locale;
  const toast = useToast();
  const [user, setUser] = useState<DeskUser | null>(null);

  useEffect(() => {
    document.title = "StartKey · Masa";
    let cancelled = false;
    (async () => {
      const session = await fetch("/api/v1/portal/session", { credentials: "include", headers: { Accept: "application/json" } });
      if (!session.ok) {
        window.location.href = "/portal";
        return;
      }
      const body = (await session.json()) as { data?: { user?: unknown } };
      let payload: unknown = body.data?.user ?? {};
      try {
        payload = await officeCall("me", null);
      } catch {
        // session user is enough for role flags
      }
      if (cancelled) return;
      if (!isAdminUser(payload) && !openNetworkHome(payload) && !isAdminUser(body.data?.user) && !openNetworkHome(body.data?.user)) {
        window.location.href = "/portal";
        return;
      }
      const record = asRecord(isAdminUser(payload) || openNetworkHome(payload) ? payload : body.data?.user);
      const sessionUser = asRecord(body.data?.user);
      setUser({
        id: Number(sessionUser.id ?? record.id ?? 0),
        first_name: String(sessionUser.first_name ?? record.first_name ?? ""),
        last_name: String(sessionUser.last_name ?? record.last_name ?? ""),
        email: String(sessionUser.email ?? record.email ?? ""),
        is_admin: isAdminUser(payload) || isAdminUser(body.data?.user),
        role: networkRole(payload) ?? networkRole(body.data?.user) ?? (isAdminUser(payload) ? "franchise_admin" : "franchise_staff"),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) {
    return (
      <main className="glass-loading" aria-busy="true">
        <img className="glass-logo" alt="StartKey" src="/portal/img/startkey_logo.png" />
        <span className="glass-spinner" />
      </main>
    );
  }

  const canWrite = user.is_admin || user.role === "franchise_admin";
  const links: ShellLink[] = [
    ...MENU.filter(([key]) => canWrite || !HQ_SECTIONS.has(key)).map(([key, label, icon]) => ({
      href: withLang(deskPath(key), lang),
      label,
      icon,
      current: key === section,
    })),
    { href: contentHref("pages", lang), label: PORTAL_CONTENT_COPY[lang].menu, icon: "globe" as IconName, current: false },
    { href: withLang("/portal/office", lang), label: "Ofis", icon: "home" as IconName, current: false },
  ];

  async function logout() {
    await fetch("/api/v1/portal/session", { method: "DELETE", credentials: "include" });
    window.location.href = "/portal";
  }

  return (
    <OfficeProvider
      value={{
        officeId: 0,
        office: { role: user.role, role_slug: user.role },
        isAdmin: user.is_admin,
        firstName: user.first_name,
        jobTitle: "",
        locale: lang,
        userId: user.id,
        notice: (message) => toast(message),
        reload: () => undefined,
      }}
    >
      <AppShell
        links={links}
        homeHref={withLang(deskPath("panel"), lang)}
        footer={
          <div className="glass-side-group">
            <div className="glass-who">
              <span className="glass-avatar">{initials(user.first_name, user.last_name)}</span>
              <span>
                <strong>{user.first_name} {user.last_name}</strong>
                <small>{user.email}</small>
              </span>
            </div>
            <button className="glass-nav-item" type="button" onClick={() => { void logout(); }}>
              <Icon name="logout" />
              <span>Çıkış</span>
            </button>
          </div>
        }
      >
        <div className="glass-view" data-screen={`desk-${section}`}>
          {section === "panel" ? <PanelScreen lang={lang} isAdmin={user.is_admin} role={user.role} canDecide={canWrite} /> : null}
          {section === "basvurular" ? <DeskApplications canWrite={canWrite} showPackage={user.is_admin} /> : null}
          {section === "ofisler" ? <FranchiseDesk officeId={officeId} searchable readOnly={!canWrite} /> : null}
          {section === "danismanlar" ? (canWrite ? <DeskConsultants /> : <DeskDenied />) : null}
          {section === "portfoyler" ? (canWrite ? <DeskPortfolios /> : <DeskDenied />) : null}
        </div>
      </AppShell>
    </OfficeProvider>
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

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  const data = value && typeof value === "object" && "data" in value ? (value as { data?: unknown }).data : null;
  if (data && typeof data === "object" && "user" in (data as object)) {
    const user = (data as { user?: unknown }).user;
    if (user && typeof user === "object") return user as Record<string, unknown>;
  }
  return {};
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
