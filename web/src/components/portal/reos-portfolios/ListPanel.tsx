"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { FilterBar, usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { EmptyState } from "@/components/portal/common/EmptyState";
import { officeCall, isRecord } from "@/components/portal/office/api";
import { officeLabel } from "@/components/portal/office/access";
import { useOffice } from "@/components/portal/office/ui";
import { buildXlsx } from "@/lib/xlsx";

import { CloneDraftButton } from "./CloneDraftButton";
import { ReosError, reosCall } from "./client";
import { EIDS_STATE_OPTIONS, eidsHidden, eidsRowView, eidsStatePill, eidsWarningCount } from "./eids-fields";
import { ConsultantField, useConsultants, useHqOffices, type Choice } from "./lookups";
import {
  CONTRACT_TYPE_CHIPS,
  PANEL_PREFIX,
  STATUS_CHIPS,
  VAR_YOK,
  YES_NO,
  activeFilterCount,
  activeFilterLabel,
  contractTypeLabel,
  countOf,
  dataRows,
  filteredEmptyMessage,
  formatDisplayDate,
  listPanelDefaults,
  listedBadge,
  money,
  pageMeta,
  panelStorageKey,
  PORTFOLIO_EXPORT_COLUMNS,
  portfolioExportName,
  portfolioExportRow,
  portfolioQuery,
  portfolioStatusLabel,
  staleBadge,
  text,
  truncationNotice,
  unprefixedFilters,
} from "./logic";
import styles from "./reos-portfolios.module.css";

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
  readOnly = false,
  onlyOwn = false,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  mode: "list" | "stale" | "auto";
  readOnly?: boolean;
  onlyOwn?: boolean;
}) {
  const panel = mode === "stale" ? "guncel-olmayanlar" : mode === "auto" ? "pasife-cekilenler" : "liste";
  const prefix = PANEL_PREFIX[panel];
  const defaults = useMemo(() => listPanelDefaults(panel), [panel]);
  const filters = usePersistentFilters(panelStorageKey(mount, panel), defaults);
  const office = useOffice();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const logical = unprefixedFilters(prefix, filters.values);
  const extra: Record<string, string> = mode === "stale" ? { stale: "1" } : mode === "auto" ? { auto_passived: "1" } : {};
  if (onlyOwn && mount === "office") extra.scope = "mine";
  const query = portfolioQuery(logical, extra, ["export"]);
  const cities = useLookup("locations/cities", officeId);
  const districts = useLookup(logical.city_id ? `locations/districts?city_id=${logical.city_id}` : "", officeId);
  const neighborhoods = useLookup(logical.district_id ? `locations/neighborhoods?district_id=${logical.district_id}` : "", officeId);
  const categories = useLookup(logical.category_root ? `categories?root=${encodeURIComponent(logical.category_root)}` : "", officeId);
  const hqOffices = useHqOffices(mount === "hq");
  const consultants = useConsultants(mount, officeId, logical.office_id ?? "");
  const active = activeFilterCount(filters.values, defaults);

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
    const next = { ...filters.values, [`${prefix}page`]: "" };
    for (const [key, value] of Object.entries(partial)) next[`${prefix}${key}`] = value;
    filters.setValues(next);
  }

  const meta = pageMeta(payload);
  const shown = rows ?? [];
  const empty = filteredEmptyMessage(
    active,
    mode === "stale" ? "Güncel olmayan portföy yok." : mode === "auto" ? "Pasife çekilen portföy yok." : "Bu filtreye uyan portföy yok.",
  );
  const chip = filters.values[`${prefix}contract_type`] ?? "";
  const expiring = filters.values[`${prefix}eids_expiring`] === "1";
  const warningCount = eidsWarningCount(payload);

  return (
    <div className={styles.screen}>
      {warningCount > 0 ? (
        <button className={styles.band} type="button" onClick={() => patch({ eids_expiring: "1" })}>
          {`${warningCount} portföyün yetkisi 30 gün içinde bitiyor.`}
        </button>
      ) : null}
      <div className={styles.toolbar}>
        <input
          className={styles.search}
          value={filters.values[`${prefix}q`] ?? ""}
          placeholder="Ara"
          aria-label="Ara"
          onChange={(event) => patch({ q: event.target.value })}
        />
        <button className={styles.action} type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          Detaylı Filtre
        </button>
        {active > 0 ? (
          <button className={styles.action} type="button" onClick={filters.clear}>{activeFilterLabel(active)}</button>
        ) : null}
        <ListExport key={query} apiBase={apiBase} officeId={officeId} filters={logical} extra={extra} />
        <button
          className={styles.chip}
          type="button"
          data-on={expiring ? "true" : "false"}
          onClick={() => patch({ eids_expiring: expiring ? "" : "1" })}
        >
          Yetkisi Bitecek (30 gün)
        </button>
      </div>
      {mode === "list" ? (
        <div className={styles.toolbar} role="group" aria-label="Sözleşme Türü">
          {CONTRACT_TYPE_CHIPS.map((item) => (
            <button
              key={item.id}
              className={styles.chip}
              type="button"
              data-on={chip === item.id ? "true" : "false"}
              onClick={() => patch({ contract_type: chip === item.id ? "" : item.id })}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {mode === "list" ? (
        <div className={styles.toolbar} role="group" aria-label="Durumu">
          {STATUS_CHIPS.map((item) => (
            <button
              key={item.status}
              className={styles.chip}
              type="button"
              data-on={filters.values[`${prefix}status`] === item.status ? "true" : "false"}
              onClick={() => patch({ status: filters.values[`${prefix}status`] === item.status ? "" : item.status })}
            >
              {`${item.label} (${countOf(payload, item.count)})`}
            </button>
          ))}
        </div>
      ) : null}
      <div className={styles.sheet} data-open={open ? "true" : "false"} hidden={!open}>
        <div className={styles.sheetTop}>
          <button className={styles.action} type="button" onClick={() => setOpen(false)}>Kapat</button>
        </div>
        <div className={styles.sheetBody}>
          <FilterBar filterKey={panelStorageKey(mount, panel)} defaults={defaults}>
            {({ values, setValues }) => (
              <div className={styles.panel}>
                <Text label="Portföy Id" value={values[`${prefix}id`] ?? ""} onChange={(id) => setValues({ ...values, [`${prefix}id`]: id, [`${prefix}page`]: "" })} />
                <Select label="Portföy Tipi" value={values[`${prefix}category_root`] ?? ""} onChange={(category_root) => setValues({ ...values, [`${prefix}category_root`]: category_root, [`${prefix}category_id`]: "", [`${prefix}page`]: "" })} options={[
                  ["", "Hepsi"],
                  ["arsa", "Arsa"],
                  ["konut", "Konut"],
                  ["ticari", "Ticari"],
                  ["turistik_tesis", "Turistik Tesis"],
                ]} />
                <Select label="İşlem Tipi" value={values[`${prefix}transaction_type`] ?? ""} onChange={(transaction_type) => setValues({ ...values, [`${prefix}transaction_type`]: transaction_type, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ["sale", "Satılık"], ["rent", "Kiralık"]]} />
                {categories.length > 0 ? (
                  <Select label="Alt tip" value={values[`${prefix}category_id`] ?? ""} onChange={(category_id) => setValues({ ...values, [`${prefix}category_id`]: category_id, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ...categories.map((item) => [item.id, item.name] as [string, string])]} />
                ) : (
                  <p className={styles.field}>Önce portföy tipini seçin</p>
                )}
                <Select label="Durumu" value={values[`${prefix}status`] ?? ""} onChange={(status) => setValues({ ...values, [`${prefix}status`]: status, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ...STATUS_CHIPS.map((item) => [item.status, item.label] as [string, string]), ["archived", "Arşiv"], ["rejected", "Reddedildi"], ["closed", "Kapandı"]]} />
                <Text label="UAVT Kodu" value={values[`${prefix}uavt_code`] ?? ""} onChange={(uavt_code) => setValues({ ...values, [`${prefix}uavt_code`]: uavt_code, [`${prefix}page`]: "" })} />
                <Text label="Müşteri Id" value={values[`${prefix}owner_contact_id`] ?? ""} onChange={(owner_contact_id) => setValues({ ...values, [`${prefix}owner_contact_id`]: owner_contact_id, [`${prefix}page`]: "" })} />
                <Select label="İl" value={values[`${prefix}city_id`] ?? ""} onChange={(city_id) => setValues({ ...values, [`${prefix}city_id`]: city_id, [`${prefix}district_id`]: "", [`${prefix}neighborhood_id`]: "", [`${prefix}page`]: "" })} options={[["", "Hepsi"], ...cities.map((item) => [item.id, item.name] as [string, string])]} />
                <Select label="İlçe" value={values[`${prefix}district_id`] ?? ""} onChange={(district_id) => setValues({ ...values, [`${prefix}district_id`]: district_id, [`${prefix}neighborhood_id`]: "", [`${prefix}page`]: "" })} options={[["", "Hepsi"], ...districts.map((item) => [item.id, item.name] as [string, string])]} />
                <Select label="Mahalle" value={values[`${prefix}neighborhood_id`] ?? ""} onChange={(neighborhood_id) => setValues({ ...values, [`${prefix}neighborhood_id`]: neighborhood_id, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ...neighborhoods.map((item) => [item.id, item.name] as [string, string])]} />
                <Text label="Cadde/Sokak" value={values[`${prefix}street`] ?? ""} onChange={(street) => setValues({ ...values, [`${prefix}street`]: street, [`${prefix}page`]: "" })} />
                <Text label="Site adı" value={values[`${prefix}site_name`] ?? ""} onChange={(site_name) => setValues({ ...values, [`${prefix}site_name`]: site_name, [`${prefix}page`]: "" })} />
                <Text label="Bulunduğu Kat" value={values[`${prefix}floor`] ?? ""} onChange={(floor) => setValues({ ...values, [`${prefix}floor`]: floor, [`${prefix}page`]: "" })} />
                <Text label="Bina Yaşı min" value={values[`${prefix}building_age_min`] ?? ""} onChange={(building_age_min) => setValues({ ...values, [`${prefix}building_age_min`]: building_age_min, [`${prefix}page`]: "" })} />
                <Text label="Bina Yaşı max" value={values[`${prefix}building_age_max`] ?? ""} onChange={(building_age_max) => setValues({ ...values, [`${prefix}building_age_max`]: building_age_max, [`${prefix}page`]: "" })} />
                <Text label="Oda Sayısı" value={values[`${prefix}rooms`] ?? ""} onChange={(rooms) => setValues({ ...values, [`${prefix}rooms`]: rooms, [`${prefix}page`]: "" })} />
                <Text label="Min m2" value={values[`${prefix}area_min`] ?? ""} onChange={(area_min) => setValues({ ...values, [`${prefix}area_min`]: area_min, [`${prefix}page`]: "" })} />
                <Text label="Max m2" value={values[`${prefix}area_max`] ?? ""} onChange={(area_max) => setValues({ ...values, [`${prefix}area_max`]: area_max, [`${prefix}page`]: "" })} />
                <Text label="Min Fiyat" value={values[`${prefix}price_min`] ?? ""} onChange={(price_min) => setValues({ ...values, [`${prefix}price_min`]: price_min, [`${prefix}page`]: "" })} />
                <Text label="Max Fiyat" value={values[`${prefix}price_max`] ?? ""} onChange={(price_max) => setValues({ ...values, [`${prefix}price_max`]: price_max, [`${prefix}page`]: "" })} />
                <Select label="Para Birimi" value={values[`${prefix}currency`] ?? ""} onChange={(currency) => setValues({ ...values, [`${prefix}currency`]: currency, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ["TL", "TL"], ["USD", "USD"], ["EUR", "EUR"], ["GBP", "GBP"]]} />
                <Select label="Taksitli Satış" value={values[`${prefix}installment`] ?? ""} onChange={(installment) => setValues({ ...values, [`${prefix}installment`]: installment, [`${prefix}page`]: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
                <Select label="Takas" value={values[`${prefix}swap`] ?? ""} onChange={(swap) => setValues({ ...values, [`${prefix}swap`]: swap, [`${prefix}page`]: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
                <Select label="Lüks" value={values[`${prefix}luxury`] ?? ""} onChange={(luxury) => setValues({ ...values, [`${prefix}luxury`]: luxury, [`${prefix}page`]: "" })} options={YES_NO.map((item) => [item.value, item.label])} />
                <Select label="Mevcut Kiracı" value={values[`${prefix}has_tenant`] ?? ""} onChange={(has_tenant) => setValues({ ...values, [`${prefix}has_tenant`]: has_tenant, [`${prefix}page`]: "" })} options={VAR_YOK.map((item) => [item.value, item.label])} />
                <PartySelect
                  label="Ofis"
                  value={values[`${prefix}office_id`] ?? ""}
                  options={hqOffices}
                  lockedName={mount === "office" ? officeLabel(office.office) : ""}
                  onChange={(office_id) => setValues({ ...values, [`${prefix}office_id`]: office_id, [`${prefix}user_id`]: "", [`${prefix}page`]: "" })}
                />
                <ConsultantField
                  value={values[`${prefix}user_id`] ?? ""}
                  lookup={consultants}
                  onChange={(user_id) => setValues({ ...values, [`${prefix}user_id`]: user_id, [`${prefix}page`]: "" })}
                />
                <Select label="EİDS durumu" value={values[`${prefix}eids_state`] ?? ""} onChange={(eids_state) => setValues({ ...values, [`${prefix}eids_state`]: eids_state, [`${prefix}page`]: "" })} options={EIDS_STATE_OPTIONS.map((item) => [item[0], item[1]])} />
                <label className={styles.field}>
                  <span>Yetki bitişi (en erken)</span>
                  <input type="date" value={values[`${prefix}eids_expires_after`] ?? ""} onChange={(event) => setValues({ ...values, [`${prefix}eids_expires_after`]: event.target.value, [`${prefix}page`]: "" })} />
                </label>
                <label className={styles.field}>
                  <span>Yetki bitişi (en geç)</span>
                  <input type="date" value={values[`${prefix}eids_expires_before`] ?? ""} onChange={(event) => setValues({ ...values, [`${prefix}eids_expires_before`]: event.target.value, [`${prefix}page`]: "" })} />
                </label>
                <Select label="Sözleşme Türü" value={values[`${prefix}contract_type`] ?? ""} onChange={(contract_type) => setValues({ ...values, [`${prefix}contract_type`]: contract_type, [`${prefix}page`]: "" })} options={[["", "Hepsi"], ["general", "Genel Yetki"], ["exclusive", "Tek Yetki"], ["none", "Sözleşmesiz"]]} />
                <Select label="Islak İmzalı" value={values[`${prefix}wet_signed`] ?? ""} onChange={(wet_signed) => setValues({ ...values, [`${prefix}wet_signed`]: wet_signed, [`${prefix}page`]: "" })} options={YES_NO.map((item) => [item.value, item.label])} />
                <Select label="Sıralama" value={values[`${prefix}sort`] ?? ""} onChange={(sort) => setValues({ ...values, [`${prefix}sort`]: sort, [`${prefix}page`]: "" })} options={[["", "En yeni"], ["oldest", "En eski"], ["price_asc", "Fiyat artan"], ["price_desc", "Fiyat azalan"], ["updated_asc", "Güncelleme"]]} />
              </div>
            )}
          </FilterBar>
        </div>
        <div className={styles.sheetBottom}>
          <button className={styles.action} type="button" onClick={() => setOpen(false)}>{`${meta.total} sonucu göster`}</button>
        </div>
      </div>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {rows === null ? <p className="glass-muted">Yükleniyor</p> : shown.length === 0 ? <EmptyState message={empty} /> : (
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
                  <th>EİDS</th>
                  <th>Yetkinin Biteceği Tarih</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={text(row, "id")}>
                    <td>{text(row, "title")}</td>
                    <td>
                      {portfolioStatusLabel(text(row, "status"), text(row, "status_label"))}
                      {text(row, "contract_type") === "exclusive" ? <span className={styles.badge}>Tek Yetki</span> : null}
                      <Age row={row} mode={mode} />
                    </td>
                    <td>{money(text(row, "price"), text(row, "currency"))}</td>
                    <td>{[text(row, "district"), text(row, "city")].filter(Boolean).join(" / ")}</td>
                    <td>{text(row, "office_name")}</td>
                    <td>{text(row, "consultant_name")}</td>
                    <td><EidsMarks row={row} /></td>
                    <td>{eidsRowView(row).date}</td>
                    <td><RowActions mount={mount} apiBase={apiBase} officeId={officeId} row={row} mode={mode} readOnly={readOnly} onDone={() => setVersion((value) => value + 1)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.cards}>
            {shown.map((row) => (
              <article key={text(row, "id")} className={styles.card}>
                <strong>{text(row, "title")}</strong>
                <span>{portfolioStatusLabel(text(row, "status"), text(row, "status_label"))}</span>
                {text(row, "contract_type") === "exclusive" ? <span className={styles.badge}>Tek Yetki</span> : null}
                <span>{contractTypeLabel(text(row, "contract_type"))}</span>
                <span>{money(text(row, "price"), text(row, "currency"))}</span>
                <span>{[text(row, "neighborhood"), text(row, "district"), text(row, "city")].filter(Boolean).join(" / ")}</span>
                <EidsMarks row={row} />
                <span>{`Yetkinin Biteceği Tarih: ${eidsRowView(row).date}`}</span>
                <Age row={row} mode={mode} />
                <RowActions mount={mount} apiBase={apiBase} officeId={officeId} row={row} mode={mode} readOnly={readOnly} onDone={() => setVersion((value) => value + 1)} />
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
    </div>
  );
}

function EidsMarks({ row }: { row: Record<string, unknown> }) {
  const view = eidsRowView(row);
  const pill = eidsStatePill(row);
  const legacyExempt = row.eids_status === "exempt" && !eidsHidden(row);
  if (!pill && !legacyExempt && !view.authorized && !view.warningText && !view.expired) return null;
  return (
    <span className={styles.rowActions}>
      {pill ? <span className={styles.badge} data-eids-state={pill === "Muaf" ? "exempt" : "legacy_exempt"}>{pill}</span> : null}
      {!pill && !legacyExempt && view.authorized ? <span className={styles.badge} aria-label="EİDS yetkilendirildi">✓</span> : null}
      {view.warningText ? <span className={`${styles.badge} ${styles.badgeWarn}`}>{view.warningText}</span> : null}
      {view.expired ? <span className={`${styles.badge} ${styles.badgeDanger}`}>Yetki süresi doldu</span> : null}
    </span>
  );
}

function Age({ row, mode }: { row: Record<string, unknown>; mode: "list" | "stale" | "auto" }) {
  if (mode === "list") return null;
  const listed = Number(text(row, "days_listed"));
  const since = Number(text(row, "days_since_update"));
  const updated = formatDisplayDate(text(row, "updated_at"));
  return (
    <span className={styles.stale}>
      {Number.isFinite(listed) && text(row, "days_listed") !== "" ? listedBadge(listed) : ""}
      {Number.isFinite(since) && text(row, "days_since_update") !== "" ? ` · ${staleBadge(since)}` : ""}
      {updated ? ` · ${updated}` : ""}
    </span>
  );
}

function RowActions({
  mount,
  apiBase,
  officeId,
  row,
  mode,
  readOnly,
  onDone,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  row: Record<string, unknown>;
  mode: "list" | "stale" | "auto";
  readOnly: boolean;
  onDone: () => void;
}) {
  const id = text(row, "id");
  const [note, setNote] = useState("");
  async function reactivate() {
    try {
      await reosCall({ apiBase, officeId, path: `portfolios/${id}/reactivate`, method: "POST" });
      setNote("Portföy aktif yapıldı.");
      onDone();
    } catch (reason) {
      setNote(reason instanceof ReosError ? reason.message : "Aktif yapılamadı.");
    }
  }
  return (
    <div className={styles.rowActions}>
      {mount === "office" && id ? <Link className={styles.action} href={`/portal/office/portfolios/${id}`}>İncele</Link> : null}
      {mount === "office" && id ? <CloneDraftButton portfolioId={id} /> : null}
      {mode === "auto" && id && !readOnly ? <button className={styles.action} type="button" onClick={() => void reactivate()}>Aktif Yap</button> : null}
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
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [notice, setNotice] = useState("");

  async function run() {
    setBusy(true);
    setFailed(false);
    setEmpty(false);
    setNotice("");
    try {
      const body = await reosCall({
        apiBase,
        officeId,
        path: `portfolios?${portfolioQuery(filters, { ...extra, export: "1" }, ["page", "per_page"])}`,
      });
      const next = dataRows(body);
      if (next.length === 0) {
        setEmpty(true);
        return;
      }
      download(buildXlsx(PORTFOLIO_EXPORT_COLUMNS, next.map(portfolioExportRow)), portfolioExportName());
      setNotice(truncationNotice(body));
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
      {empty ? <p className="sk-export glass-muted">Aktarılacak kayıt yok.</p> : null}
      {notice ? <p className="glass-notice">{notice}</p> : null}
      {failed ? <ErrorNote message="Excel dosyası hazırlanamadı. Tekrar deneyin." onRetry={() => void run()} /> : null}
    </div>
  );
}

function PartySelect({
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
        <select value="" disabled>
          <option value="">{lockedName}</option>
        </select>
      </label>
    );
  }
  if (options === null) {
    return (
      <label className={styles.field}>
        <span>{label}</span>
        <select disabled value=""><option value="">Yükleniyor</option></select>
      </label>
    );
  }
  if (options.length === 0) {
    return <Text label={label} value={value} onChange={onChange} />;
  }
  return (
    <Select
      label={label}
      value={value}
      onChange={onChange}
      options={[["", "Hepsi"], ...options.map((item) => [item.id, item.name] as [string, string])]}
    />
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
