"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";

import { downloadP4, messageOf, p4, recordOf, rowsOf, textOf } from "./api";
import { P4Sheet } from "./P4Sheet";
import { INBOX_TABS } from "./catalog";
import "./p4.css";
import { inboxExportPath, inboxListPath, unreadBadge, type InboxFilters } from "./query";
import { useNarrowDesk } from "./viewport";

type Filters = InboxFilters & { tab: string };

const INBOX_ALIASES = { search: ["q"] };

const DEFAULTS: Filters = { tab: "contact", read: "", date_from: "", date_to: "", search: "" };

export function InboxScreen() {
  const filters = usePersistentFilters("p4-gelen-kutusu", DEFAULTS, { aliases: INBOX_ALIASES });
  return (
    <section className="glass-card p4-screen" data-screen="desk-inbox">
      <h2>Gelen Kutusu</h2>
      <InboxList values={filters.values} setValues={filters.setValues} clear={filters.clear} />
    </section>
  );
}

function InboxList({ values, setValues, clear }: { values: Filters; setValues: (next: Filters) => void; clear: () => void }) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [reload, setReload] = useState(0);
  const narrow = useNarrowDesk();
  const listScroll = useRef(0);
  const restoreScroll = useRef<number | null>(null);
  const signature = JSON.stringify(values);

  const loadCounts = useCallback(async () => {
    const response = await p4("hq/inbox/counts");
    const data = recordOf(response.body) ?? {};
    const next: Record<string, number> = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "number") next[key] = value;
    }
    setCounts(next);
  }, []);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError("");
    void p4(inboxListPath(values.tab, values, page)).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setTotal(0);
        setError(messageOf(response.body, "Liste alınamadı."));
        return;
      }
      const list = rowsOf(response.body);
      setRows(list);
      setTotal(response.body.meta?.total ?? list.length);
    });
    return () => {
      cancelled = true;
    };
  }, [signature, page, values, reload]);

  useEffect(() => {
    if (selected !== null || restoreScroll.current == null) return;
    const y = restoreScroll.current;
    restoreScroll.current = null;
    window.scrollTo(0, y);
  }, [selected]);

  useEffect(() => {
    setPage(1);
    setSelected(null);
  }, [signature]);

  function closeDetail() {
    restoreScroll.current = listScroll.current;
    setSelected(null);
  }

  async function openRow(row: Record<string, unknown>) {
    listScroll.current = window.scrollY;
    setSelected(row);
    const id = textOf(row, "id");
    if (!id || values.tab === "listing_inquiry" || textOf(row, "read_at")) return;
    const path = values.tab === "career"
      ? `hq/career-applications/${id}/read`
      : values.tab === "appraisal"
        ? `hq/appraisal-requests/${id}/read`
        : `hq/inbox/${id}/read`;
    const response = await p4(path, { method: "POST", body: {} });
    if (!response.ok) {
      setError(messageOf(response.body, "Okundu işaretlenemedi."));
      return;
    }
    const stamp = new Date().toISOString();
    setSelected((current) => (current && textOf(current, "id") === id ? { ...current, read_at: stamp } : current));
    setRows((current) => current?.map((item) => (textOf(item, "id") === id ? { ...item, read_at: stamp } : item)) ?? current);
    void loadCounts();
  }

  const inboxRead = values.tab === "contact" || values.tab === "newsletter" || values.tab === "training";

  async function markUnread() {
    if (!selected || !inboxRead) return;
    const id = textOf(selected, "id");
    const response = await p4(`hq/inbox/${id}/unread`, { method: "POST", body: {} });
    if (!response.ok) {
      setError(messageOf(response.body, "Okunmadı yapılamadı."));
      return;
    }
    setSelected({ ...selected, read_at: "" });
    setRows((current) => current?.map((item) => (textOf(item, "id") === id ? { ...item, read_at: "" } : item)) ?? current);
    void loadCounts();
  }

  const exportPath = inboxExportPath(values.tab, values);

  return (
    <>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
      <label>
        Okundu
        <select value={values.read} onChange={(event) => setValues({ ...values, read: event.target.value })}>
          <option value="">Tümü</option>
          <option value="unread">Okunmadı</option>
          <option value="read">Okundu</option>
        </select>
      </label>
      <label>
        Başlangıç
        <input type="date" value={values.date_from} onChange={(event) => setValues({ ...values, date_from: event.target.value })} />
      </label>
      <label>
        Bitiş
        <input type="date" value={values.date_to} onChange={(event) => setValues({ ...values, date_to: event.target.value })} />
      </label>
      <label>
        Arama
        <input value={values.search} onChange={(event) => setValues({ ...values, search: event.target.value })} />
      </label>
      <div className="p4-tabs" role="tablist">
        {INBOX_TABS.map(([id, label, countKey]) => {
          const badge = unreadBadge(counts, countKey);
          return (
            <button key={id} className="glass-btn-lite" type="button" aria-pressed={values.tab === id} onClick={() => setValues({ ...values, tab: id })}>
              {label}
              {badge > 0 ? <span className="glass-pill">{badge}</span> : null}
            </button>
          );
        })}
        </div>
        </div>
        <button className="glass-btn-lite" type="button" onClick={clear}>Temizle</button>
      </section>
      {total === 0 && rows !== null ? <p className="glass-muted">Dışa aktarılacak kayıt yok.</p> : <ExportButton report={exportReport(values.tab)} href={`/api/v1/portal/p4/${exportPath}`} />}
      {error ? <ErrorNote message={error} onRetry={() => setReload((current) => current + 1)} /> : null}
      <div className={selected && !narrow ? "p4-split" : undefined}>
        <div>
          {rows === null ? <Skeleton /> : rows.length === 0 ? <EmptyState message="Bu filtrede kayıt yok." /> : (
            <div className="ux-table-wrap">
              <table className="ux-table">
                <thead>
                  <tr>
                    <th>Ad</th>
                    <th>E-posta</th>
                    {values.tab === "career" ? <th>Başvuru tipi</th> : null}
                    {values.tab === "career" ? <th>Cinsiyet</th> : null}
                    <th>Tarih</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={textOf(row, "id")} onClick={narrow ? () => void openRow(row) : undefined}>
                      <td data-label="Ad">
                        <button className="glass-btn-lite" type="button" onClick={(event) => { event.stopPropagation(); void openRow(row); }}>{textOf(row, "full_name") || textOf(row, "subject") || "Kayıt"}</button>
                      </td>
                      <td data-label="E-posta">{textOf(row, "email") || "—"}</td>
                      {values.tab === "career" ? <td data-label="Başvuru tipi">{textOf(row, "application_type_label") || "—"}</td> : null}
                      {values.tab === "career" ? <td data-label="Cinsiyet">{textOf(row, "gender_label") || "—"}</td> : null}
                      <td data-label="Tarih">{(textOf(row, "created_at") || textOf(row, "requested_at")).slice(0, 10) || "—"}</td>
                      <td data-label="Durum">{values.tab === "listing_inquiry" ? "Kayıt" : textOf(row, "read_at") ? "Okundu" : "Okunmadı"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={page} last={Math.max(1, Math.ceil(total / 25))} onPage={setPage} />
        </div>
        {selected && !narrow ? (
          <aside className="glass-card" aria-label="Kayıt ayrıntısı">
            <h3>{textOf(selected, "full_name") || "Kayıt"}</h3>
            <p>{textOf(selected, "email")}</p>
            <p>{textOf(selected, "phone") || textOf(selected, "mobile")}</p>
            {values.tab === "career" ? <p>{textOf(selected, "application_type_label") || "—"} · {textOf(selected, "gender_label") || "—"}</p> : null}
            <p>{textOf(selected, "subject")}</p>
            <p>{textOf(selected, "message") || textOf(selected, "address")}</p>
            {textOf(selected, "ada") ? <p>Ada {textOf(selected, "ada")} / Pafta {textOf(selected, "pafta")} / Parsel {textOf(selected, "parsel")}</p> : null}
            {inboxRead && textOf(selected, "read_at") ? (
              <button className="glass-btn-lite p4-tap" type="button" onClick={() => void markUnread()}>Okunmadı yap</button>
            ) : null}
            {values.tab === "career" && selected.cv_available ? (
              <button className="glass-btn-lite p4-tap" type="button" onClick={() => void downloadP4(`hq/career-applications/${textOf(selected, "id")}/cv`, textOf(selected, "cv_original_name") || "cv").then((message) => { if (message) setError(message); })}>
                CV indir
              </button>
            ) : null}
          </aside>
        ) : null}
      </div>
      <P4Sheet open={narrow && selected !== null} title="Kayıt ayrıntısı" onClose={closeDetail}>
        {selected ? (
          <>
            <h3>{textOf(selected, "full_name") || "Kayıt"}</h3>
            <p>{INBOX_TABS.find(([id]) => id === values.tab)?.[1] ?? values.tab}</p>
            <p>{(textOf(selected, "created_at") || textOf(selected, "requested_at")).slice(0, 10) || "—"}</p>
            <p>{textOf(selected, "phone") || textOf(selected, "mobile")}</p>
            <p>{textOf(selected, "email")}</p>
            {values.tab === "career" ? <p>{textOf(selected, "application_type_label") || "—"} · {textOf(selected, "gender_label") || "—"}</p> : null}
            <p>{textOf(selected, "subject")}</p>
            <p>{textOf(selected, "message") || textOf(selected, "address")}</p>
            {textOf(selected, "ada") ? <p>Ada {textOf(selected, "ada")} / Pafta {textOf(selected, "pafta")} / Parsel {textOf(selected, "parsel")}</p> : null}
            {inboxRead && textOf(selected, "read_at") ? (
              <button className="glass-btn-lite p4-tap" type="button" onClick={() => void markUnread()}>Okunmadı yap</button>
            ) : null}
            {values.tab === "career" && selected.cv_available ? (
              <button className="glass-btn-lite p4-tap" type="button" onClick={() => void downloadP4(`hq/career-applications/${textOf(selected, "id")}/cv`, textOf(selected, "cv_original_name") || "cv").then((message) => { if (message) setError(message); })}>
                CV indir
              </button>
            ) : null}
            <button className="glass-btn-lite p4-tap" type="button" onClick={closeDetail}>Kapat</button>
          </>
        ) : null}
      </P4Sheet>
    </>
  );
}

function exportReport(tab: string): string {
  if (tab === "listing_inquiry") return "ilan-sorulari";
  if (tab === "career") return "kariyer-basvurulari";
  if (tab === "appraisal") return "ekspertiz-talepleri";
  return "gelen-kutusu";
}

function Pager({ page, last, onPage }: { page: number; last: number; onPage: (page: number) => void }) {
  if (last <= 1) return null;
  return (
    <div className="p4-actions">
      <button className="glass-btn-lite p4-tap" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Önceki</button>
      <span className="glass-muted">{page} / {last}</span>
      <button className="glass-btn-lite p4-tap" type="button" disabled={page >= last} onClick={() => onPage(page + 1)}>Sonraki</button>
    </div>
  );
}
