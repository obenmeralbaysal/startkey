"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";

import { downloadP5, itemsOf, p5, textOf } from "./api";
import "./website.css";

const DEFAULTS = { category: "", q: "" };

export function OfficeGmDocuments() {
  const filters = usePersistentFilters("office-gm-dosyalar", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (filters.values.category) params.set("category_id", filters.values.category);
    if (filters.values.q) params.set("q", filters.values.q);
    const query = params.toString();
    void p5(`gm-documents${query ? `?${query}` : ""}`).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setError(response.status === 403 ? "Bu işlem için yetkiniz yok." : "Liste alınamadı.");
        return;
      }
      setError("");
      setRows(itemsOf(response.body));
    });
    return () => {
      cancelled = true;
    };
  }, [filters.values]);

  const categories = Array.from(new Set((rows ?? []).map((row) => textOf(row, "category_name")).filter(Boolean)));
  const visible = (rows ?? []).filter((row) => {
    if (filters.values.category && textOf(row, "category_name") !== filters.values.category) return false;
    if (filters.values.q && !textOf(row, "title").toLocaleLowerCase("tr").includes(filters.values.q.toLocaleLowerCase("tr"))) return false;
    return true;
  });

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
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => (
            <tr key={textOf(row, "id")}>
              <td data-label="Başlık">{textOf(row, "title")}</td>
              <td data-label="Kategori">{textOf(row, "category_name")}</td>
              <td data-label="İndir">
                <button className="glass-btn-lite" type="button" onClick={() => void downloadP5(`gm-documents/${textOf(row, "id")}/download`, "dosya").then((message) => { if (message) setError(message); })}>
                  İndir
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
