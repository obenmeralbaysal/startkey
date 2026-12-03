"use client";

import { useEffect, useState } from "react";

import { ExportButton, type ExportColumn } from "@/components/portal/common/ExportButton";
import { buildXlsx } from "@/lib/xlsx";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { Sheet } from "@/components/portal/shell";

import { ReosError, reosCall } from "./client";
import {
  CONTRACT_FILTER_DEFAULTS,
  CONTRACT_TABS,
  YES_NO,
  contractExportName,
  contractQuery,
  countOf,
  dataRows,
  pageMeta,
  text,
} from "./logic";
import styles from "./reos-portfolios.module.css";

const COLUMNS: ExportColumn[] = [
  { key: "consultant_name", label: "Danışman" },
  { key: "customer_name", label: "Müşteri" },
  { key: "listing_no", label: "İlan No" },
  { key: "category_root", label: "Portföy Tipi" },
  { key: "portfolio_status_label", label: "Portföy Durumu" },
  { key: "contract_type_label", label: "Sözleşme Durumu" },
  { key: "starts_at", label: "Başlangıç", type: "date" },
  { key: "ends_at", label: "Bitiş", type: "date" },
  { key: "wet_signed", label: "Islak İmzalı Sözleşme" },
];

export function ContractsPanel({
  mount,
  apiBase,
  officeId,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
}) {
  const filters = usePersistentFilters(`reos-portfolios-${mount}-contracts`, CONTRACT_FILTER_DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [version, setVersion] = useState(0);
  const [exportRows, setExportRows] = useState<Record<string, unknown>[] | null>(null);
  const query = contractQuery(filters.values);

  useEffect(() => {
    let cancelled = false;
    setExportRows(null);
    reosCall({ apiBase, officeId, path: `contracts?${query}` })
      .then((body) => {
        if (cancelled) return;
        setPayload(body);
        setRows(dataRows(body));
        setError("");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(reason instanceof ReosError ? reason.message : "Sözleşmeler alınamadı.");
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase, officeId, query, version]);

  const meta = pageMeta(payload);

  return (
    <div className={styles.screen}>
      <div className={styles.tabs} role="tablist">
        {CONTRACT_TABS.map((tab) => (
          <button
            key={tab.id}
            className={styles.tab}
            type="button"
            data-on={filters.values.tab === tab.id ? "true" : "false"}
            onClick={() => filters.setValues({ ...filters.values, tab: tab.id, page: "" })}
          >
            {`${tab.label} (${countOf(payload, tab.id)})`}
          </button>
        ))}
      </div>
      <div className={styles.panel}>
        <label className={styles.field}>
          <span>Sözleşme Türü</span>
          <select value={filters.values.contract_type} onChange={(event) => filters.setValues({ ...filters.values, contract_type: event.target.value, page: "" })}>
            <option value="">Hepsi</option>
            <option value="general">Genel Yetki</option>
            <option value="exclusive">Tek Yetki</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Islak İmzalı</span>
          <select value={filters.values.wet_signed} onChange={(event) => filters.setValues({ ...filters.values, wet_signed: event.target.value, page: "" })}>
            {YES_NO.map((item) => <option key={item.label} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className={styles.field}><span>Ofis</span><input value={filters.values.office_id} onChange={(event) => filters.setValues({ ...filters.values, office_id: event.target.value, page: "" })} /></label>
        <label className={styles.field}><span>Danışman</span><input value={filters.values.user_id} onChange={(event) => filters.setValues({ ...filters.values, user_id: event.target.value, page: "" })} /></label>
        <label className={styles.field}><span>Başlangıç</span><input type="date" value={filters.values.starts_from} onChange={(event) => filters.setValues({ ...filters.values, starts_from: event.target.value, page: "" })} /></label>
        <label className={styles.field}><span>Bitiş</span><input type="date" value={filters.values.ends_to} onChange={(event) => filters.setValues({ ...filters.values, ends_to: event.target.value, page: "" })} /></label>
        <button className="glass-btn-lite" type="button" onClick={filters.clear}>Temizle</button>
      </div>
      {exportRows && exportRows.length === 0 ? <p className="sk-export glass-muted">Aktarılacak kayıt yok.</p> : null}
      {exportRows && exportRows.length > 0 ? <ExportButton report="sozlesmeler" columns={COLUMNS} rows={exportRows} /> : null}
      {exportRows === null ? (
        <button className="glass-btn sk-export-btn" type="button" onClick={() => {
          const exported = contractQuery({ ...filters.values, page: "", per_page: "", export: "1" });
          reosCall({ apiBase, officeId, path: `contracts?${exported}` })
            .then((body) => {
              const next = dataRows(body);
              setExportRows(next);
              if (next.length > 0) {
                const bytes = buildXlsx(COLUMNS, next);
                const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = contractExportName();
                link.click();
                URL.revokeObjectURL(url);
              }
            })
            .catch((reason: unknown) => setError(reason instanceof ReosError ? reason.message : "Excel dosyası hazırlanamadı."));
        }}>{"Excel'e Aktar"}</button>
      ) : null}
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {rows === null ? <p className="glass-muted">Yükleniyor</p> : rows.length === 0 ? <EmptyState message="Sözleşme yok." /> : (
        <>
          <div className={styles.tableWrap}>
            <table className="ux-table">
              <thead>
                <tr>
                  <th>Danışman</th>
                  <th>Müşteri</th>
                  <th>İlan No</th>
                  <th>Portföy Tipi</th>
                  <th>Portföy Durumu</th>
                  <th>Sözleşme Durumu</th>
                  <th>Başlangıç</th>
                  <th>Bitiş</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={text(row, "id")}>
                    <td>{text(row, "consultant_name")}</td>
                    <td>{text(row, "customer_name")}</td>
                    <td>{text(row, "listing_no")}</td>
                    <td>{text(row, "category_root")}</td>
                    <td>{text(row, "portfolio_status_label")}</td>
                    <td><span className={styles.badge}>{text(row, "contract_type_label") || (text(row, "contract_type") === "exclusive" ? "Tek Yetki" : "Genel Yetki")}</span></td>
                    <td>{text(row, "starts_at")}</td>
                    <td>{text(row, "ends_at")}</td>
                    <td>
                      {text(row, "wet_signed") === "Evet" || row.wet_signed === true ? <span className={`${styles.badge} ${styles.wet}`}>Islak İmzalı Sözleşme</span> : null}
                      <button className={styles.action} type="button" onClick={() => setEditing(row)}>Düzenle</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.cards}>
            {rows.map((row) => (
              <article key={`c-${text(row, "id")}`} className={styles.card}>
                <strong>{text(row, "customer_name") || text(row, "portfolio_title")}</strong>
                <span>{text(row, "contract_type_label")}</span>
                <span>{text(row, "consultant_name")}</span>
                <button className={styles.action} type="button" onClick={() => setEditing(row)}>Düzenle</button>
              </article>
            ))}
          </div>
        </>
      )}
      {meta.last_page > 1 ? (
        <div className={styles.pager}>
          <button className={styles.action} type="button" disabled={meta.current_page <= 1} onClick={() => filters.setValues({ ...filters.values, page: String(meta.current_page - 1) })}>Önceki</button>
          <span>{`${meta.current_page} / ${meta.last_page}`}</span>
          <button className={styles.action} type="button" disabled={meta.current_page >= meta.last_page} onClick={() => filters.setValues({ ...filters.values, page: String(meta.current_page + 1) })}>Sonraki</button>
        </div>
      ) : null}
      <ContractEdit
        row={editing}
        apiBase={apiBase}
        officeId={officeId}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          setVersion((value) => value + 1);
        }}
      />
    </div>
  );
}

function ContractEdit({
  row,
  apiBase,
  officeId,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown> | null;
  apiBase: string;
  officeId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [contractType, setContractType] = useState("");
  const [wet, setWet] = useState(false);
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!row) return;
    const type = text(row, "contract_type");
    setContractType(type === "exclusive" || type === "general" ? type : "");
    setWet(row.wet_signed === true || text(row, "wet_signed") === "Evet");
    setStarts(text(row, "starts_at").slice(0, 10));
    setEnds(text(row, "ends_at").slice(0, 10));
    setError("");
  }, [row]);

  async function save() {
    if (!row) return;
    setError("");
    try {
      await reosCall({
        apiBase,
        officeId,
        method: "PATCH",
        path: `contracts/${text(row, "id")}`,
        body: {
          contract_type: contractType === "" ? null : contractType,
          wet_signed: wet,
          starts_at: starts,
          ends_at: ends,
        },
      });
      onSaved();
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Sözleşme kaydedilemedi.");
    }
  }

  return (
    <Sheet open={row !== null} title="Düzenle" onClose={onClose}>
      <div className={styles.panel}>
        <label className={styles.field}>
          <span>Sözleşme Türü</span>
          <select value={contractType} onChange={(event) => setContractType(event.target.value)}>
            <option value="">Seçilmedi</option>
            <option value="general">Genel Yetki</option>
            <option value="exclusive">Tek Yetki</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Islak İmzalı</span>
          <input type="checkbox" checked={wet} onChange={(event) => setWet(event.target.checked)} />
        </label>
        <label className={styles.field}><span>Başlangıç</span><input type="date" value={starts} onChange={(event) => setStarts(event.target.value)} /></label>
        <label className={styles.field}><span>Bitiş</span><input type="date" value={ends} onChange={(event) => setEnds(event.target.value)} /></label>
        {error ? <ErrorNote message={error} /> : null}
        <button className="glass-btn" type="button" onClick={() => void save()}>Kaydet</button>
      </div>
    </Sheet>
  );
}
