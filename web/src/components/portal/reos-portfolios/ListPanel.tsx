"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ExportButton, type ExportColumn } from "@/components/portal/common/ExportButton";
import { FilterBar, usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { EmptyState } from "@/components/portal/common/EmptyState";
import { officeCall, isRecord } from "@/components/portal/office/api";
import { buildXlsx } from "@/lib/xlsx";

import { CloneDraftButton } from "./CloneDraftButton";
import { ReosError, reosCall } from "./client";
import {
  LIST_FILTER_DEFAULTS,
  STATUS_CHIPS,
  STATUS_LABELS,
  VAR_YOK,
  YES_NO,
  countOf,
  dataRows,
  listedBadge,
  money,
  pageMeta,
  portfolioExportName,
  portfolioQuery,
  staleBadge,
  text,
} from "./logic";
import styles from "./reos-portfolios.module.css";

const EXPORT_COLUMNS: ExportColumn[] = [
  { key: "id", label: "Portföy Id" },
  { key: "title", label: "Başlık" },
  { key: "status_label", label: "Durumu" },
  { key: "category_name", label: "Alt tip" },
  { key: "transaction_type", label: "İşlem Tipi" },
  { key: "price", label: "Fiyat", type: "number" },
  { key: "currency", label: "Para Birimi" },
  { key: "city", label: "İl" },
  { key: "district", label: "İlçe" },
  { key: "neighborhood", label: "Mahalle" },
  { key: "office_name", label: "Ofis" },
  { key: "consultant_name", label: "Danışman" },
  { key: "contract_type", label: "Sözleşme Türü" },
  { key: "days_listed", label: "Yayında gün", type: "number" },
  { key: "days_since_update", label: "Güncellenmedi", type: "number" },
  { key: "updated_at", label: "Güncelleme", type: "date" },
];

type Lookup = { id: string; name: string };

function useLookup(path: string, officeId: number | null) {
  const [options, setOptions] = useState<Lookup[]>([]);
  useEffect(() => {
    if (path === "") {
      setOptions([]);
      return;
    }
    let cancelled = false;
    officeCall(path, officeId)
      .then((payload) => {
        if (cancelled) return;
        const list = Array.isArray(payload.data) ? payload.data : [];
        setOptions(list.flatMap((item) => {
          if (!isRecord(item)) return [];
          const id = item.id;
          const name = item.name ?? item.title;
          if ((typeof id !== "number" && typeof id !== "string") || typeof name !== "string") return [];
          return [{ id: String(id), name }];
        }));
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId]);
  return options;
}

function download(bytes: Uint8Array, name: string) {
  const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function ListPanel({
  mount,
  apiBase,
  officeId,
  mode,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  mode: "list" | "stale" | "auto";
}) {
  const filters = usePersistentFilters(`reos-portfolios-${mount}-filters`, LIST_FILTER_DEFAULTS);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const extra: Record<string, string> = mode === "stale" ? { stale: "1" } : mode === "auto" ? { auto_passived: "1" } : {};
  const query = portfolioQuery(filters.values, extra, ["export"]);
  const countries = useLookup("locations/countries", officeId);
  const cities = useLookup("locations/cities", officeId);
  const districts = useLookup(filters.values.city_id ? `locations/districts?city_id=${filters.values.city_id}` : "", officeId);
  const neighborhoods = useLookup(filters.values.district_id ? `locations/neighborhoods?district_id=${filters.values.district_id}` : "", officeId);
  const categories = useLookup(filters.values.category_root ? `categories?root=${encodeURIComponent(filters.values.category_root)}` : "categories", officeId);

  const load = useCallback(() => {
    let cancelled = false;
    setError("");
    reosCall({ apiBase, officeId, path: `portfolios?${query}` })
      .then((body) => {
        if (cancelled) return;
        setPayload(body);
        setRows(dataRows(body));
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(reason instanceof ReosError ? reason.message : "Liste alınamadı.");
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase, officeId, query]);

  useEffect(() => load(), [load, version]);

  function patch(partial: Record<string, string>) {
    filters.setValues({ ...filters.values, page: "", ...partial });
  }

  const meta = pageMeta(payload);
  const empty = mode === "stale"
    ? "Güncel olmayan portföy yok."
    : mode === "auto"
      ? "Pasife çekilen portföy yok."
      : "Bu filtreye uyan portföy yok.";

  return (
    <div className={styles.screen}>
      <div className={styles.toolbar}>
        <input
          className={styles.search}
          value={filters.values.q}
          placeholder="Ara"
          aria-label="Ara"
          onChange={(event) => patch({ q: event.target.value })}
        />
        <button className={styles.action} type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          Detaylı Filtre
        </button>
        <ListExport key={query} apiBase={apiBase} officeId={officeId} filters={filters.values} extra={extra} />
      </div>
      <div className={styles.toolbar} role="group" aria-label="Durumu">
        {STATUS_CHIPS.map((chip) => (
          <button
            key={chip.status}
            className={styles.chip}
            type="button"
            data-on={filters.values.status === chip.status ? "true" : "false"}
            onClick={() => patch({ status: filters.values.status === chip.status ? "" : chip.status })}
          >
            {`${chip.label} (${countOf(payload, chip.count)})`}
          </button>
        ))}
      </div>
      <div className={styles.sheet} data-open={open ? "true" : "false"} hidden={!open}>
        <FilterBar filterKey={`reos-portfolios-${mount}-filters`} defaults={LIST_FILTER_DEFAULTS}>
          {({ values, setValues }) => (
            <div className={styles.panel}>
              <Text label="Portföy Id" value={values.id} onChange={(id) => setValues({ ...values, id, page: "" })} />
              <Select label="Portföy Tipi" value={values.category_root} onChange={(category_root) => setValues({ ...values, category_root, category_id: "", page: "" })} options={[
                ["", "Hepsi"],
                ["arsa", "Arsa"],
                ["konut", "Konut"],
                ["ticari", "Ticari"],
                ["turistik_tesis", "Turistik Tesis"],
              ]} />
              <Select label="İşlem Tipi" value={values.transaction_type} onChange={(transaction_type) => setValues({ ...values, transaction_type, page: "" })} options={[["", "Hepsi"], ["sale", "Satılık"], ["rent", "Kiralık"]]} />
              {categories.length > 0 ? (
                <Select label="Alt tip" value={values.category_id} onChange={(category_id) => setValues({ ...values, category_id, page: "" })} options={[["", "Hepsi"], ...categories.map((item) => [item.id, item.name] as [string, string])]} />
              ) : (
                <Text label="Alt tip" value={values.category_id} onChange={(category_id) => setValues({ ...values, category_id, page: "" })} />
              )}
              <Select label="Durumu" value={values.status} onChange={(status) => setValues({ ...values, status, page: "" })} options={[["", "Hepsi"], ...STATUS_CHIPS.map((chip) => [chip.status, chip.label] as [string, string]), ["archived", "Arşiv"], ["rejected", "Reddedildi"], ["closed", "Kapandı"]]} />
              <Text label="UAVT Kodu" value={values.uavt_code} onChange={(uavt_code) => setValues({ ...values, uavt_code, page: "" })} />
              <Text label="Müşteri Id" value={values.owner_contact_id} onChange={(owner_contact_id) => setValues({ ...values, owner_contact_id, page: "" })} />
              {countries.length > 0 ? (
                <Select label="Ülke" value={values.country_id} onChange={(country_id) => setValues({ ...values, country_id, page: "" })} options={[["", "Hepsi"], ...countries.map((item) => [item.id, item.name] as [string, string])]} />
              ) : (
                <Text label="Ülke" value={values.country_id} onChange={(country_id) => setValues({ ...values, country_id, page: "" })} />
              )}
              <Select label="İl" value={values.city_id} onChange={(city_id) => setValues({ ...values, city_id, district_id: "", neighborhood_id: "", page: "" })} options={[["", "Hepsi"], ...cities.map((item) => [item.id, item.name] as [string, string])]} />
              <Select label="İlçe" value={values.district_id} onChange={(district_id) => setValues({ ...values, district_id, neighborhood_id: "", page: "" })} options={[["", "Hepsi"], ...districts.map((item) => [item.id, item.name] as [string, string])]} />
              <Select label="Mahalle" value={values.neighborhood_id} onChange={(neighborhood_id) => setValues({ ...values, neighborhood_id, page: "" })} options={[["", "Hepsi"], ...neighborhoods.map((item) => [item.id, item.name] as [string, string])]} />
              <Text label="Cadde/Sokak" value={values.street} onChange={(street) => setValues({ ...values, street, page: "" })} />
              <Text label="Site adı" value={values.site_name} onChange={(site_name) => setValues({ ...values, site_name, page: "" })} />
              <Text label="Bulunduğu Kat" value={values.floor} onChange={(floor) => setValues({ ...values, floor, page: "" })} />
              <Text label="Bina Yaşı min" value={values.building_age_min} onChange={(building_age_min) => setValues({ ...values, building_age_min, page: "" })} />
              <Text label="Bina Yaşı max" value={values.building_age_max} onChange={(building_age_max) => setValues({ ...values, building_age_max, page: "" })} />
              <Text label="Oda Sayısı" value={values.rooms} onChange={(rooms) => setValues({ ...values, rooms, page: "" })} />
              <Text label="Min m2" value={values.area_min} onChange={(area_min) => setValues({ ...values, area_min, page: "" })} />
              <Text label="Max m2" value={values.area_max} onChange={(area_max) => setValues({ ...values, area_max, page: "" })} />
              <Text label="Min Fiyat" value={values.price_min} onChange={(price_min) => setValues({ ...values, price_min, page: "" })} />
              <Text label="Max Fiyat" value={values.price_max} onChange={(price_max) => setValues({ ...values, price_max, page: "" })} />
              <Select label="Para Birimi" value={values.currency} onChange={(currency) => setValues({ ...values, currency, page: "" })} options={[["", "Hepsi"], ["TL", "TL"], ["USD", "USD"], ["EUR", "EUR"], ["GBP", "GBP"]]} />
              <Select label="Taksitli Satış" value={values.installment} onChange={(installment) => setValues({ ...values, installment, page: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
              <Select label="Takas" value={values.swap} onChange={(swap) => setValues({ ...values, swap, page: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
              <Select label="Lüks" value={values.luxury} onChange={(luxury) => setValues({ ...values, luxury, page: "" })} options={YES_NO.map((item) => [item.value, item.label])} />
              <Select label="Mevcut Kiracı" value={values.has_tenant} onChange={(has_tenant) => setValues({ ...values, has_tenant, page: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
              <Text label="Ofis" value={values.office_id} onChange={(office_id) => setValues({ ...values, office_id, page: "" })} />
              <Text label="Kullanıcı (danışman)" value={values.user_id} onChange={(user_id) => setValues({ ...values, user_id, page: "" })} />
              <Select label="EİDS Yetkilendirilmesi" value={values.eids_authorized} onChange={(eids_authorized) => setValues({ ...values, eids_authorized, page: "" })} options={YES_NO.map((item) => [item.value, item.label])} />
              <Select label="Sözleşme Türü" value={values.contract_type} onChange={(contract_type) => setValues({ ...values, contract_type, page: "" })} options={[["", "Hepsi"], ["general", "Genel Yetki"], ["exclusive", "Tek Yetki"]]} />
              <Select label="Islak İmzalı" value={values.wet_signed} onChange={(wet_signed) => setValues({ ...values, wet_signed, page: "" })} options={YES_NO.map((item) => [item.value, item.label])} />
              <Select label="Sıralama" value={values.sort} onChange={(sort) => setValues({ ...values, sort, page: "" })} options={[["", "En yeni"], ["oldest", "En eski"], ["price_asc", "Fiyat artan"], ["price_desc", "Fiyat azalan"], ["updated_asc", "Güncelleme"]]} />
            </div>
          )}
        </FilterBar>
      </div>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {rows === null ? <p className="glass-muted">Yükleniyor</p> : rows.length === 0 ? <EmptyState message={empty} /> : (
        <>
          <div className={styles.tableWrap}>
            <table className="ux-table">
              <thead>
                <tr>
                  <th>Başlık</th>
                  <th>Durumu</th>
                  <th>Fiyat</th>
                  <th>Yer</th>
                  <th>Ofis</th>
                  <th>Danışman</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={text(row, "id")}>
                    <td>{text(row, "title")}</td>
                    <td>
                      {text(row, "status_label") || STATUS_LABELS[text(row, "status")] || text(row, "status")}
                      <Age row={row} mode={mode} />
                    </td>
                    <td>{money(text(row, "price"), text(row, "currency"))}</td>
                    <td>{[text(row, "district"), text(row, "city")].filter(Boolean).join(" / ")}</td>
                    <td>{text(row, "office_name")}</td>
                    <td>{text(row, "consultant_name")}</td>
                    <td><RowActions mount={mount} apiBase={apiBase} officeId={officeId} row={row} mode={mode} onDone={() => setVersion((value) => value + 1)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.cards}>
            {rows.map((row) => (
              <article key={text(row, "id")} className={styles.card}>
                <strong>{text(row, "title")}</strong>
                <span>{text(row, "status_label") || STATUS_LABELS[text(row, "status")] || text(row, "status")}</span>
                <span>{money(text(row, "price"), text(row, "currency"))}</span>
                <span>{[text(row, "neighborhood"), text(row, "district"), text(row, "city")].filter(Boolean).join(" / ")}</span>
                <Age row={row} mode={mode} />
                <RowActions mount={mount} apiBase={apiBase} officeId={officeId} row={row} mode={mode} onDone={() => setVersion((value) => value + 1)} />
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
    </div>
  );
}

function Age({ row, mode }: { row: Record<string, unknown>; mode: "list" | "stale" | "auto" }) {
  if (mode === "list") return null;
  const listed = Number(text(row, "days_listed"));
  const since = Number(text(row, "days_since_update"));
  return (
    <span className={styles.stale}>
      {Number.isFinite(listed) && text(row, "days_listed") !== "" ? listedBadge(listed) : ""}
      {Number.isFinite(since) && text(row, "days_since_update") !== "" ? ` · ${staleBadge(since)}` : ""}
      {text(row, "updated_at") ? ` · ${text(row, "updated_at")}` : ""}
    </span>
  );
}

function RowActions({
  mount,
  apiBase,
  officeId,
  row,
  mode,
  onDone,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  row: Record<string, unknown>;
  mode: "list" | "stale" | "auto";
  onDone: () => void;
}) {
  const id = text(row, "id");
  const [note, setNote] = useState("");
  async function reactivate() {
    try {
      await reosCall({ apiBase, officeId, path: `portfolios/${id}/reactivate`, method: "POST" });
      setNote("Portföy aktif yapıldı.");
      onDone();
    } catch (error) {
      setNote(error instanceof ReosError ? error.message : "Aktif yapılamadı.");
    }
  }
  return (
    <div className={styles.rowActions}>
      {mount === "office" && id ? <Link href={`/portal/office/portfolios/${id}`}>İncele</Link> : null}
      {mount === "office" && id ? <CloneDraftButton portfolioId={id} /> : null}
      {mode === "auto" && id ? <button className={styles.action} type="button" onClick={() => void reactivate()}>Aktif Yap</button> : null}
      {note ? <span className="glass-notice">{note}</span> : null}
    </div>
  );
}

function ListExport({
  apiBase,
  officeId,
  filters,
  extra,
}: {
  apiBase: string;
  officeId: number | null;
  filters: Record<string, string>;
  extra: Record<string, string>;
}) {
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!rows || rows.length === 0) return;
    download(buildXlsx(EXPORT_COLUMNS, rows), portfolioExportName());
  }, [rows]);

  if (rows && rows.length === 0) return <p className="sk-export glass-muted">Aktarılacak kayıt yok.</p>;
  if (rows && rows.length > 0) return <ExportButton report="portfoy-listesi" columns={EXPORT_COLUMNS} rows={rows} />;

  async function run() {
    setBusy(true);
    setFailed(false);
    try {
      const body = await reosCall({
        apiBase,
        officeId,
        path: `portfolios?${portfolioQuery(filters, { ...extra, export: "1" }, ["page", "per_page"])}`,
      });
      setRows(dataRows(body));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sk-export">
      <button className="glass-btn sk-export-btn" type="button" disabled={busy} onClick={() => void run()}>
        {busy ? "Hazırlanıyor…" : "Excel'e Aktar"}
      </button>
      {failed ? <ErrorNote message="Excel dosyası hazırlanamadı. Tekrar deneyin." onRetry={() => void run()} /> : null}
    </div>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly string[])[];
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option[0] || "all"} value={option[0]}>{option[1]}</option>)}
      </select>
    </label>
  );
}
