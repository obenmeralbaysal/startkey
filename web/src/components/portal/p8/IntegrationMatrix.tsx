"use client";

import { useEffect, useMemo, useState } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { officeRows } from "@/components/portal/desk/ekip/api";
import { officeCall, rows, text } from "@/components/portal/office/api";
import { ConfirmDialog, PageFrame, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { Icon } from "@/components/portal/shell";
import {
  DRY_RUN_NOTICE,
  INTEGRATION_EXPORT_REPORT,
  LISTING_OPTIONS,
  STATUS_FILTERS,
  defaultPortalSelection,
  defaultScope,
  emptyIntegrationFilters,
  historyText,
  integrationExport,
  isDryRun,
  orderCells,
  parseChannels,
  parseDetail,
  parseMatrix,
  parseQueueOutcomes,
  publicationDetailPath,
  publicationListPath,
  publicationQueuePath,
  publicationRetryPath,
  queueOutcomeText,
  showOfficeFilter,
  showPublish,
  showRetry,
  statusIcon,
  statusLabel,
  type IntegrationAudience,
  type IntegrationFilters,
  type MatrixPage,
  type MatrixRow,
  type PortalCell,
  type PortalChannel,
  type QueueOutcome,
} from "@/lib/p8-integration";

export function IntegrationMatrix({ audience, canWrite }: { audience: IntegrationAudience; canWrite: boolean }) {
  const { officeId } = useOffice();
  const defaults = useMemo(() => emptyIntegrationFilters(defaultScope(audience)), [audience]);
  const filterKey = `p8-entegrasyon-${audience}`;
  const filters = usePersistentFilters(filterKey, defaults);
  const signature = JSON.stringify(filters.values);
  const [page, setPage] = useState(1);
  const [seen, setSeen] = useState(signature);
  const [channels, setChannels] = useState<PortalChannel[]>([]);
  const [channelError, setChannelError] = useState("");
  const [matrix, setMatrix] = useState<MatrixPage | null>(null);
  const [matrixError, setMatrixError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  if (seen !== signature) {
    setSeen(signature);
    if (page !== 1) setPage(1);
  }

  useEffect(() => {
    let cancelled = false;
    setChannelError("");
    officeCall("portal-channels", officeId)
      .then((payload) => {
        if (!cancelled) setChannels(parseChannels(payload));
      })
      .catch((error: unknown) => {
        if (!cancelled) setChannelError(messageOf(error, "Portallar alınamadı."));
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, reloadToken]);

  useEffect(() => {
    let cancelled = false;
    setMatrixError("");
    const path = publicationListPath(filters.values, page, showOfficeFilter(audience));
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) setMatrix(parseMatrix(payload));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMatrix(null);
          setMatrixError(messageOf(error, "Yayın durumu alınamadı."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, audience, filters.values, page, signature, reloadToken]);

  const listed = matrix?.rows ?? [];
  const exported = integrationExport(listed, channels);
  const officeColumn = showOfficeFilter(audience);
  const heads = channels.length > 0 ? channels : (listed[0]?.portals ?? []);
  const columnCount = 2 + (officeColumn ? 1 : 0) + Math.max(heads.length, 1);

  return (
    <PageFrame title="Entegrasyon Takip">
      {isDryRun(channels) ? <p className="glass-notice p8-banner" role="status">{DRY_RUN_NOTICE}</p> : null}
      {channelError ? <ErrorNote message={channelError} onRetry={() => setReloadToken((value) => value + 1)} /> : null}
      <FilterBar filterKey={filterKey} defaults={defaults}>
        {(controls) => <FilterFields audience={audience} values={controls.values} setValues={controls.setValues} />}
      </FilterBar>
      {matrix ? <ExportButton report={INTEGRATION_EXPORT_REPORT} columns={exported.columns} rows={exported.rows} /> : null}
      {matrixError ? <ErrorNote message={matrixError} onRetry={() => setReloadToken((value) => value + 1)} /> : null}
      {matrix && listed.length === 0 ? <EmptyState message="Bu süzgeçte portföy yok." hint="Filtreleri temizleyip yeniden bakabilirsiniz." /> : null}
      {matrix === null && !matrixError ? <p className="glass-muted">Yükleniyor…</p> : null}
      {listed.length > 0 ? (
        <div className="p8-scroll">
          <table className="p8-matrix ux-table">
            <thead>
              <tr>
                <th>Portföy</th>
                <th>İntranet No</th>
                {officeColumn ? <th>Ofis</th> : null}
                {heads.map((channel) => <th key={channel.key}>{channel.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {listed.map((row) => (
                <MatrixRowView
                  key={row.portfolio.id}
                  row={row}
                  cells={orderCells(row.portals, channels)}
                  open={openId === row.portfolio.id}
                  officeColumn={officeColumn}
                  columnCount={columnCount}
                  channels={channels}
                  canWrite={canWrite}
                  onToggle={() => setOpenId((current) => (current === row.portfolio.id ? null : row.portfolio.id))}
                  onChanged={() => setReloadToken((value) => value + 1)}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {matrix && matrix.totalPages > 1 ? (
        <nav className="p8-pager" aria-label="Sayfalar">
          <button className="glass-btn-lite" type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Önceki</button>
          <span>{page} / {matrix.totalPages}</span>
          <button className="glass-btn-lite" type="button" disabled={page >= matrix.totalPages} onClick={() => setPage((value) => value + 1)}>Sonraki</button>
        </nav>
      ) : null}
    </PageFrame>
  );
}

export function PortalPublishPanel({
  portfolioId,
  channels,
  canWrite,
  onDone,
}: {
  portfolioId: string;
  channels: readonly PortalChannel[];
  canWrite: boolean;
  onDone: () => void;
}) {
  const { officeId } = useOffice();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(() => defaultPortalSelection(channels));
  const [outcomes, setOutcomes] = useState<QueueOutcome[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!showPublish(canWrite)) return null;

  async function send() {
    if (picked.length === 0 || busy) return;
    setBusy(true);
    setError("");
    try {
      const payload = await officeCall(publicationQueuePath(portfolioId), officeId, { method: "POST", body: { portals: picked } });
      setOutcomes(parseQueueOutcomes(payload));
      setOpen(false);
      onDone();
    } catch (caught) {
      setError(messageOf(caught, "Gönderilemedi."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p8-detail">
      <button className="glass-btn" type="button" onClick={() => setOpen(true)}>Portallara gönder</button>
      {error ? <ErrorNote message={error} /> : null}
      {outcomes.length > 0 ? (
        <ul>
          {outcomes.map((item) => (
            <li key={item.portal}>{labelOf(channels, item.portal)}: {queueOutcomeText(item)}</li>
          ))}
        </ul>
      ) : null}
      <ConfirmDialog
        open={open}
        title="Portallara gönder"
        message="Seçilen portallar için gönderim kuyruğa alınır."
        confirmLabel="Portallara gönder"
        onCancel={() => setOpen(false)}
        onConfirm={() => { void send(); }}
      >
        {channels.map((channel) => (
          <label key={channel.key} className="p8-choice">
            <input
              type="checkbox"
              checked={picked.includes(channel.key)}
              onChange={(event) => {
                setPicked((current) => event.target.checked ? [...current, channel.key] : current.filter((key) => key !== channel.key));
              }}
            />
            <span>{channel.label}</span>
          </label>
        ))}
        {picked.length === 0 ? <p className="glass-muted">Portal seçin.</p> : null}
      </ConfirmDialog>
    </div>
  );
}

function MatrixRowView({
  row,
  cells,
  open,
  officeColumn,
  columnCount,
  channels,
  canWrite,
  onToggle,
  onChanged,
}: {
  row: MatrixRow;
  cells: PortalCell[];
  open: boolean;
  officeColumn: boolean;
  columnCount: number;
  channels: readonly PortalChannel[];
  canWrite: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const portfolio = row.portfolio;
  return (
    <>
      <tr>
        <td data-label="Portföy">
          <button className="glass-btn-lite" type="button" aria-expanded={open} onClick={onToggle}>{portfolio.title}</button>
        </td>
        <td data-label="İntranet No">{portfolio.intranetNo}</td>
        {officeColumn ? <td data-label="Ofis">{portfolio.officeName}</td> : null}
        {cells.map((cell) => (
          <td key={cell.key} data-label={cell.label}>
            <span className="p8-status" data-status={cell.status}>
              <Icon name={statusIcon(cell.status)} />
              <span>{cell.statusLabel || statusLabel(cell.status)}</span>
            </span>
          </td>
        ))}
      </tr>
      {open ? (
        <tr>
          <td colSpan={columnCount}>
            <PublicationDetail portfolioId={portfolio.id} channels={channels} canWrite={canWrite} onChanged={onChanged} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function PublicationDetail({
  portfolioId,
  channels,
  canWrite,
  onChanged,
}: {
  portfolioId: string;
  channels: readonly PortalChannel[];
  canWrite: boolean;
  onChanged: () => void;
}) {
  const { officeId } = useOffice();
  const [detail, setDetail] = useState<MatrixRow | null>(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError("");
    officeCall(publicationDetailPath(portfolioId), officeId)
      .then((payload) => {
        if (!cancelled) setDetail(parseDetail(payload));
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(messageOf(caught, "Ayrıntı alınamadı."));
      });
    return () => {
      cancelled = true;
    };
  }, [portfolioId, officeId, token]);

  async function retry(portal: string) {
    setError("");
    try {
      await officeCall(publicationRetryPath(portfolioId, portal), officeId, { method: "POST", body: {} });
      setToken((value) => value + 1);
      onChanged();
    } catch (caught) {
      setError(messageOf(caught, "Yeniden gönderilemedi."));
    }
  }

  const cells = orderCells(detail?.portals ?? [], channels);
  return (
    <section className="p8-detail" aria-label="Portal Yayın Durumu">
      <h3>Portal Yayın Durumu</h3>
      {error ? <ErrorNote message={error} onRetry={() => setToken((value) => value + 1)} /> : null}
      {detail === null && !error ? <p className="glass-muted">Yükleniyor…</p> : null}
      {cells.map((cell) => (
        <article key={cell.key}>
          <h4>{cell.label}</h4>
          <p className="p8-status" data-status={cell.status}>
            <Icon name={statusIcon(cell.status)} />
            <span>{cell.statusLabel || statusLabel(cell.status)}</span>
          </p>
          {cell.errorMessage ? <p>{cell.errorMessage}</p> : null}
          {cell.history.length > 0 ? (
            <ul>
              {cell.history.map((event, index) => <li key={`${cell.key}-${event.at}-${index}`}>{historyText(event)}</li>)}
            </ul>
          ) : null}
          {showRetry(cell.status, canWrite) ? (
            <button className="glass-btn-lite" type="button" onClick={() => { void retry(cell.key); }}>Tekrar Dene</button>
          ) : null}
        </article>
      ))}
      <PortalPublishPanel
        portfolioId={portfolioId}
        channels={channels}
        canWrite={canWrite}
        onDone={() => {
          setToken((value) => value + 1);
          onChanged();
        }}
      />
    </section>
  );
}

function FilterFields({
  audience,
  values,
  setValues,
}: {
  audience: IntegrationAudience;
  values: IntegrationFilters;
  setValues: (next: IntegrationFilters) => void;
}) {
  const cities = useData("locations/cities");
  const districts = useData(values.city_id ? `locations/districts?city_id=${values.city_id}` : "");
  const neighborhoods = useData(values.district_id ? `locations/neighborhoods?district_id=${values.district_id}` : "");
  const [offices, setOffices] = useState<{ id: string; name: string }[]>([]);
  const hq = showOfficeFilter(audience);

  useEffect(() => {
    if (!hq) return;
    let cancelled = false;
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then((response) => response.json().catch(() => ({})))
      .then((body: unknown) => {
        if (cancelled) return;
        const list = officeRows(body);
        setOffices(list.flatMap((item: unknown) => {
          const row = (item && typeof item === "object" ? item : {}) as Parameters<typeof text>[0];
          const id = text(row, ["id"]);
          if (!/^[1-9]\d*$/.test(id)) return [];
          return [{ id, name: text(row, ["name"]) || id }];
        }));
      })
      .catch(() => {
        if (!cancelled) setOffices([]);
      });
    return () => {
      cancelled = true;
    };
  }, [hq]);

  function patch(partial: Partial<IntegrationFilters>) {
    setValues({ ...values, ...partial });
  }

  return (
    <>
      <label className="p8-field">
        <span>Portföy Tipi</span>
        <input value={values.property_type} onChange={(event) => patch({ property_type: event.target.value })} />
      </label>
      <label className="p8-field">
        <span>İşlem Tipi</span>
        <select value={values.transaction_type} onChange={(event) => patch({ transaction_type: event.target.value })}>
          <option value="">Tümü</option>
          <option value="sale">Satılık</option>
          <option value="rent">Kiralık</option>
        </select>
      </label>
      <label className="p8-field">
        <span>Hızlı Arama</span>
        <input value={values.search} onChange={(event) => patch({ search: event.target.value })} />
      </label>
      {hq ? (
        <label className="p8-field">
          <span>Ofis</span>
          <select value={values.office_id} onChange={(event) => patch({ office_id: event.target.value })}>
            <option value="">Tümü</option>
            {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
          </select>
        </label>
      ) : null}
      <label className="p8-field">
        <span>Listeleme</span>
        <select value={values.scope} onChange={(event) => patch({ scope: event.target.value })}>
          <option value="">Tümü</option>
          {LISTING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="p8-field">
        <span>İntranet No</span>
        <input value={values.intranet_no} onChange={(event) => patch({ intranet_no: event.target.value })} />
      </label>
      <label className="p8-field">
        <span>Apartman-Site</span>
        <input value={values.complex} onChange={(event) => patch({ complex: event.target.value })} />
      </label>
      <label className="p8-field">
        <span>İl</span>
        <select value={values.city_id} onChange={(event) => patch({ city_id: event.target.value, district_id: "", neighborhood_id: "" })}>
          <option value="">Tümü</option>
          {rows(cities.data).map((city) => <option key={String(city.id)} value={String(city.id)}>{text(city, ["name"])}</option>)}
        </select>
      </label>
      <label className="p8-field">
        <span>İlçe</span>
        <select value={values.district_id} onChange={(event) => patch({ district_id: event.target.value, neighborhood_id: "" })}>
          <option value="">Tümü</option>
          {rows(districts.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
        </select>
      </label>
      <label className="p8-field">
        <span>Semt</span>
        <select value={values.neighborhood_id} onChange={(event) => patch({ neighborhood_id: event.target.value })}>
          <option value="">Tümü</option>
          {rows(neighborhoods.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
        </select>
      </label>
      <label className="p8-field">
        <span>Durum</span>
        <select value={values.status} onChange={(event) => patch({ status: event.target.value })}>
          <option value="">Tümü</option>
          {STATUS_FILTERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    </>
  );
}

function labelOf(channels: readonly PortalChannel[], key: string): string {
  return channels.find((channel) => channel.key === key)?.label || key;
}

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
