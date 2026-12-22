"use client";

import { useEffect, useRef, useState } from "react";
import { createSubmitLock } from "@/lib/application-phone";

import { ErrorNote, EmptyState } from "@/components/portal/common";
import { hqCall, readOffices, type OfficeOption } from "@/components/portal/desk/ekip/api";
import { actionErrorMessage } from "@/components/portal/desk/ekip/logic";
import { readRegions, type RegionRow } from "@/components/portal/desk/ekip/model";
import { Sheet } from "@/components/portal/shell";
import { Skeleton } from "@/components/portal/office/ui";

import styles from "./bolgeler.module.css";

type Draft = { id: number | null; name: string; province: string; district: string; officeIds: number[] };

const EMPTY: Draft = { id: null, name: "", province: "", district: "", officeIds: [] };

export function BolgelerScreen() {
  const [rows, setRows] = useState<RegionRow[] | null>(null);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<RegionRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [officesLoading, setOfficesLoading] = useState(true);
  const [officesFailed, setOfficesFailed] = useState(false);
  const saveLock = useRef(createSubmitLock());

  function load() {
    setLoading(true);
    hqCall<unknown[]>("/api/v1/portal/hq/regions").then((result) => {
      if (!result.ok) {
        setError(actionErrorMessage(result.errors, result.message) || "Bölgeler alınamadı. Yeniden deneyin.");
        setRows([]);
      } else {
        setError("");
        setRows(readRegions(result.data));
      }
      setLoading(false);
    });
  }

  useEffect(() => {
    load();
    hqCall<unknown[]>("/api/v1/portal/desk/offices").then((result) => {
      if (result.ok) {
        setOffices(readOffices(result.data));
        setOfficesFailed(false);
      } else {
        setOfficesFailed(true);
      }
      setOfficesLoading(false);
    });
  }, []);

  async function save() {
    if (!draft || busy || !saveLock.current.acquire()) return;
    if (draft.name.trim() === "" || draft.name.trim().length > 120) {
      setFieldErrors({ name: "Bölge adı zorunlu ve en fazla 120 karakter." });
      saveLock.current.release();
      return;
    }
    setBusy(true);
    const body = {
      name: draft.name.trim(),
      province: draft.province.trim(),
      district: draft.district.trim(),
      office_ids: draft.officeIds,
    };
    let result: Awaited<ReturnType<typeof hqCall<Record<string, unknown>>>>;
    try {
      result = await hqCall<Record<string, unknown>>(
      draft.id === null ? "/api/v1/portal/hq/regions" : `/api/v1/portal/hq/regions/${draft.id}`,
      { method: draft.id === null ? "POST" : "PUT", body },
      );
    } catch {
      setBusy(false);
      saveLock.current.release();
      setError("Bölge kaydedilemedi. Yeniden deneyin.");
      return;
    }
    setBusy(false);
    saveLock.current.release();
    if (!result.ok) {
      setFieldErrors(result.errors);
      const onField = Boolean(result.errors.name || result.errors.province || result.errors.district);
      setError(onField ? "" : actionErrorMessage(result.errors, result.message));
      return;
    }
    setDraft(null);
    setFieldErrors({});
    setError("");
    load();
  }

  async function remove() {
    if (!removing || busy) return;
    setBusy(true);
    const result = await hqCall<unknown>(`/api/v1/portal/hq/regions/${removing.id}`, { method: "DELETE" });
    setBusy(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message) || "Bölge silinemedi. Yeniden deneyin.");
      return;
    }
    setRemoving(null);
    load();
  }

  const officeName = new Map(offices.map((office) => [office.id, office.name]));
  const visibleOffices = offices.filter((office) => office.name.toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR")));

  return (
    <section className="ux-screen">
      <header className="ux-page-head">
        <div>
          <h1>Ofis/Bölge Yönetimi</h1>
        </div>
        <button className={`glass-btn ${styles.tap}`} type="button" onClick={() => { setFieldErrors({}); setQuery(""); setDraft(EMPTY); }}>Yeni Ekle</button>
      </header>
      {error ? <ErrorNote message={error} onRetry={load} /> : null}
      {loading || rows === null ? <Skeleton label="Bölgeler yükleniyor" /> : null}
      {!loading && rows && rows.length === 0 ? <EmptyState message="Henüz bölge yok. «Yeni Ekle» ile ilk bölgeyi oluşturun." /> : null}
      {!loading && rows && rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Bölge Adı</th>
                <th>İl/İlçe</th>
                <th>Ofisler</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td data-label="Bölge Adı"><strong>{row.name}</strong></td>
                  <td data-label="İl/İlçe">{[row.province, row.district].filter(Boolean).join(" / ") || "—"}</td>
                  <td data-label="Ofisler">
                    {row.office_count}
                    <p className="glass-muted">{row.office_ids.map((id) => officeName.get(id) ?? String(id)).join(", ") || "—"}</p>
                  </td>
                  <td data-label="İşlem">
                    <button
                      className={`glass-btn-lite ${styles.tap}`}
                      type="button"
                      onClick={() => {
                        setFieldErrors({});
                        setQuery("");
                        setDraft({ id: row.id, name: row.name, province: row.province, district: row.district, officeIds: row.office_ids });
                      }}
                    >
                      Düzenle
                    </button>
                    <button className={`glass-btn-danger ${styles.tap}`} type="button" onClick={() => setRemoving(row)}>Sil</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Sheet open={draft !== null} title={draft?.id === null ? "Yeni Ekle" : "Düzenle"} onClose={() => setDraft(null)}>
        {draft ? (
          <div className="glass-fields">
            <label>
              Bölge Adı
              <input name="name" value={draft.name} maxLength={120} aria-invalid={Boolean(fieldErrors.name)} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              {fieldErrors.name ? <p className="glass-notice" data-tone="error" role="alert">{fieldErrors.name}</p> : null}
            </label>
            <label>
              İl
              <input name="province" value={draft.province} aria-invalid={Boolean(fieldErrors.province)} onChange={(event) => setDraft({ ...draft, province: event.target.value })} />
              {fieldErrors.province ? <p className="glass-notice" data-tone="error" role="alert">{fieldErrors.province}</p> : null}
            </label>
            <label>
              İlçe
              <input name="district" value={draft.district} aria-invalid={Boolean(fieldErrors.district)} onChange={(event) => setDraft({ ...draft, district: event.target.value })} />
              {fieldErrors.district ? <p className="glass-notice" data-tone="error" role="alert">{fieldErrors.district}</p> : null}
            </label>
            <label>
              Ofisler
              <input value={query} placeholder="Ofis ara" onChange={(event) => setQuery(event.target.value)} />
            </label>
            <div className={styles.picker}>
              {officesLoading ? <p className="glass-muted" role="status">Ofisler yükleniyor…</p> : null}
              {!officesLoading && officesFailed ? <p className="glass-notice" data-tone="error" role="alert">Ofis listesi alınamadı. Pencereyi kapatıp yeniden açın.</p> : null}
              {!officesLoading && !officesFailed && visibleOffices.length === 0 ? <p className="glass-muted">Ofis bulunamadı.</p> : null}
              {visibleOffices.map((office) => {
                const checked = draft.officeIds.includes(office.id);
                return (
                  <label key={office.id} className="glass-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const officeIds = checked ? draft.officeIds.filter((id) => id !== office.id) : [...draft.officeIds, office.id];
                        setDraft({ ...draft, officeIds });
                      }}
                    />
                    {office.name}
                  </label>
                );
              })}
            </div>
            <div className="glass-actions">
              <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => setDraft(null)}>Vazgeç</button>
              <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy} onClick={save}>Kaydet</button>
            </div>
          </div>
        ) : null}
      </Sheet>
      <Sheet open={removing !== null} title="Sil" onClose={() => setRemoving(null)}>
        <p>Ofisler silinmez, yalnız bölge bağlantısı kalkar.</p>
        <div className="glass-actions">
          <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => setRemoving(null)}>Vazgeç</button>
          <button className={`glass-btn-danger ${styles.tap}`} type="button" disabled={busy} onClick={remove}>Sil</button>
        </div>
      </Sheet>
    </section>
  );
}
