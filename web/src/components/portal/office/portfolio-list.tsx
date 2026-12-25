"use client";

import { BriefcaseBusiness, FileSearch, LayoutList, Map as MapIcon, Plus, SlidersHorizontal, SquareKanban, Wrench } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common";
import { roleOf } from "@/components/portal/office/access";
import { useOfficeAdvisors } from "@/components/portal/office/advisors";
import { OfficeError, officeCall, rows } from "@/components/portal/office/api";
import { Lightbox } from "@/components/portal/office/portfolio-detail/gallery";
import { Skeleton, useOffice } from "@/components/portal/office/ui";
import { portfolioMedia } from "@/components/portal/office/watermark";
import { useData } from "@/components/portal/office/work-shared";
import { createdPortfolioId, isScreenTab, visibleTabs } from "@/components/portal/reos-portfolios/logic";
import { ReosPortfoliosApp } from "@/components/portal/reos-portfolios/ReosPortfoliosApp";
import { Button, ButtonLink, EmptyState, Menu, PageHeader, Pagination } from "@/components/portal/ui";
import { fill, PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { categoryTree, flatCategories } from "@/lib/demand-wizard";
import { listingButton, listingErrorMessage, listingSuccessMessage, listingView } from "@/lib/listing-publish";
import { cardPhotos, portfolioStage, type CardViewer } from "@/lib/portfolio-card";
import { readShowcaseUrl } from "@/lib/portfolio-extras-p7";
import {
  activeFilterCount,
  approvePortfolioPath,
  canSeeAllPortfolios,
  clearListState,
  EMPTY_FILTERS,
  listRange,
  portfolioCountPaths,
  portfolioCounts,
  portfolioPagePath,
  readListState,
  readPortfolioPager,
  tabCountLabel,
  writeListState,
  PORTFOLIO_PAGE_SIZE,
  PORTFOLIO_VIEWS,
  portfolioTitle,
  type PortfolioListState,
  type PortfolioPager,
  type PortfolioRow,
  type PortfolioStage,
  type PortfolioTab,
} from "@/lib/portfolio-list";
import { withLang } from "@/lib/portal-ux";

import { PortfolioBoard } from "./portfolio-list-parts/board";
import { PortfolioCard, type CardAction, type CardHandlers } from "./portfolio-list-parts/card";
import { CallerModal, ConfirmModal, MatchesModal, MissingModal, ReassignModal, RevisionModal, ShareModal } from "./portfolio-list-parts/dialogs";
import { ActiveFilters, FilterPanel, rangeText, SortSelect, useAttributeFilters } from "./portfolio-list-parts/filters";
import { PortfolioMap } from "./portfolio-list-parts/map";
import styles from "./portfolio-list-parts/portfolio-list.module.css";

type LoadedPage = { rows: PortfolioRow[]; pager: PortfolioPager };

type Open = { kind: "photos" | "missing" | "caller" | "matches" | "reassign" | "revision" | "clone" | "listing" | "prospect"; row: PortfolioRow } | { kind: "share"; row: PortfolioRow; url: string };

const STAGE_TABS: readonly PortfolioTab[] = ["all", "draft", "active", "closed"];
const ATTENTION_TABS: readonly PortfolioTab[] = ["pending", "waiting", "revision"];
const VIEW_ICONS = { list: LayoutList, board: SquareKanban, map: MapIcon } as const;
const PANEL_ID = "portfolio-filters";

/** The board needs three columns; narrow screens show the list instead. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 719px)");
    const read = () => setNarrow(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return narrow;
}

export function PortfolioList() {
  const { officeId, office, locale, notice, userId, isSuperAdmin } = useOffice();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const toolsOpen = isScreenTab(params.get("tab"));
  const copy = PORTFOLIO_LIST_COPY[locale];
  const base = PORTAL_UX_COPY[locale].listings;
  const role = roleOf(office);
  const seeAll = canSeeAllPortfolios(role, office);
  const [saved, setSaved] = useState<PortfolioListState>(() => readListState(typeof window === "undefined" ? "" : window.location.search, true));
  const state = useMemo<PortfolioListState>(() => (seeAll ? saved : { ...saved, scope: "mine", consultant: "" }), [saved, seeAll]);
  const { scope, tab, category, consultant, q, sort, type, priceMin, priceMax, attrs } = state;
  const narrow = useNarrow();
  const view = state.view === "board" && narrow ? "list" : state.view;
  const [loaded, setLoaded] = useState<LoadedPage | null>(null);
  const [failed, setFailed] = useState("");
  const [counts, setCounts] = useState<Partial<Record<PortfolioTab, number>>>({});
  const [version, setVersion] = useState(0);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const [photo, setPhoto] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const top = useRef<HTMLElement>(null);
  const listOffice = useRef(officeId);
  const { advisors } = useOfficeAdvisors(officeId ?? 0);
  const tree = useData("categories/tree");
  const categories = useMemo(() => flatCategories(categoryTree(tree.data)), [tree.data]);
  const attributes = useAttributeFilters(category, type, officeId);
  const people = seeAll && scope === "all" && role !== "agent" ? advisors : null;
  const active = activeFilterCount(state);
  const path = portfolioPagePath(state, userId);
  const listing = !toolsOpen && view === "list";
  const reload = () => setVersion((value) => value + 1);

  /** Any change other than the page itself starts again from the first page. */
  function change(patch: Partial<PortfolioListState>) {
    setSaved((current) => ({ ...current, page: 1, ...patch }));
  }

  const clearFilters = () => change(EMPTY_FILTERS);

  useEffect(() => {
    if (listOffice.current === officeId) return;
    listOffice.current = officeId;
    setSaved((current) => ({ ...current, page: 1, category: "", consultant: "", attrs: {} }));
  }, [officeId]);

  useEffect(() => {
    if (toolsOpen) return;
    const query = writeListState(window.location.search, state);
    if (query === new URLSearchParams(window.location.search).toString()) return;
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }, [state, toolsOpen]);

  useEffect(() => {
    if (!listing) return;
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
        if (!cancelled) setFailed(error.message || base.loadFailed);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version, listing, state.page, base.loadFailed]);

  const wantsCounts = !toolsOpen && view !== "board";
  useEffect(() => {
    if (!wantsCounts) return;
    let cancelled = false;
    setCounts({});
    const requests = portfolioCountPaths({ scope, q, category, consultant, type, priceMin, priceMax, attrs }, userId);
    Promise.all(requests.map((item) => officeCall(item.path, officeId)
      .then((payload) => [{ tab: item.tab, payload: payload as unknown }])
      .catch(() => [])))
      .then((answers) => {
        if (!cancelled) setCounts(portfolioCounts(answers.flat()));
      });
    return () => {
      cancelled = true;
    };
  }, [scope, q, category, consultant, type, priceMin, priceMax, attrs, userId, officeId, version, wantsCounts]);

  function openPage(page: number) {
    change({ page });
    top.current?.scrollIntoView({ block: "start" });
  }

  function countOf(item: PortfolioTab): number | undefined {
    return listing && item === tab && loaded?.pager.total != null ? loaded.pager.total : counts[item];
  }

  function openTool(id: string | null) {
    const next = clearListState(params.toString());
    next.delete("tab");
    if (id) next.set("tab", id);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const failure = (error: unknown) => notice(`Hata: ${error instanceof Error && error.message ? error.message : copy.failed}`);

  async function run(job: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } catch (error) {
      failure(error);
    } finally {
      setBusy(false);
    }
  }

  const idOf = (row: PortfolioRow) => String(row.id ?? "");
  const post = (action: string) => officeCall(action, officeId, { method: "POST", body: {} });

  function onAction(action: CardAction, row: PortfolioRow) {
    if (action === "approve") {
      void run(async () => {
        try {
          await post(approvePortfolioPath(idOf(row)));
          notice(base.approved);
        } finally {
          reload();
        }
      });
      return;
    }
    if (action === "share") {
      void run(async () => {
        const found = readShowcaseUrl(await post(`portfolios/${idOf(row)}/generate-showcase-link`));
        if (!found) throw new Error(copy.shareFailed);
        setOpen({ kind: "share", row, url: found.startsWith("/") ? window.location.origin + found : found });
      });
      return;
    }
    if (action === "photos") setPhoto(0);
    setOpen({ kind: action, row });
  }

  /** Aktif and Kapatıldı have their own forms with required papers, so the card opens them instead of changing the status. */
  function onStage(row: PortfolioRow, stage: PortfolioStage) {
    if (portfolioStage(row) === stage) return;
    if (stage === "prospect") {
      setOpen({ kind: "prospect", row });
      return;
    }
    router.push(withLang(`/portal/office/portfolios/${idOf(row)}`, locale) + (stage === "active" ? "#portfolio-publish" : "#detay-yonetim"));
  }

  function confirmOpen() {
    if (!open) return;
    const { kind, row } = open;
    void run(async () => {
      if (kind === "prospect") {
        await officeCall(`portfolios/${idOf(row)}/status`, officeId, { method: "POST", body: { status: "prospect" } });
        notice(copy.stageSaved);
      } else if (kind === "clone") {
        const id = createdPortfolioId(await post(`portfolios/${idOf(row)}/clone-as-draft`));
        notice(copy.cloned);
        if (id) router.push(withLang(`/portal/office/portfolios/${id}`, locale));
      } else if (kind === "listing") {
        const button = listingButton(listingView(row));
        try {
          notice(listingSuccessMessage(await post(`portfolios/${idOf(row)}/${button.action}`), button.action));
        } catch (error) {
          throw error instanceof OfficeError ? new Error(listingErrorMessage({ message: error.message, errors: error.fields })) : error;
        }
      }
      setOpen(null);
      reload();
    });
  }

  const viewer: CardViewer = { role, userId, isSuperAdmin, officeId, canVerifyClosings: office?.can_verify_closings === true };
  const handlers: CardHandlers = { viewer, locale, now, busy, onAction, onStage };
  const createHref = withLang("/portal/office/portfolios/new", locale);
  const chip = (item: PortfolioTab) => (
    <button key={item} type="button" className={styles.stage} aria-pressed={tab === item} data-tab={item} onClick={() => change({ tab: item })}>
      {item === "all" ? copy.allListings : base.tabs[item]}
      <span className={styles.count}>{tabCountLabel(countOf(item))}</span>
    </button>
  );
  const tools = visibleTabs("office", role).map((item) => ({ id: item.id, label: item.label, current: params.get("tab") === item.id, onSelect: () => openTool(item.id) }));
  const close = () => setOpen(null);
  const dialog = open ? { row: open.row, onClose: close, onSaved: reload } : null;
  const web = open ? listingView(open.row) : "off";
  const asks: Partial<Record<Open["kind"], { title: string; body: string; confirm: string }>> = open ? {
    prospect: { title: copy.toProspect, body: fill(copy.toProspectAsk, { title: portfolioTitle(open.row) }), confirm: copy.confirm },
    clone: { title: copy.clone, body: copy.cloneAsk, confirm: copy.confirm },
    listing: {
      title: web === "live" ? copy.unpublish : web === "pending" ? copy.withdraw : copy.publish,
      body: fill(web === "live" ? copy.unpublishAsk : web === "pending" ? copy.withdrawAsk : copy.publishAsk, { title: portfolioTitle(open.row) }),
      confirm: copy.confirm,
    },
  } : {};
  const ask = open ? asks[open.kind] : undefined;

  return (
    <section ref={top} className={`ux-screen ux-listings ${styles.page}`} data-ready={loaded || (!listing && !toolsOpen) ? "listings" : undefined}>
      <PageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        icon={<BriefcaseBusiness size={28} />}
        actions={<Menu label={copy.tools} icon={<Wrench size={16} aria-hidden="true" />} items={tools} />}
      />
      <div className={styles.toolbar}>
        <div className={styles.segment} role="group" aria-label={copy.scope}>
          <button type="button" aria-pressed={scope === "mine"} onClick={() => change({ scope: "mine", consultant: "" })}>{base.mine}</button>
          {seeAll ? <button type="button" aria-pressed={scope === "all"} onClick={() => change({ scope: "all" })}>{base.all}</button> : null}
        </div>
        {toolsOpen ? null : (
          <>
            <div className={styles.segment} role="group" aria-label={copy.view}>
              {PORTFOLIO_VIEWS.map((item) => {
                const Icon = VIEW_ICONS[item];
                return <button key={item} type="button" className={item === "board" ? styles.boardOnly : undefined} aria-pressed={view === item} onClick={() => change({ view: item })}><Icon size={16} aria-hidden="true" />{copy.views[item]}</button>;
              })}
            </div>
            <div className={styles.toolbarEnd}>
              <Button variant={panel ? "primary" : "secondary"} size="sm" leftIcon={<SlidersHorizontal size={16} aria-hidden="true" />} aria-expanded={panel} aria-controls={PANEL_ID} onClick={() => setPanel(!panel)}>{copy.filter}{active > 0 ? ` (${active})` : ""}</Button>
              {view === "map" ? null : <SortSelect className={styles.sort} sort={sort} locale={locale} onSort={(next) => change({ sort: next })} />}
            </div>
          </>
        )}
      </div>
      {toolsOpen ? (
        <>
          <div><Button variant="ghost" size="sm" onClick={() => openTool(null)}>{copy.backToList}</Button></div>
          <ReosPortfoliosApp mount="office" apiBase="/api/v1/portal/office/portfolios/reos" embedded onlyOwn={scope === "mine"} />
        </>
      ) : (
        <>
          {view === "board" ? null : (
            <div className={styles.rowsOfChips}>
              <div className={styles.stageRow} role="group" aria-label={copy.stages}>{STAGE_TABS.map(chip)}</div>
              <div className={styles.stageRow} role="group" aria-label={copy.attention} data-kind="attention">{ATTENTION_TABS.map(chip)}</div>
            </div>
          )}
          {panel ? <FilterPanel id={PANEL_ID} state={state} change={change} locale={locale} categories={categories} advisors={people} attributes={attributes} active={active} onClear={clearFilters} /> : null}
          <ActiveFilters state={state} change={change} locale={locale} categories={categories} advisors={people} attributes={attributes} onClear={clearFilters} />
          <ButtonLink href={createHref} fullWidth leftIcon={<Plus size={18} aria-hidden="true" />}>{copy.create}</ButtonLink>
          {view === "board" ? <PortfolioBoard state={state} officeId={officeId} version={version} handlers={handlers} /> : null}
          {view === "map" ? <PortfolioMap state={state} officeId={officeId} version={version} handlers={handlers} /> : null}
          {view !== "list" ? null : failed ? <ErrorNote message={failed} onRetry={reload} /> : loaded === null ? <Skeleton /> : loaded.rows.length === 0 ? (
            <EmptyState
              bordered
              icon={<FileSearch size={40} />}
              title={copy.emptyTitle}
              description={active > 0 ? copy.emptyFiltered : copy.emptyPlain}
              action={active > 0 ? <Button variant="secondary" onClick={clearFilters}>{copy.clearAll}</Button> : tab !== "all" ? <Button variant="secondary" onClick={() => change({ tab: "all" })}>{copy.allListings}</Button> : null}
            />
          ) : (
            <>
              <p className={styles.total} aria-live="polite">{rangeText(locale, listRange(loaded.pager, PORTFOLIO_PAGE_SIZE))}</p>
              <ul className={styles.list}>
                {loaded.rows.map((row) => <li key={String(row.id ?? portfolioTitle(row))}><PortfolioCard row={row} handlers={handlers} /></li>)}
              </ul>
              {loaded.pager.lastPage > 1 ? <Pagination numbers page={loaded.pager.page} pages={loaded.pager.lastPage} onPage={openPage} /> : null}
            </>
          )}
        </>
      )}
      {open && ask ? <ConfirmModal {...ask} busy={busy} onConfirm={confirmOpen} onClose={close} /> : null}
      {dialog && open?.kind === "missing" ? <MissingModal {...dialog} /> : null}
      {dialog && open?.kind === "caller" ? <CallerModal {...dialog} /> : null}
      {dialog && open?.kind === "matches" ? <MatchesModal {...dialog} /> : null}
      {dialog && open?.kind === "reassign" ? <ReassignModal {...dialog} /> : null}
      {dialog && open?.kind === "revision" ? <RevisionModal {...dialog} /> : null}
      {open?.kind === "share" ? <ShareModal row={open.row} url={open.url} onClose={close} /> : null}
      {open?.kind === "photos" ? <Lightbox items={cardPhotos(portfolioMedia(open.row))} index={photo} onIndex={setPhoto} onClose={close} /> : null}
    </section>
  );
}
