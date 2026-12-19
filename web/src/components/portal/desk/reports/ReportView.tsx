"use client";

import { useEffect, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { FilterBar, usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ALL_CITIES_LABEL, REPORT_DEFS, type ReportFilterDef, type ReportSlug } from "@/components/portal/desk/reports/defs";
import { formatColumn, totalsLabel } from "@/components/portal/desk/reports/format";
import type { OfficeOption } from "@/components/portal/desk/reports/DeskReports";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";
import { clampPage, cleanReportFilters, defaultFilters, readReport, reportErrorMessage, reportQuery, type ReportCity, type ReportTable } from "@/lib/desk-reports";

const PAGE_SIZE = "50";

export function ReportView({ slug, offices, cities }: { slug: ReportSlug; offices: OfficeOption[]; cities: ReportCity[] }) {
  const def = REPORT_DEFS.find((item) => item.slug === slug) ?? REPORT_DEFS[0];
  const defaults = defaultFilters(slug);
  const filters = usePersistentFilters(`desk-report:${slug}`, defaults);
  const didCleanCity = useRef(false);
  const signature = reportQuery(filters.values);
  const [page, setPage] = useState(1);
  const [seen, setSeen] = useState(signature);
  const [table, setTable] = useState<ReportTable | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  if (seen !== signature) {
    setSeen(signature);
    setPage(1);
  }

  useEffect(() => {
    if (didCleanCity.current) return;
    const cleaned = cleanReportFilters(filters.values);
    if (cleaned === filters.values) return;
    didCleanCity.current = true;
    filters.setValues(cleaned);
  }, [filters.values, filters.setValues]);

  useEffect(() => {
    const controller = new AbortController();
    const query = reportQuery(filters.values, { page: String(page), per_page: PAGE_SIZE });
    setLoading(true);
    setError(null);
    setTable(null);
    fetch(`/api/v1/portal/desk/reports/${slug}${query ? `?${query}` : ""}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => ({}));
        if (!response.ok) {
          const failure = new Error("report") as Error & { status: number; body: unknown };
          failure.status = response.status;
          failure.body = body;
          throw failure;
        }
        const parsed = readReport(body);
        if (!parsed) throw Object.assign(new Error("report"), { status: response.status, body });
        return parsed;
      })
      .then((parsed) => {
        if (controller.signal.aborted) return;
        setTable(parsed);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted || (reason instanceof DOMException && reason.name === "AbortError")) return;
        const status = reason && typeof reason === "object" && "status" in reason ? Number((reason as { status: unknown }).status) : 0;
        const body = reason && typeof reason === "object" && "body" in reason ? (reason as { body: unknown }).body : null;
        setTable(null);
        setError(reportErrorMessage(status, body));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, filters.values, page]);

  useEffect(() => {
    if (!table) return;
    const next = clampPage(page, table.meta.last_page);
    if (next !== page) setPage(next);
  }, [table, page]);

  const exportQuery = reportQuery(filters.values);
  const last = Math.max(table?.meta.last_page ?? 1, 1);
  const hasRows = (table?.meta.total ?? 0) > 0;

  return (
    <div className="ux-card">
      <h2>{def.title}</h2>
      <FilterBar filterKey={`desk-report:${slug}`} defaults={defaults}>
        {({ values, setValues }) => (
          <ReportFilters defFilters={def.filters} values={values} setValues={setValues} offices={offices} cities={cities} />
        )}
      </FilterBar>
      {hasRows ? (
        <ExportButton report={slug} href={`/api/v1/portal/desk/reports/${slug}/export${exportQuery ? `?${exportQuery}` : ""}`} />
      ) : null}
      {error ? <ErrorNote message={error} /> : null}
      {loading && !table ? <Skeleton /> : null}
      {table && table.totals ? <Totals totals={table.totals} columns={table.columns} /> : null}
      {table && table.rows.length === 0 && !error ? (
        <EmptyState message="Bu filtreyle kayıt yok." hint="Filtreleri değiştirip yeniden deneyin." />
      ) : null}
      {table && table.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table sk-report-table">
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={String(row.id ?? index)}>
                  {table.columns.map((column) => (
                    <td key={column.key} data-label={column.label}>
                      {formatColumn(row[column.key], column.type)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {table && hasRows ? (
        <nav className="ux-inline" aria-label="Sayfalar">
          <button className="glass-btn-lite" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
            Önceki
          </button>
          <span>
            {page} / {last} sayfa
          </span>
          <button className="glass-btn-lite" type="button" disabled={page >= last} onClick={() => setPage((current) => current + 1)}>
            Sonraki
          </button>
        </nav>
      ) : null}
    </div>
  );
}

function Totals({ totals, columns }: { totals: Record<string, unknown>; columns: ReportTable["columns"] }) {
  return (
    <section className="sk-totals" aria-label="Toplam">
      <h3 className="sk-filter-title">Toplam</h3>
      {Object.entries(totals).map(([key, value]) => {
        const column = columns.find((item) => item.key === key);
        return (
          <p key={key}>
            <span className="glass-muted">{totalsLabel(key, column?.label)}</span>{" "}
            <strong>{formatColumn(value, column?.type ?? (typeof value === "number" ? "number" : "text"))}</strong>
          </p>
        );
      })}
    </section>
  );
}

function ReportFilters({
  defFilters,
  values,
  setValues,
  offices,
  cities,
}: {
  defFilters: readonly ReportFilterDef[];
  values: Record<string, string>;
  setValues: (next: Record<string, string>) => void;
  offices: OfficeOption[];
  cities: ReportCity[];
}) {
  const [draft, setDraft] = useState(() => cleanReportFilters(values));
  useEffect(() => {
    setDraft(cleanReportFilters(values));
  }, [values]);

  function setField(key: string, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <>
      {defFilters.map((field) => (
        <label key={field.key} className="ux-field">
          <span>{field.label}</span>
          {field.control === "office" ? (
            <select value={draft[field.key] ?? ""} onChange={(event) => setField(field.key, event.target.value)}>
              <option value="">Tüm ofisler</option>
              {offices.map((office) => (
                <option key={office.id} value={String(office.id)}>
                  {office.name}
                </option>
              ))}
            </select>
          ) : field.control === "select" ? (
            <select value={draft[field.key] ?? ""} onChange={(event) => setField(field.key, event.target.value)}>
              {(field.options ?? []).map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : field.control === "city" ? (
            <select value={draft[field.key] ?? ""} onChange={(event) => setField(field.key, event.target.value)}>
              <option value="">{ALL_CITIES_LABEL}</option>
              {cities.map((city) => (
                <option key={city.id} value={String(city.id)}>
                  {city.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={field.control === "date" ? "date" : field.control === "month" ? "month" : "text"}
              value={draft[field.key] ?? ""}
              onChange={(event) => setField(field.key, event.target.value)}
            />
          )}
        </label>
      ))}
      <button className="glass-btn" type="button" onClick={() => setValues(cleanReportFilters(draft))}>
        Filtrele
      </button>
    </>
  );
}
