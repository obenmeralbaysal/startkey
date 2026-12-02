"use client";

import { useCallback, useEffect, useState } from "react";

import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";

import { messageOf, p4, rowsOf, textOf } from "./api";
import "./p4.css";

const DEFAULTS = { office_id: "", consultant_id: "", date_from: "", date_to: "", status: "pending" };

export function ReviewsScreen() {
  const filters = usePersistentFilters("p4-yorumlar", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const values = filters.values;
  const load = useCallback(async () => {
    setError("");
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    const query = params.toString();
    const response = await p4(`hq/consultant-reviews${query ? `?${query}` : ""}`);
    if (!response.ok) {
      setRows([]);
      setTotal(0);
      setError(messageOf(response.body, "Yorumlar alınamadı."));
      return;
    }
    const list = rowsOf(response.body);
    setRows(list);
    setTotal(response.body.meta?.total ?? list.length);
  }, [values]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(row: Record<string, unknown>, decision: "approve" | "reject") {
    const id = textOf(row, "id");
    const reason = reasons[id]?.trim() ?? "";
    const response = await p4(`hq/consultant-reviews/${id}/decision`, {
      method: "POST",
      body: decision === "reject" ? { decision, rejection_reason: reason || null } : { decision },
    });
    if (!response.ok) {
      setError(messageOf(response.body, "Karar kaydedilemedi."));
      return;
    }
    await load();
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters.values)) {
    if (value) params.set(key, value);
  }
  const exportHref = `/api/v1/portal/p4/hq/consultant-reviews/export${params.toString() ? `?${params}` : ""}`;

  return (
    <section className="glass-card p4-screen" data-screen="desk-reviews">
      <h2>Danışman Müşteri Yorumları</h2>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Ofis<input value={filters.values.office_id} inputMode="numeric" onChange={(event) => filters.setValues({ ...filters.values, office_id: event.target.value })} /></label>
          <label>Danışman<input value={filters.values.consultant_id} inputMode="numeric" onChange={(event) => filters.setValues({ ...filters.values, consultant_id: event.target.value })} /></label>
          <label>Başlangıç<input type="date" value={filters.values.date_from} onChange={(event) => filters.setValues({ ...filters.values, date_from: event.target.value })} /></label>
          <label>Bitiş<input type="date" value={filters.values.date_to} onChange={(event) => filters.setValues({ ...filters.values, date_to: event.target.value })} /></label>
          <label>
            Onay durumu
            <select value={filters.values.status} onChange={(event) => filters.setValues({ ...filters.values, status: event.target.value })}>
              <option value="pending">Onay bekleyen</option>
              <option value="approved">Onaylanan</option>
              <option value="rejected">Reddedilen</option>
              <option value="all">Tümü</option>
            </select>
          </label>
        </div>
        <button className="glass-btn-lite" type="button" onClick={filters.clear}>Temizle</button>
      </section>
      {total === 0 && rows !== null ? <p className="glass-muted">Dışa aktarılacak kayıt yok.</p> : <ExportButton report="danisman-yorumlari" href={exportHref} />}
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {rows === null ? null : rows.length === 0 ? <EmptyState message="Bu filtrede yorum yok." /> : (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Danışman</th>
                <th>Ofis</th>
                <th>Ad</th>
                <th>Soyad</th>
                <th>Cep</th>
                <th>E-posta</th>
                <th>Yorum</th>
                <th>Tarih</th>
                <th>IP</th>
                <th>Yıldız</th>
                <th>Durum</th>
                <th>Kaynak</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const id = textOf(row, "id");
                return (
                  <tr key={id}>
                    <td data-label="Danışman">{textOf(row, "consultant") || "—"}</td>
                    <td data-label="Ofis">{textOf(row, "office") || "—"}</td>
                    <td data-label="Ad">{textOf(row, "author_first_name") || "—"}</td>
                    <td data-label="Soyad">{textOf(row, "author_last_name") || "—"}</td>
                    <td data-label="Cep">{textOf(row, "author_phone") || "—"}</td>
                    <td data-label="E-posta">{textOf(row, "author_email") || "—"}</td>
                    <td data-label="Yorum">{textOf(row, "body") || "—"}</td>
                    <td data-label="Tarih">{(textOf(row, "reviewed_on") || textOf(row, "created_at")).slice(0, 10) || "—"}</td>
                    <td data-label="IP">{textOf(row, "ip") || "—"}</td>
                    <td data-label="Yıldız">{textOf(row, "rating") || "—"}</td>
                    <td data-label="Durum">{statusLabel(textOf(row, "status"))}</td>
                    <td data-label="Kaynak">{textOf(row, "source") || "—"}</td>
                    <td data-label="İşlem">
                      <div className="p4-actions">
                        <button className="glass-btn-lite p4-tap" type="button" onClick={() => void decide(row, "approve")}>Onayla</button>
                        <input aria-label="Red gerekçesi" placeholder="Red gerekçesi" value={reasons[id] ?? ""} onChange={(event) => setReasons({ ...reasons, [id]: event.target.value })} />
                        <button className="glass-btn-lite p4-tap" type="button" onClick={() => void decide(row, "reject")}>Reddet</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function statusLabel(status: string): string {
  if (status === "pending") return "Onay bekleyen";
  if (status === "approved") return "Onaylanan";
  if (status === "rejected") return "Reddedilen";
  return status || "—";
}
