"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { DeskPortfolios } from "@/components/portal/desk/hq-pages";
import { DeskDenied } from "@/components/portal/desk/panel";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";
import {
  IMPORT_REVIEW_RULE_NOTE,
  importReviewBatchMessage,
  importReviewOneMessage,
  importReviewListQuery,
  mapImportReviewRows,
  readImportReviewCounts,
  type ImportReviewCounts,
  type ImportReviewFilter,
  type ImportReviewKind,
  type ImportReviewRow,
} from "@/lib/import-review";

const PER_PAGE = 20;

type DeskPagination = {
  current_page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
};

type OfficeOption = { id: number; name: string };

type JsonBody = {
  message?: unknown;
  data?: unknown;
  pagination?: unknown;
  counts?: unknown;
};

const REVIEW_TABS: Array<{ review: ImportReviewFilter; label: string; count: keyof ImportReviewCounts | null }> = [
  { review: "pending", label: "Bekleyen", count: "pending" },
  { review: "reviewed", label: "İncelenen", count: "reviewed" },
  { review: "all", label: "Tümü", count: null },
];

const EMPTY_PAGE: DeskPagination = {
  current_page: 1,
  per_page: PER_PAGE,
  total_items: 0,
  total_pages: 0,
};

export function DeskPortfolioScreen({ readOnly = false }: { readOnly?: boolean }) {
  const [tab, setTab] = useState<"portfolios" | "import">("portfolios");
  return (
    <div data-screen="desk-portfoy-tabs">
      <nav className="glass-lang-row" aria-label="Portföyler">
        <button
          className="glass-btn-lite"
          type="button"
          aria-current={tab === "portfolios" ? "page" : undefined}
          onClick={() => setTab("portfolios")}
        >
          Portföyler
        </button>
        <button
          className="glass-btn-lite"
          type="button"
          aria-current={tab === "import" ? "page" : undefined}
          onClick={() => setTab("import")}
        >
          İnceleme bekleyenler
        </button>
      </nav>
      {tab === "portfolios" ? <DeskPortfolios readOnly={readOnly} /> : <ImportReview />}
    </div>
  );
}

export function ImportReview() {
  const toast = useToast();
  const search = usePagedSearch();
  const [officeId, setOfficeId] = useState("");
  const [review, setReview] = useState<ImportReviewFilter>("pending");
  const [kind, setKind] = useState<ImportReviewKind>("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [acting, setActing] = useState(false);
  const offices = useOfficeOptions();
  const url = `/api/v1/portal/desk/portfolios/import-reviews?${importReviewListQuery({
    page: search.page,
    perPage: PER_PAGE,
    q: search.q,
    officeId,
    review,
    kind,
  })}`;
  const list = useImportReviewPage(url);
  useClampPage(search.page, list.pagination, search.setPage);

  const rows = list.rows ?? [];
  const pageIds = rows.map((row) => row.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const someChecked = selected.length > 0 && !allChecked;

  useEffect(() => {
    setSelected([]);
  }, [url]);

  async function runBatch(dryRun: boolean) {
    if (selected.length === 0) return;
    setActing(true);
    try {
      const response = await postJson("/api/v1/portal/desk/portfolios/import-review-batch", {
        ids: selected,
        dry_run: dryRun,
      });
      if (!response.ok) {
        toast(response.message, "error");
        return;
      }
      toast(importReviewOneMessage(response.data));
      if (!dryRun) {
        setSelected([]);
        list.reload();
      }
    } catch {
      toast("İşlem tamamlanamadı.", "error");
    } finally {
      setActing(false);
    }
  }

  async function reviewOne(id: number) {
    setActing(true);
    try {
      const response = await postJson(`/api/v1/portal/desk/portfolios/${id}/import-review`, {});
      if (!response.ok) {
        toast(response.message, "error");
        return;
      }
      toast(importReviewBatchMessage(response.data) || "İnceleme kaydedildi.");
      setSelected((current) => current.filter((item) => item !== id));
      list.reload();
    } catch {
      toast("İşlem tamamlanamadı.", "error");
    } finally {
      setActing(false);
    }
  }

  if (list.denied) return <DeskDenied />;

  return (
    <section className="glass-card" data-screen="desk-import-review" aria-busy={list.loading}>
      <h2>İnceleme bekleyenler</h2>
      <p
        className="glass-muted"
        data-import-review-rule
        style={{ margin: "4px 0 12px", maxWidth: "100%", overflowWrap: "anywhere", wordBreak: "break-word", whiteSpace: "normal", lineHeight: 1.45 }}
      >
        {IMPORT_REVIEW_RULE_NOTE}
      </p>
      <nav className="glass-lang-row" aria-label="İnceleme durumu">
        {REVIEW_TABS.map((tab) => (
          <button
            key={tab.review}
            className="glass-btn-lite"
            type="button"
            aria-current={review === tab.review ? "page" : undefined}
            onClick={() => {
              setReview(tab.review);
              search.setPage(1);
            }}
          >
            {tab.label}
            {tab.count && list.counts ? ` ${list.counts[tab.count]}` : ""}
          </button>
        ))}
      </nav>
      <div className="glass-fields">
        <label>
          Ara
          <input
            type="search"
            value={search.draft}
            placeholder="Başlık"
            enterKeyHint="search"
            onChange={(event) => search.setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              search.commit();
            }}
          />
        </label>
        <label>
          Tür
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as ImportReviewKind);
              search.setPage(1);
            }}
          >
            <option value="all">Tümü</option>
            <option value="imported">İçe aktarılan</option>
            <option value="exempt">Eski muaf kayıt</option>
            <option value="declared_exempt">Muafiyet beyanı</option>
          </select>
        </label>
        <label>
          Ofis
          <select
            value={officeId}
            onChange={(event) => {
              setOfficeId(event.target.value);
              search.setPage(1);
            }}
          >
            <option value="">Tüm ofisler</option>
            {offices.map((office) => (
              <option key={office.id} value={String(office.id)}>{office.name}</option>
            ))}
          </select>
        </label>
      </div>
      {rows.length > 0 && !list.error ? (
        <div className="glass-bulk">
          <label className="glass-check">
            <input
              type="checkbox"
              checked={allChecked}
              ref={(node) => {
                if (node) node.indeterminate = someChecked;
              }}
              disabled={acting}
              aria-label="Sayfayı seç"
              onChange={(event) => setSelected(event.target.checked ? pageIds : [])}
            />
            <span>Sayfayı seç</span>
          </label>
          <button className="glass-btn-lite" type="button" disabled={acting || selected.length === 0} onClick={() => { void runBatch(false); }}>
            Seçilenleri incele ve aç
          </button>
          <button className="glass-btn-lite" type="button" disabled={acting || selected.length === 0} onClick={() => { void runBatch(true); }}>
            Önizle (kuru çalışma)
          </button>
        </div>
      ) : null}
      <ReviewRows
        rows={list.rows}
        error={list.error}
        loading={list.loading}
        render={(row) => (
          <div key={row.id} className="glass-item">
            <label className="glass-check">
              <input
                type="checkbox"
                checked={selected.includes(row.id)}
                disabled={acting}
                aria-label={`${row.title} seç`}
                onChange={() => {
                  setSelected((current) => (current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id]));
                }}
              />
            </label>
            <p>
              <strong>{row.title}</strong>
              <span className="glass-muted"> · {row.officeName}</span>
            </p>
            <span className="glass-muted">{row.importKey} · {row.batchId}</span>
            <span data-label="Tür"><span className="glass-muted">Tür</span> {row.kindLabel}</span>
            {row.checkLabels.length > 0 ? (
              <span className="glass-muted" data-label="Kontroller">{row.checkLabels.join(" · ")}</span>
            ) : null}
            <span>{row.listedLabel}</span>
            <span>
              {row.decisionLabel}
              {row.reasonLabels.length > 0 ? ` · ${row.reasonLabels.join(", ")}` : ""}
            </span>
            <span className="glass-pill">{row.reviewLabel}</span>
            <div className="glass-fields">
              <button className="glass-btn-lite" type="button" disabled={acting} onClick={() => { void reviewOne(row.id); }}>
                İncele
              </button>
            </div>
          </div>
        )}
      />
      {list.rows && list.pagination && !list.error ? (
        <ReviewPager pagination={list.pagination} onPage={search.setPage} />
      ) : null}
    </section>
  );
}

function ReviewPager({
  pagination,
  onPage,
}: {
  pagination: DeskPagination;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(pagination.total_pages, 1);
  const current = pagination.current_page > 0 ? pagination.current_page : 1;
  return (
    <nav className="glass-pager" aria-label="Sayfalama">
      <button className="glass-btn-lite" type="button" disabled={current <= 1} onClick={() => onPage(current - 1)}>
        Önceki
      </button>
      <span>Sayfa {current} / {pages}</span>
      <button
        className="glass-btn-lite"
        type="button"
        disabled={pagination.total_pages < 1 || current >= pagination.total_pages}
        onClick={() => onPage(current + 1)}
      >
        Sonraki
      </button>
    </nav>
  );
}

function ReviewRows({
  rows,
  error,
  loading,
  render,
}: {
  rows: ImportReviewRow[] | null;
  error: string | null;
  loading: boolean;
  render: (row: ImportReviewRow) => ReactNode;
}) {
  if (rows === null || (loading && error === null && rows.length === 0)) return <Skeleton />;
  if (error) return <p className="glass-muted">{error}</p>;
  if (rows.length === 0) return <EmptyState message="Kayıt yok." />;
  return <>{rows.map((row) => render(row))}</>;
}

function usePagedSearch() {
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (draft === q) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setQ(draft);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, q]);

  const commit = useCallback(() => {
    setPage(1);
    setQ(draft);
  }, [draft]);

  return { draft, setDraft, q, page, setPage, commit };
}

function useClampPage(page: number, pagination: DeskPagination | null, setPage: (page: number) => void) {
  useEffect(() => {
    if (!pagination) return;
    if (pagination.total_pages > 0 && page > pagination.total_pages) {
      setPage(pagination.total_pages);
    }
  }, [page, pagination, setPage]);
}

function useOfficeOptions(): OfficeOption[] {
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => (await response.json().catch(() => ({}))) as JsonBody)
      .then((body) => {
        if (!cancelled) setOffices(Array.isArray(body.data) ? mapOffices(body.data) : []);
      })
      .catch(() => {
        if (!cancelled) setOffices([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return offices;
}

function useImportReviewPage(url: string) {
  const [rows, setRows] = useState<ImportReviewRow[] | null>(null);
  const [pagination, setPagination] = useState<DeskPagination | null>(null);
  const [counts, setCounts] = useState<ImportReviewCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRows(null);
    (async () => {
      try {
        const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
        const body = (await response.json().catch(() => ({}))) as JsonBody;
        if (cancelled) return;
        if (response.status === 403) {
          setDenied(true);
          setRows([]);
          setPagination(null);
          setCounts(null);
          setError(null);
          return;
        }
        if (!response.ok) {
          throw new Error(text(body.message) || "Liste alınamadı.");
        }
        setDenied(false);
        setRows(Array.isArray(body.data) ? mapImportReviewRows(body.data) : []);
        setPagination(readPagination(body.pagination));
        setCounts(readImportReviewCounts(body.counts));
        setError(null);
      } catch (reason: unknown) {
        if (cancelled) return;
        setDenied(false);
        setRows([]);
        setPagination(null);
        setCounts(null);
        setError(reason instanceof Error && reason.message ? reason.message : "Liste alınamadı.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, revision]);

  const reload = useCallback(() => setRevision((value) => value + 1), []);
  return { rows, pagination, counts, error, denied, loading, reload };
}

function mapOffices(rows: unknown[]): OfficeOption[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    return [{ id, name: text(record.name) || String(id) }];
  });
}

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; message: string; data: unknown }> {
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as JsonBody;
  const message = text(payload.message) || text(asRecord(payload.data).message);
  if (!response.ok) {
    return {
      ok: false,
      message: message || (response.status === 403 ? "Bu işlem için yetkiniz yok." : "İşlem tamamlanamadı."),
      data: payload.data,
    };
  }
  return { ok: true, message, data: payload.data };
}

function readPagination(value: unknown): DeskPagination {
  const record = asRecord(value);
  if (Object.keys(record).length === 0) return EMPTY_PAGE;
  return {
    current_page: numberOr(record.current_page, 1),
    per_page: numberOr(record.per_page, PER_PAGE),
    total_items: numberOr(record.total_items, 0),
    total_pages: numberOr(record.total_pages, 0),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOr(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
