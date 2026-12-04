"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";

import { downloadP5, failureText, isRecord, itemsOf, p5, textOf, type P5Body } from "./api";
import "./website.css";

const DEFAULTS = { category: "", q: "" };

type Category = { id: string; name: string };

export function OfficeGmDocuments() {
  const filters = usePersistentFilters("office-gm-dosyalar", DEFAULTS);
  const filterKey = `${filters.values.category}\n${filters.values.q}`;
  const [activeKey, setActiveKey] = useState(filterKey);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ready, setReady] = useState(false);
  const [lastPage, setLastPage] = useState(1);
  const [error, setError] = useState("");

  if (activeKey !== filterKey) {
    setActiveKey(filterKey);
    setPage(1);
    setRows(null);
  }

  useEffect(() => {
    const selected = filters.values.category;
    if (!ready || selected === "") return;
    if (!categories.some((category) => category.id === selected)) {
      filters.setValues({ ...filters.values, category: "" });
    }
  }, [ready, categories, filters.values]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("per_page", "20");
    if (filters.values.category) params.set("category_id", filters.values.category);
    if (filters.values.q) params.set("q", filters.values.q);
    void p5(`gm-documents?${params.toString()}`).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        if (page === 1) setRows([]);
        setError(listError(response.status, response.body));
        return;
      }
      setError("");
      const next = itemsOf(response.body);
      setRows((current) => (page === 1 || current === null ? next : [...current, ...next]));
      setLastPage(lastPageOf(response.body));
      if (page === 1) {
        setCategories(categoriesOf(response.body));
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [filters.values, page]);

  const filtered = filters.values.category !== "" || filters.values.q.trim() !== "";

  return (
    <section className="glass-card web-screen">
      <h2>GM Paylaşılmış Dosyalar</h2>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>
            Kategori
            <select value={filters.values.category} onChange={(event) => filters.setValues({ ...filters.values, category: event.target.value })}>
              <option value="">Tümü</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && rows.length === 0 ? <p>{filtered ? "Bu süzmeyle kayıt yok. Filtreyi temizleyin." : "Size açık paylaşılmış dosya yok."}</p> : null}
      <table className="ux-table">
        <tbody>
          {(rows ?? []).map((row) => (
            <tr key={textOf(row, "id")}>
              <td data-label="Başlık">{textOf(row, "title")}</td>
              <td data-label="Kategori">{textOf(row, "category_name")}</td>
              <td data-label="Tarih">{textOf(row, "document_date")}</td>
              <td data-label="Dil">{textOf(row, "locale")}</td>
              <td data-label="İndir">
                <button className="glass-btn-lite" type="button" onClick={() => void downloadP5(`gm-documents/${textOf(row, "id")}/download`, "dosya").then((message) => { if (message) setError(message); })}>
                  İndir
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows && page < lastPage ? <button className="glass-btn" type="button" onClick={() => setPage((current) => current + 1)}>Daha fazla göster</button> : null}
    </section>
  );
}

function listError(status: number, body: P5Body): string {
  if (typeof body.message === "string" && body.message.trim() !== "") return failureText(status, body);
  if (status === 403) return failureText(status, body);
  return "Liste alınamadı.";
}

function categoriesOf(body: P5Body): Category[] {
  const data = isRecord(body.data) ? body.data : null;
  const rows = data && Array.isArray(data.categories) ? data.categories.filter(isRecord) : [];
  return rows.map((row) => ({ id: textOf(row, "id"), name: textOf(row, "name") })).filter((row) => row.id !== "");
}

function lastPageOf(body: P5Body): number {
  const data = isRecord(body.data) ? body.data : null;
  const meta = data && isRecord(data.meta) ? data.meta : null;
  const last = meta ? Number(meta.last_page) : 1;
  return Number.isFinite(last) && last > 0 ? last : 1;
}
