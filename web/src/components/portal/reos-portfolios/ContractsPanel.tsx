"use client";

import { useEffect, useMemo, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { buildXlsx } from "@/lib/xlsx";
import { officeLabel } from "@/components/portal/office/access";
import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";

import { ReosError, reosCall } from "./client";
import { useConsultants, useHqOffices, type Choice } from "./lookups";
import {
  CONTRACT_TABS,
  CONTRACT_TYPE_CHIPS,
  CONTRACT_URL_ALIAS,
  PANEL_PREFIX,
  YES_NO,
  activeFilterCount,
  activeFilterLabel,
  contractExportName,
  contractPanelDefaults,
  contractQuery,
  contractTypeLabel,
  countOf,
  dataRows,
  filteredEmptyMessage,
  formatDisplayDate,
  keepUncontracted,
  omitUncontracted,
  pageMeta,
  panelStorageKey,
  text,
  truncationNotice,
  unprefixedFilters,
} from "./logic";
import styles from "./reos-portfolios.module.css";

const COLUMNS = [
  { key: "consultant_name", label: "Danışman" },
  { key: "customer_name", label: "Müşteri" },
  { key: "listing_no", label: "İlan No" },
  { key: "category_root", label: "Portföy Tipi" },
  { key: "portfolio_status_label", label: "Portföy Durumu" },
  { key: "contract_type_label", label: "Sözleşme Durumu" },
  { key: "starts_at", label: "Başlangıç", type: "date" as const },
  { key: "ends_at", label: "Bitiş", type: "date" as const },
  { key: "wet_signed", label: "Islak İmzalı Sözleşme" },
];

export function ContractsPanel({
  mount,
  apiBase,
  officeId,
  readOnly = false,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  readOnly?: boolean;
}) {
  const defaults = useMemo(() => contractPanelDefaults(), []);
  const filters = usePersistentFilters(panelStorageKey(mount, "sozlesmeler"), defaults);
  const office = useOffice();
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [emptyExport, setEmptyExport] = useState(false);
  const prefix = PANEL_PREFIX.sozlesmeler;
  const logical = unprefixedFilters(prefix, filters.values, CONTRACT_URL_ALIAS);
  const query = contractQuery(omitUncontracted(logical));
  const hqOffices = useHqOffices(mount === "hq");
  const consultants = useConsultants(mount, officeId, logical.office_id ?? "");
  const active = activeFilterCount(filters.values, defaults);
  const shown = keepUncontracted(rows ?? [], logical.contract_type ?? "");

  useEffect(() => {
    let cancelled = false;
    setNotice("");
    setEmptyExport(false);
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
  const currentTab = filters.values.ctab || "owner_sale";

  function patch(partial: Record<string, string>) {
    const next = { ...filters.values, [`${prefix}page`]: "" };
    for (const [key, value] of Object.entries(partial)) {
      next[key === "tab" ? "ctab" : `${prefix}${key}`] = value;
    }
    filters.setValues(next);
  }

  async function exportRows() {
    setError("");
    setNotice("");
    setEmptyExport(false);
    try {
      const exported = contractQuery(omitUncontracted({ ...logical, page: "", per_page: "", export: "1" }));
      const body = await reosCall({ apiBase, officeId, path: `contracts?${exported}` });
      const next = keepUncontracted(dataRows(body), logical.contract_type ?? "");
      if (next.length === 0) {
        setEmptyExport(true);
        return;
      }
      const bytes = buildXlsx(COLUMNS, next);
      const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = contractExportName();
      link.click();
      URL.revokeObjectURL(url);
      setNotice(truncationNotice(body));
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Excel dosyası hazırlanamadı.");
    }
  }

  return (
    <div className={styles.screen}>
      <div className={styles.tabs} role="tablist">
        {CONTRACT_TABS.map((tab) => (
          <button
            key={tab.id}
            className={styles.tab}
            type="button"
            data-on={currentTab === tab.id ? "true" : "false"}
            onClick={() => patch({ tab: tab.id })}
          >
            {`${tab.label} (${countOf(payload, tab.id)})`}
          </button>
        ))}
      </div>
      <div className={styles.toolbar} role="group" aria-label="Sözleşme Türü">
        {CONTRACT_TYPE_CHIPS.map((item) => (
          <button
            key={item.id}
            className={styles.chip}
            type="button"
            data-on={logical.contract_type === item.id ? "true" : "false"}
            onClick={() => patch({ contract_type: logical.contract_type === item.id ? "" : item.id })}
          >
            {item.label}
          </button>
        ))}
        {active > 0 ? <button className={styles.action} type="button" onClick={filters.clear}>{activeFilterLabel(active)}</button> : null}
      </div>
      <div className={styles.panel}>
        <label className={styles.field}>
          <span>Islak İmzalı</span>
          <select value={logical.wet_signed ?? ""} onChange={(event) => patch({ wet_signed: event.target.value })}>
            {YES_NO.map((item) => <option key={item.label} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <ChoiceField label="Ofis" value={logical.office_id ?? ""} options={hqOffices} lockedName={mount === "office" ? officeLabel(office.office) : ""} onChange={(office_id) => patch({ office_id, user_id: "" })} />
        <ChoiceField label="Danışman" value={logical.user_id ?? ""} options={consultants} onChange={(user_id) => patch({ user_id })} />
        <label className={styles.field}><span>Başlangıç</span><input type="date" value={logical.starts_from ?? ""} onChange={(event) => patch({ starts_from: event.target.value })} /></label>
        <label className={styles.field}><span>Bitiş</span><input type="date" value={logical.ends_to ?? ""} onChange={(event) => patch({ ends_to: event.target.value })} /></label>
        <button className="glass-btn-lite" type="button" onClick={filters.clear}>Temizle</button>
      </div>
      {emptyExport ? <p className="sk-export glass-muted">Aktarılacak kayıt yok.</p> : null}
      {notice ? <p className="glass-notice">{notice}</p> : null}
      <button className="glass-btn sk-export-btn" type="button" onClick={() => void exportRows()}>{"Excel'e Aktar"}</button>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {rows === null ? <p className="glass-muted">Yükleniyor</p> : shown.length === 0 ? <EmptyState message={filteredEmptyMessage(active, "Sözleşme yok.")} /> : (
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
                {shown.map((row) => (
                  <tr key={text(row, "id")}>
                    <td>{text(row, "consultant_name")}</td>
                    <td>{text(row, "customer_name")}</td>
                    <td>{text(row, "listing_no")}</td>
                    <td>{text(row, "category_root")}</td>
                    <td>{text(row, "portfolio_status_label")}</td>
                    <td><span className={styles.badge}>{contractTypeLabel(text(row, "contract_type"))}</span></td>
                    <td>{formatDisplayDate(text(row, "starts_at"))}</td>
                    <td>{formatDisplayDate(text(row, "ends_at"))}</td>
                    <td>
                      {text(row, "wet_signed") === "Evet" || row.wet_signed === true ? <span className={`${styles.badge} ${styles.wet}`}>Islak İmzalı Sözleşme</span> : null}
                      {readOnly ? null : <button className={styles.action} type="button" onClick={() => setEditing(row)}>Düzenle</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.cards}>
            {shown.map((row) => (
              <article key={`c-${text(row, "id")}`} className={styles.card}>
                <strong>{text(row, "customer_name") || text(row, "portfolio_title")}</strong>
                <span>{contractTypeLabel(text(row, "contract_type"))}</span>
                <span>{text(row, "listing_no") ? `İlan No ${text(row, "listing_no")}` : ""}</span>
                <span>{`Bitiş ${formatDisplayDate(text(row, "ends_at"))}`}</span>
                <span>{text(row, "consultant_name")}</span>
                {text(row, "wet_signed") === "Evet" || row.wet_signed === true ? <span className={`${styles.badge} ${styles.wet}`}>Islak İmzalı Sözleşme</span> : null}
                {readOnly ? null : <button className={styles.action} type="button" onClick={() => setEditing(row)}>Düzenle</button>}
              </article>
            ))}
          </div>
        </>
      )}
      {meta.last_page > 1 ? (
        <div className={styles.pager}>
          <button className={styles.action} type="button" disabled={meta.current_page <= 1} onClick={() => filters.setValues({ ...filters.values, [`${prefix}page`]: String(meta.current_page - 1) })}>Önceki</button>
          <span>{`${meta.current_page} / ${meta.last_page}`}</span>
          <button className={styles.action} type="button" disabled={meta.current_page >= meta.last_page} onClick={() => filters.setValues({ ...filters.values, [`${prefix}page`]: String(meta.current_page + 1) })}>Sonraki</button>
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

function ChoiceField({
  label,
  value,
  options,
  lockedName = "",
  onChange,
}: {
  label: string;
  value: string;
  options: Choice[] | null;
  lockedName?: string;
  onChange: (value: string) => void;
}) {
  if (lockedName !== "") {
    return (
      <label className={styles.field}>
        <span>{label}</span>
        <select value="" disabled><option value="">{lockedName}</option></select>
      </label>
    );
  }
  if (options === null) {
    return <label className={styles.field}><span>{label}</span><select disabled value=""><option value="">Yükleniyor</option></select></label>;
  }
  if (options.length === 0) {
    return (
      <label className={styles.field}>
        <span>{label}</span>
        <input value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  }
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Hepsi</option>
        {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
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
