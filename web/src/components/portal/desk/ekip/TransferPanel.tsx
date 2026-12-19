"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common";

import { hqCall, readOffices, type OfficeOption } from "./api";
import styles from "./ekip.module.css";
import {
  actionErrorMessage,
  allSelected,
  isPortfolioChecked,
  nextTeamPage,
  selectionCount,
  selectionIsFull,
  teamListParams,
  toggleAll,
  togglePortfolio,
  transferKey,
  transferPortfolioIds,
  transferReady,
  type PageMeta,
  type PortfolioSelection,
} from "./logic";
import { personName, readUsers, type TeamUser } from "./model";

type PortfolioRow = { id: number; title: string };

const EMPTY_META: PageMeta = { current_page: 1, per_page: 50, total_items: 0, total_pages: 0 };

function portfolioUrl(officeId: string, fromUserId: string, page: number): string {
  const params = new URLSearchParams({
    from_user_id: fromUserId,
    page: String(page),
    per_page: "50",
  });
  return `/api/v1/portal/hq/offices/${officeId}/portfolio-transfer/portfolios?${params.toString()}`;
}

function readPortfolios(value: unknown): PortfolioRow[] {
  if (!Array.isArray(value)) return [];
  const rows: PortfolioRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "number" ? record.id : typeof record.id === "string" ? Number(record.id) : Number.NaN;
    if (!Number.isFinite(id) || id < 1) continue;
    rows.push({ id: Math.floor(id), title: typeof record.title === "string" ? record.title : "" });
  }
  return rows;
}

export function TransferPanel() {
  const search = useSearchParams();
  const seedOffice = search.get("office_id") ?? "";
  const seedFrom = search.get("from_user_id") ?? "";
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [officeId, setOfficeId] = useState(seedOffice);
  const [fromUserId, setFromUserId] = useState(seedFrom);
  const [toUserId, setToUserId] = useState("");
  const [people, setPeople] = useState<TeamUser[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioRow[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [listLoaded, setListLoaded] = useState(false);
  const [loadedFor, setLoadedFor] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selection, setSelection] = useState<PortfolioSelection>(allSelected());
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const allRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    hqCall<unknown[]>("/api/v1/portal/desk/offices").then((result) => {
      if (result.ok) setOffices(readOffices(result.data));
    });
  }, []);

  useEffect(() => {
    setOfficeId(seedOffice);
    setFromUserId(seedFrom);
    setToUserId("");
    setNotice("");
  }, [seedOffice, seedFrom]);

  useEffect(() => {
    setSelection(allSelected());
    setQ("");
    setAppliedQ("");
  }, [officeId, fromUserId]);

  useEffect(() => {
    if (!officeId) {
      setPeople([]);
      return;
    }
    let cancelled = false;
    setPeople([]);
    setError("");
    async function loadMembers() {
      const collected: TeamUser[] = [];
      let page = 1;
      while (!cancelled) {
        const params = teamListParams({ office_id: officeId, status: "active", page });
        const result = await hqCall<unknown[]>(`/api/v1/portal/hq/users?${params.toString()}`);
        if (cancelled) return;
        if (!result.ok) {
          setPeople([]);
          setError(actionErrorMessage(result.errors, result.message) || "Kullanıcılar alınamadı. Yeniden deneyin.");
          return;
        }
        const batch = readUsers(result.data);
        collected.push(...batch);
        const next = nextTeamPage(result.meta, batch.length);
        if (next === null || next <= page) {
          setPeople(collected);
          setError("");
          return;
        }
        page = next;
      }
    }
    void loadMembers();
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  useEffect(() => {
    if (!officeId || !fromUserId) {
      setPortfolios([]);
      setMeta(EMPTY_META);
      setNextPage(null);
      setListLoaded(false);
      setLoadedFor("");
      return;
    }
    const scope = `${officeId}|${fromUserId}`;
    let cancelled = false;
    setListLoaded(false);
    setLoadedFor("");
    setPortfolios([]);
    setMeta(EMPTY_META);
    setNextPage(null);
    async function loadFirst() {
      const result = await hqCall<unknown[]>(portfolioUrl(officeId, fromUserId, 1));
      if (cancelled) return;
      if (!result.ok) {
        setError(actionErrorMessage(result.errors, result.message) || "Portföyler alınamadı. Yeniden deneyin.");
        return;
      }
      const batch = readPortfolios(result.data);
      setPortfolios(batch);
      setMeta(result.meta);
      setNextPage(nextTeamPage(result.meta, batch.length));
      setLoadedFor(scope);
      setListLoaded(true);
      setError("");
    }
    void loadFirst();
    return () => {
      cancelled = true;
    };
  }, [officeId, fromUserId, reloadKey]);

  const listScope = officeId && fromUserId ? `${officeId}|${fromUserId}` : "";
  const listReady = listLoaded && loadedFor === listScope;
  const total = meta.total_items > 0 ? meta.total_items : portfolios.length;
  const count = listReady ? selectionCount(selection, total) : 0;
  const full = selectionIsFull(selection);
  const partial = listReady && !full && count > 0;
  const needle = appliedQ.trim().toLocaleLowerCase("tr");
  const visible = needle === "" ? portfolios : portfolios.filter((row) => row.title.toLocaleLowerCase("tr").includes(needle));

  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = partial;
  }, [partial, full, portfolios.length]);

  const ready = transferReady({
    officeId,
    fromUserId,
    toUserId,
    previewLoaded: listReady,
    previewKey: listReady ? transferKey(officeId, fromUserId, toUserId) : "",
    selectedCount: count,
  });

  async function loadMore() {
    if (nextPage === null || loadingMore || busy || !officeId || !fromUserId) return;
    const page = nextPage;
    setLoadingMore(true);
    const result = await hqCall<unknown[]>(portfolioUrl(officeId, fromUserId, page));
    setLoadingMore(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message) || "Portföyler alınamadı. Yeniden deneyin.");
      return;
    }
    const batch = readPortfolios(result.data);
    setPortfolios((current) => [...current, ...batch]);
    setMeta(result.meta);
    const following = nextTeamPage(result.meta, batch.length);
    setNextPage(following !== null && following > page ? following : null);
    setError("");
  }

  async function remainingIds(): Promise<number[] | null> {
    const ids = portfolios.map((row) => row.id);
    let page = nextPage;
    let guard = 0;
    while (page !== null && guard < 100) {
      guard += 1;
      const result = await hqCall<unknown[]>(portfolioUrl(officeId, fromUserId, page));
      if (!result.ok) {
        setError(actionErrorMessage(result.errors, result.message) || "Portföyler alınamadı. Yeniden deneyin.");
        return null;
      }
      const batch = readPortfolios(result.data);
      for (const row of batch) ids.push(row.id);
      const following = nextTeamPage(result.meta, batch.length);
      page = following !== null && following > page ? following : null;
    }
    return ids;
  }

  async function save() {
    if (!ready || busy) return;
    setBusy(true);
    const allIds = selection.all && selection.excluded.length > 0 ? await remainingIds() : undefined;
    if (selection.all && selection.excluded.length > 0 && allIds == null) {
      setBusy(false);
      setNotice("");
      return;
    }
    const ids = transferPortfolioIds(selection, allIds ?? undefined);
    if (ids !== null && ids.length === 0) {
      setBusy(false);
      setError("En az bir portföy seçin.");
      setNotice("");
      return;
    }
    const body: { from_user_id: number; to_user_id: number; portfolio_ids?: number[] } = {
      from_user_id: Number(fromUserId),
      to_user_id: Number(toUserId),
    };
    if (ids !== null) body.portfolio_ids = ids;
    const result = await hqCall<{ moved?: number }>(`/api/v1/portal/hq/offices/${officeId}/portfolio-transfer`, {
      method: "POST",
      body,
    });
    setBusy(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message));
      setNotice("");
      return;
    }
    const reported = Number(result.data?.moved);
    const moved = Number.isFinite(reported) ? reported : count;
    setNotice(`${moved} portföy aktarıldı`);
    setError("");
    setSelection(allSelected());
    setQ("");
    setAppliedQ("");
    setReloadKey((current) => current + 1);
  }

  const targets = people.filter((person) => String(person.user_id) !== fromUserId);

  return (
    <section className="glass-card" aria-label="Toplu Portföy Aktarımı">
      {error ? <ErrorNote message={error} /> : null}
      {notice ? <p className="glass-notice">{notice}</p> : null}
      <div className="glass-fields">
        <label>
          Ofis
          <select value={officeId} onChange={(event) => { setOfficeId(event.target.value); setFromUserId(""); setToUserId(""); setNotice(""); }}>
            <option value="">Seçin</option>
            {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
          </select>
        </label>
        <label>
          Eski Portföy Sahibi
          <select value={fromUserId} onChange={(event) => { setFromUserId(event.target.value); setNotice(""); }}>
            <option value="">Seçin</option>
            {people.map((person) => <option key={person.user_id} value={person.user_id}>{personName(person)}</option>)}
          </select>
        </label>
        <label>
          Yeni Portföy Sahibi
          <select value={toUserId} onChange={(event) => { setToUserId(event.target.value); setNotice(""); }}>
            <option value="">Seçin</option>
            {targets.map((person) => <option key={person.user_id} value={person.user_id}>{personName(person)}</option>)}
          </select>
        </label>
      </div>
      {listReady ? (
        <div>
          <div className="glass-fields">
            <label>
              Ara
              <input
                value={q}
                aria-label="Portföy ara"
                onChange={(event) => {
                  const value = event.target.value;
                  setQ(value);
                  if (value.trim() === "") setAppliedQ("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    setAppliedQ(q.trim());
                  }
                }}
              />
            </label>
          </div>
          <label className={`${styles.portfolioRow} ${styles.tap}`}>
            <input
              ref={allRef}
              type="checkbox"
              checked={full}
              onChange={() => setSelection((current) => toggleAll(current))}
            />
            Tümünü seç
          </label>
          <div className={styles.portfolioList}>
            {visible.map((row) => (
              <label key={row.id} className={`${styles.portfolioRow} ${styles.tap}`}>
                <input
                  type="checkbox"
                  checked={isPortfolioChecked(selection, row.id)}
                  onChange={() => setSelection((current) => togglePortfolio(current, row.id))}
                />
                {row.title}
              </label>
            ))}
          </div>
          {nextPage !== null ? (
            <button className={`glass-btn ${styles.tap}`} type="button" disabled={loadingMore || busy} onClick={() => void loadMore()}>
              Daha fazla göster
            </button>
          ) : null}
          <p>{count} portföy aktarılacak</p>
        </div>
      ) : null}
      <button className={`glass-btn ${styles.tap}`} type="button" disabled={!ready || busy} onClick={() => void save()}>Kaydet</button>
    </section>
  );
}
