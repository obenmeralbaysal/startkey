"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { ConfirmDialog, EmptyState, Skeleton } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";

const PER_PAGE = 20;

type DeskPagination = {
  current_page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
};

type OfficeOption = { id: number; name: string };

type DeskConsultant = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  officeName: string;
  roleLabel: string | null;
};

type DeskPortfolio = {
  id: number;
  title: string;
  held: boolean;
  officeName: string;
};

type PortfolioStatus = "" | "listed" | "held";

type JsonBody = {
  message?: unknown;
  data?: unknown;
  pagination?: unknown;
};

const EMPTY_PAGE: DeskPagination = {
  current_page: 1,
  per_page: PER_PAGE,
  total_items: 0,
  total_pages: 0,
};

const ROLE_LABELS: Record<string, string> = {
  agent: "Danışman",
  owner: "Broker",
  office_manager: "Ofis yöneticisi",
  manager: "Yönetici",
};

export function DeskConsultants() {
  const search = usePagedSearch();
  const [officeId, setOfficeId] = useState("");
  const offices = useOfficeOptions();
  const url = `/api/v1/portal/desk/consultants?${listQuery({ page: search.page, q: search.q, officeId })}`;
  const list = useDeskPage(url, mapConsultants);
  useClampPage(search.page, list.pagination, search.setPage);

  return (
    <section className="glass-card" data-screen="desk-danismanlar" aria-busy={list.loading}>
      <h2>Danışmanlar</h2>
      <DeskFilters
        draft={search.draft}
        placeholder="Ad, e-posta veya telefon"
        officeId={officeId}
        offices={offices}
        onDraft={search.setDraft}
        onCommit={search.commit}
        onOffice={(value) => {
          setOfficeId(value);
          search.setPage(1);
        }}
      />
      <DeskRows
        rows={list.rows}
        error={list.error}
        loading={list.loading}
        empty="Kayıt yok."
        render={(row) => (
          <div key={row.id} className="glass-item">
            <p>
              <strong>{row.name}</strong>
              <span className="glass-muted">
                {" · "}{row.email || "—"}
                {" · "}{row.phone || "—"}
                {" · "}{row.officeName}
                {row.roleLabel ? ` · ${row.roleLabel}` : ""}
              </span>
            </p>
          </div>
        )}
      />
      {list.rows && list.pagination && !list.error ? (
        <DeskPager pagination={list.pagination} onPage={search.setPage} />
      ) : null}
    </section>
  );
}

export function DeskPortfolios() {
  const toast = useToast();
  const search = usePagedSearch();
  const [officeId, setOfficeId] = useState("");
  const [status, setStatus] = useState<PortfolioStatus>("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [holdId, setHoldId] = useState<number | null>(null);
  const offices = useOfficeOptions();
  const url = `/api/v1/portal/desk/portfolios?${listQuery({ page: search.page, q: search.q, officeId, status })}`;
  const list = useDeskPage(url, mapPortfolios);
  useClampPage(search.page, list.pagination, search.setPage);
  const hold = list.rows?.find((row) => row.id === holdId) ?? null;

  async function catalogue(id: number, held: boolean) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/v1/portal/portfolios/${id}/catalogue`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ held }),
      });
      const body = (await response.json().catch(() => ({}))) as JsonBody;
      if (!response.ok) {
        toast(text(body.message) || (response.status === 403 ? "Bu işlem için yetkiniz yok." : "İşlem tamamlanamadı."), "error");
        return;
      }
      toast(text(body.message) || (held ? "Portföy siteden kaldırıldı." : "Portföy yayınlandı."));
      list.reload();
    } catch {
      toast("İşlem tamamlanamadı.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="glass-card" data-screen="desk-portfoyler" aria-busy={list.loading}>
      <h2>Portföyler</h2>
      <DeskFilters
        draft={search.draft}
        placeholder="Başlık"
        officeId={officeId}
        offices={offices}
        status={status}
        onDraft={search.setDraft}
        onCommit={search.commit}
        onOffice={(value) => {
          setOfficeId(value);
          search.setPage(1);
        }}
        onStatus={(value) => {
          setStatus(value);
          search.setPage(1);
        }}
      />
      <DeskRows
        rows={list.rows}
        error={list.error}
        loading={list.loading}
        empty="Kayıt yok."
        render={(row) => {
          const busy = busyId === row.id;
          return (
            <div key={row.id} className="glass-item">
              <p>
                <strong>{row.title}</strong>
                <span className="glass-muted"> · {row.officeName}</span>
              </p>
              <span className="glass-pill">{row.held ? "Siteden kaldırılmış" : "Yayında"}</span>
              <div className="glass-fields">
                <button className="glass-btn-lite" type="button" disabled={busy || !row.held} onClick={() => { void catalogue(row.id, false); }}>
                  Yayınla
                </button>
                <button className="glass-btn-lite" type="button" disabled={busy || row.held} onClick={() => setHoldId(row.id)}>
                  Siteden kaldır
                </button>
              </div>
            </div>
          );
        }}
      />
      {list.rows && list.pagination && !list.error ? (
        <DeskPager pagination={list.pagination} onPage={search.setPage} />
      ) : null}
      <ConfirmDialog
        open={hold !== null}
        title="Siteden kaldır"
        message={hold ? `«${hold.title}» siteden kaldırılacak.` : "Bu portföy siteden kaldırılacak."}
        confirmLabel="Siteden kaldır"
        onCancel={() => setHoldId(null)}
        onConfirm={() => {
          if (holdId === null) return;
          const id = holdId;
          setHoldId(null);
          void catalogue(id, true);
        }}
      />
    </section>
  );
}

function DeskFilters({
  draft,
  placeholder,
  officeId,
  offices,
  status,
  onDraft,
  onCommit,
  onOffice,
  onStatus,
}: {
  draft: string;
  placeholder: string;
  officeId: string;
  offices: OfficeOption[];
  status?: PortfolioStatus;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onOffice: (value: string) => void;
  onStatus?: (value: PortfolioStatus) => void;
}) {
  return (
    <div className="glass-fields">
      <label>
        Ara
        <input
          type="search"
          value={draft}
          placeholder={placeholder}
          enterKeyHint="search"
          onChange={(event) => onDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onCommit();
          }}
        />
      </label>
      <label>
        Ofis
        <select value={officeId} onChange={(event) => onOffice(event.target.value)}>
          <option value="">Tüm ofisler</option>
          {offices.map((office) => (
            <option key={office.id} value={String(office.id)}>{office.name}</option>
          ))}
        </select>
      </label>
      {onStatus ? (
        <label>
          Durum
          <select value={status ?? ""} onChange={(event) => onStatus(asStatus(event.target.value))}>
            <option value="">Tümü</option>
            <option value="listed">Yayında</option>
            <option value="held">Siteden kaldırılmış</option>
          </select>
        </label>
      ) : null}
    </div>
  );
}

function DeskRows<T>({
  rows,
  error,
  loading,
  empty,
  render,
}: {
  rows: T[] | null;
  error: string | null;
  loading: boolean;
  empty: string;
  render: (row: T) => ReactNode;
}) {
  if (rows === null || (loading && error === null && rows.length === 0)) return <Skeleton />;
  if (error) return <p className="glass-muted">{error}</p>;
  if (rows.length === 0) return <EmptyState message={empty} />;
  return <>{rows.map((row) => render(row))}</>;
}

function DeskPager({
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

function useDeskPage<T>(url: string, mapRows: (rows: unknown[]) => T[]) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [pagination, setPagination] = useState<DeskPagination | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        if (!response.ok) {
          throw new Error(text(body.message) || (response.status === 403 ? "Bu işlem için yetkiniz yok." : "Liste alınamadı."));
        }
        if (cancelled) return;
        setRows(Array.isArray(body.data) ? mapRows(body.data) : []);
        setPagination(readPagination(body.pagination));
        setError(null);
      } catch (reason: unknown) {
        if (cancelled) return;
        setRows([]);
        setPagination(null);
        setError(reason instanceof Error && reason.message ? reason.message : "Liste alınamadı.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, mapRows, revision]);

  const reload = useCallback(() => setRevision((value) => value + 1), []);
  return { rows, pagination, error, loading, reload };
}

function listQuery(input: { page: number; q: string; officeId: string; status?: PortfolioStatus }): string {
  const params = new URLSearchParams();
  params.set("page", String(input.page));
  params.set("per_page", String(PER_PAGE));
  const q = input.q.trim();
  if (q !== "") params.set("q", q);
  if (input.officeId !== "") params.set("office_id", input.officeId);
  if (input.status) params.set("status", input.status);
  return params.toString();
}

function mapConsultants(rows: unknown[]): DeskConsultant[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const office = asRecord(record.office);
    const role = text(record.role) || text(record.role_name) || text(record.title);
    return [{
      id,
      name: personName(record),
      email: text(record.email) || null,
      phone: text(record.phone) || null,
      officeName: text(office.name) || text(record.office_name) || "—",
      roleLabel: role === "" ? null : (ROLE_LABELS[role] ?? role),
    }];
  });
}

function mapPortfolios(rows: unknown[]): DeskPortfolio[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const office = asRecord(record.office);
    return [{
      id,
      title: text(record.title) || "—",
      held: isHeld(record),
      officeName: text(office.name) || text(record.office_name) || "—",
    }];
  });
}

function mapOffices(rows: unknown[]): OfficeOption[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    return [{ id, name: text(record.name) || String(id) }];
  });
}

function isHeld(record: Record<string, unknown>): boolean {
  if (record.held === true) return true;
  if (record.held === false) return false;
  return record.status === "held";
}

function personName(record: Record<string, unknown>): string {
  const direct = text(record.name) || text(record.full_name);
  if (direct) return direct;
  const joined = [text(record.first_name), text(record.last_name)].filter((part) => part !== "").join(" ");
  return joined || "—";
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

function asStatus(value: string): PortfolioStatus {
  if (value === "listed" || value === "held") return value;
  return "";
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
