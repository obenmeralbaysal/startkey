"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { ErrorNote } from "@/components/portal/common";
import { useOfficeAdvisors } from "@/components/portal/office/advisors";
import { officeCall, rows } from "@/components/portal/office/api";
import { ListPager, SearchInput } from "@/components/portal/office/list-controls";
import { CloneDraftButton } from "@/components/portal/reos-portfolios/CloneDraftButton";
import { ReosPortfoliosApp } from "@/components/portal/reos-portfolios/ReosPortfoliosApp";
import { isScreenTab, visibleTabs } from "@/components/portal/reos-portfolios/logic";
import { roleOf } from "@/components/portal/office/access";
import { EmptyState, Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { initials, Sheet } from "@/components/portal/shell";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { categoryTree, flatCategories } from "@/lib/demand-wizard";
import type { Locale } from "@/lib/locales";
import {
  approvePortfolioPath,
  awaitsRenewalApproval,
  canSeeAllPortfolios,
  clearListState,
  portfolioCode,
  portfolioConsultant,
  portfolioCountPaths,
  portfolioCounts,
  portfolioPagePath,
  portfolioPlace,
  portfolioPrice,
  portfolioRent,
  portfolioSwatch,
  portfolioTab,
  readListState,
  readPortfolioPager,
  revisionNoteMissing,
  revisionPortfolioBody,
  revisionPortfolioPath,
  showApprovalActions,
  tabCountLabel,
  waitingBadge,
  writeListState,
  PORTFOLIO_PAGE_SIZE,
  PORTFOLIO_TABS,
  portfolioTitle,
  type PortfolioListState,
  type PortfolioPager,
  type PortfolioRow,
  type PortfolioSort,
  type PortfolioTab,
} from "@/lib/portfolio-list";
import { exemptListBadge } from "@/lib/publish-decision";
import { withLang } from "@/lib/portal-ux";

type LoadedPage = { rows: PortfolioRow[]; pager: PortfolioPager };

export function PortfolioList() {
  const { officeId, office, locale, notice, userId } = useOffice();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const toolsOpen = isScreenTab(params.get("tab"));
  const copy = PORTAL_UX_COPY[locale];
  const list = copy.listings;
  const role = roleOf(office);
  const seeAll = canSeeAllPortfolios(role, office);
  const [saved, setSaved] = useState<PortfolioListState>(() => readListState(typeof window === "undefined" ? "" : window.location.search, true));
  const state = useMemo<PortfolioListState>(() => (seeAll ? saved : { ...saved, scope: "mine", consultant: "" }), [saved, seeAll]);
  const { scope, tab, category, consultant, q, sort } = state;
  const [loaded, setLoaded] = useState<LoadedPage | null>(null);
  const [failed, setFailed] = useState("");
  const [counts, setCounts] = useState<Partial<Record<PortfolioTab, number>>>({});
  const [version, setVersion] = useState(0);
  const [revisionFor, setRevisionFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState(false);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLElement>(null);
  const listOffice = useRef(officeId);
  const { advisors } = useOfficeAdvisors(officeId ?? 0);
  const tree = useData("categories/tree");
  const categories = useMemo(() => flatCategories(categoryTree(tree.data)), [tree.data]);
  const path = portfolioPagePath(state, userId);

  /** Any change other than the page itself starts again from the first page. */
  function change(patch: Partial<PortfolioListState>) {
    setSaved((current) => ({ ...current, page: 1, ...patch }));
  }

  useEffect(() => {
    if (listOffice.current === officeId) return;
    listOffice.current = officeId;
    setSaved((current) => ({ ...current, page: 1, category: "", consultant: "" }));
  }, [officeId]);

  useEffect(() => {
    if (toolsOpen) return;
    const query = writeListState(window.location.search, state);
    if (query === new URLSearchParams(window.location.search).toString()) return;
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }, [state, toolsOpen]);

  useEffect(() => {
    if (toolsOpen) return;
    let cancelled = false;
    setLoaded(null);
    setFailed("");
    officeCall(path, officeId)
      .then((payload) => {
        if (cancelled) return;
        const pager = readPortfolioPager(payload, state.page);
        // The last row of a page can leave the list; open the page that still exists.
        if (pager.page < state.page) {
          setSaved((current) => ({ ...current, page: pager.page }));
          return;
        }
        setLoaded({ rows: rows(payload), pager });
      })
      .catch((error: Error) => {
        if (!cancelled) setFailed(error.message || list.loadFailed);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version, toolsOpen, state.page, list.loadFailed]);

  useEffect(() => {
    if (toolsOpen) return;
    let cancelled = false;
    setCounts({});
    const requests = portfolioCountPaths({ scope, q, category, consultant }, userId);
    Promise.all(requests.map((item) => officeCall(item.path, officeId)
      .then((payload) => [{ tab: item.tab, payload: payload as unknown }])
      .catch(() => [])))
      .then((answers) => {
        if (!cancelled) setCounts(portfolioCounts(answers.flat()));
      });
    return () => {
      cancelled = true;
    };
  }, [scope, q, category, consultant, userId, officeId, version, toolsOpen]);

  function openPage(page: number) {
    change({ page });
    top.current?.scrollIntoView({ block: "start" });
  }

  function countOf(item: PortfolioTab): number | undefined {
    return item === tab && loaded?.pager.total != null ? loaded.pager.total : counts[item];
  }

  async function approveRow(id: string) {
    setBusy(true);
    try {
      await officeCall(approvePortfolioPath(id), officeId, { method: "POST", body: {} });
      notice(list.approved);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : ""}`);
    } finally {
      setBusy(false);
      setVersion((value) => value + 1);
    }
  }

  function openRevision(id: string) {
    setRevisionFor(id);
    setNote("");
    setNoteError(false);
  }

  async function sendRevision(event: FormEvent) {
    event.preventDefault();
    const body = revisionPortfolioBody(note);
    if (!revisionFor || revisionNoteMissing(note) || !body) {
      setNoteError(true);
      return;
    }
    setBusy(true);
    try {
      await officeCall(revisionPortfolioPath(revisionFor), officeId, { method: "POST", body });
      setRevisionFor(null);
      notice(list.revisionSent);
      setVersion((value) => value + 1);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : ""}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section ref={top} className="ux-screen ux-listings" data-ready={loaded ? "listings" : undefined}>
      <header className="ux-page-head">
        <h1>{copy.portfolios}</h1>
        <div className="ux-listing-tools">
          <div className="ux-scope" role="group" aria-label={copy.portfolios}>
            <button type="button" aria-pressed={scope === "mine"} onClick={() => change({ scope: "mine", consultant: "" })}>{list.mine}</button>
            {seeAll ? <button type="button" aria-pressed={scope === "all"} onClick={() => change({ scope: "all" })}>{list.all}</button> : null}
          </div>
          <Link className="ux-create" href={withLang("/portal/office/portfolios/new", locale)}>+ {list.create}</Link>
        </div>
      </header>
      <div className="ux-port-tabs" role="tablist">
        {PORTFOLIO_TABS.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={!toolsOpen && tab === item} onClick={() => {
            change({ tab: item });
            if (!params.get("tab")) return;
            const next = clearListState(params.toString());
            next.delete("tab");
            const query = next.toString();
            router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
          }}>
            {list.tabs[item]} ({tabCountLabel(countOf(item))})
          </button>
        ))}
        {visibleTabs("office", role).map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={params.get("tab") === item.id} onClick={() => {
            const next = clearListState(params.toString());
            next.set("tab", item.id);
            router.replace(`${pathname}?${next.toString()}`, { scroll: false });
          }}>
            {item.label}
          </button>
        ))}
      </div>
      {toolsOpen ? <ReosPortfoliosApp mount="office" apiBase="/api/v1/portal/office/portfolios/reos" embedded onlyOwn={scope === "mine"} /> : (
      <>
      <div className="ux-port-filters">
        <label className="ux-field">
          <span className="ux-sr">{list.search}</span>
          <SearchInput value={q} placeholder={list.search} onSearch={(value) => change({ q: value })} />
        </label>
        <label className="ux-field">
          <span className="ux-sr">{list.category}</span>
          <select value={category} onChange={(event) => change({ category: event.target.value })}>
            <option value="">{list.allCategories}</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.path}</option>)}
          </select>
        </label>
        {seeAll && scope === "all" && role !== "agent" ? (
          <label className="ux-field">
            <span className="ux-sr">{list.consultant}</span>
            <select value={consultant} onChange={(event) => change({ consultant: event.target.value })}>
              <option value="">{list.allConsultants}</option>
              {advisors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        ) : null}
        <label className="ux-field">
          <span className="ux-sr">{list.price}</span>
          <select value={sort} onChange={(event) => change({ sort: event.target.value as PortfolioSort })}>
            <option value="">{list.price}</option>
            <option value="price_desc">{list.priceHigh}</option>
            <option value="price_asc">{list.priceLow}</option>
          </select>
        </label>
      </div>
      <div className="ux-card">
        {failed ? <ErrorNote message={failed} onRetry={() => setVersion((value) => value + 1)} /> : loaded === null ? <Skeleton /> : loaded.rows.length === 0 ? <EmptyState message={list.empty} /> : (
          <>
            <div className="ux-port-head">
              <span>{list.portfolioColumn}</span>
              <span>{list.priceColumn}</span>
              <span>{list.consultantColumn}</span>
              <span>{list.statusColumn}</span>
            </div>
            <ul className="ux-port-list">
              {loaded.rows.map((row) => {
                const id = String(row.id ?? portfolioTitle(row));
                const name = portfolioConsultant(row);
                const parts = name.split(/\s+/).filter(Boolean);
                const photo = localPhoto(row);
                const state = portfolioTab(row.status ?? row.state);
                const href = withLang(`/portal/office/portfolios/${id}`, locale);
                const wait = waitingBadge(row);
                return (
                  <li key={id}>
                    <div className="ux-port-main">
                      {photo ? <img alt="" src={photo} /> : <span className="ux-port-swatch" style={{ background: portfolioSwatch(id) }} />}
                      <div>
                        <Link href={href}>{portfolioTitle(row)}</Link>
                        <small className="ux-port-meta">{[portfolioCode(row), portfolioPlace(row)].filter(Boolean).join(" · ")}</small>
                      </div>
                    </div>
                    <div className="ux-port-price">{money(row, locale, list.priceMonth)}</div>
                    <div className="ux-port-person">
                      {name ? <span className="ux-port-avatar">{initials(parts[0] ?? "", parts[1] ?? "")}</span> : null}
                      <span>{name}</span>
                    </div>
                    <div className="ux-port-status">
                      <span className="ux-port-pill" data-tab={state ?? "all"}>{state ? list.tabs[state] : String(row.status ?? "")}</span>
                      {awaitsRenewalApproval(row) ? <Link className="ux-port-pill" data-tab="pending" href={href}>{list.tabs.pending}</Link> : null}
                      {wait ? <Link className="ux-port-pill" data-tab="waiting" href={href}>{wait}</Link> : null}
                      <CloneDraftButton portfolioId={id} />
                      {exemptListBadge(row) ? <span className="ux-port-pill" data-publish-badge="exempt">Muaf</span> : null}
                      {showApprovalActions(role, row) ? (
                        <div className="ux-port-actions">
                          <button className="ux-port-approve" type="button" disabled={busy} onClick={() => approveRow(id)}>{list.approve}</button>
                          <button className="ux-port-revise" type="button" disabled={busy} onClick={() => openRevision(id)}>{list.requestRevision}</button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {loaded && loaded.rows.length > 0 ? <ListPager pager={loaded.pager} pageSize={PORTFOLIO_PAGE_SIZE} onPage={openPage} /> : null}
      <Sheet open={revisionFor !== null} title={list.revisionTitle} onClose={() => setRevisionFor(null)}>
        <form onSubmit={sendRevision}>
          <label className="ux-field">
            <span>{list.note}</span>
            <textarea value={note} rows={4} aria-invalid={noteError} onChange={(event) => { setNote(event.target.value); setNoteError(false); }} />
            {noteError ? <small className="ux-field-error">{list.noteRequired}</small> : null}
          </label>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => setRevisionFor(null)}>{list.cancel}</button>
            <button className="ux-port-approve" type="submit" disabled={busy}>{list.send}</button>
          </div>
        </form>
      </Sheet>
      </>
      )}
    </section>
  );
}

function money(row: PortfolioRow, locale: Locale, suffix: string): string {
  const amount = portfolioPrice(row);
  if (amount == null) return "";
  const formatted = new Intl.NumberFormat(locale === "en" ? "en-GB" : locale === "de" ? "de-DE" : "tr-TR", {
    style: "currency",
    currency: rowCurrency(row),
    maximumFractionDigits: 0,
  }).format(amount);
  return portfolioRent(row) ? `${formatted}${suffix}` : formatted;
}

function rowCurrency(row: PortfolioRow): string {
  return typeof row.currency === "string" && /^[A-Z]{3}$/.test(row.currency) ? row.currency : "TRY";
}

function localPhoto(row: PortfolioRow): string {
  const photo = row.photo ?? row.thumbnail ?? row.image;
  return typeof photo === "string" && photo.startsWith("/") ? photo : "";
}
