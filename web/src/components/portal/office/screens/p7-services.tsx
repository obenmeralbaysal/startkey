"use client";

import { useEffect, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { roleOf } from "@/components/portal/office/access";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { Choice, Pager, QueryInput, errorMessage, fieldStyle, stack, tap, wrap } from "@/components/portal/office/screens/p7/chrome";
import { ConfirmButton, EmptyState, PageFrame, useOffice } from "@/components/portal/office/ui";
import { ErrorNote, ExportButton, FilterBar, usePersistentFilters } from "@/components/portal/common";
import {
  CURRENCIES,
  SERVICE_FILTER_DEFAULTS,
  SERVICES_EXPORT_REPORT,
  canEditAdditionalService,
  idNameOptions,
  readPageMeta,
  readServiceTypes,
  readServices,
  serviceExportRows,
  servicePayload,
  servicesPath,
  type ServiceRow,
} from "@/lib/portfolio-extras-p7";

const COLUMNS = ["Id", "Hizmet Türü", "Fiyat", "Portföy", "Müşteri", "Danışman", "Ofis Adı", "Açıklama", "Oluşturulma Tarihi", "İşlem"] as const;

export function AdditionalServicesScreen() {
  const { officeId, office, isAdmin, userId, notice } = useOffice();
  const role = roleOf(office);
  const filters = usePersistentFilters("office-p7-services", SERVICE_FILTER_DEFAULTS);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [error, setError] = useState("");
  const signature = JSON.stringify(filters.values);
  useEffect(() => { setPage(1); }, [signature]);
  const list = useOfficeList(servicesPath(filters.values, page));
  const types = useOfficeList("portfolio-extras/additional-services/types");
  const portfolios = useOfficeList("portfolios?per_page=100");
  const contacts = useOfficeList("contacts?per_page=100");
  const team = useOfficeList("team");
  const rows = readServices(list.data);
  const meta = readPageMeta(list.data);
  const typeOptions = readServiceTypes(types.data);

  async function save(input: {
    type: string;
    price: string;
    currency: string;
    portfolioId: string;
    contactId: string;
    consultantId: string;
    description: string;
  }, id: string) {
    const payload = servicePayload(input, id ? "update" : "create");
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setError("");
    try {
      await officeCall(id ? `portfolio-extras/additional-services/${id}` : "portfolio-extras/additional-services", officeId, { method: id ? "PUT" : "POST", body: payload.body });
      notice(id ? "Ek hizmet güncellendi." : "Ek hizmet kaydedildi.");
      setOpen(false);
      setEditing(null);
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Ek hizmet kaydedilemedi. Alanları kontrol edip tekrar deneyin."));
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await officeCall(`portfolio-extras/additional-services/${id}`, officeId, { method: "DELETE" });
      notice("Ek hizmet silindi.");
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Ek hizmet silinemedi. Tekrar deneyin."));
    }
  }

  return (
    <PageFrame
      title="Ek Hizmetler"
      description="Portföye bağlı ekspertiz, çekim ve benzeri hizmet kayıtları."
      action={<button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni Ek Hizmet</button>}
    >
      <div style={stack}>
        <FilterBar filterKey="office-p7-services" defaults={SERVICE_FILTER_DEFAULTS}>
          {() => (
            <div style={wrap}>
              <QueryInput label="Ara" value={filters.values.q} onCommit={(q) => filters.setValues({ ...filters.values, q })} />
              <Choice label="Hizmet Türü" value={filters.values.service_type} options={typeOptions} onChange={(service_type) => filters.setValues({ ...filters.values, service_type })} />
              <Choice label="Portföy" value={filters.values.portfolio_id} options={idNameOptions(portfolios.data)} onChange={(portfolio_id) => filters.setValues({ ...filters.values, portfolio_id })} />
              <Choice label="Müşteri" value={filters.values.contact_id} options={idNameOptions(contacts.data)} onChange={(contact_id) => filters.setValues({ ...filters.values, contact_id })} />
              <Choice label="Danışman" value={filters.values.consultant_id} options={idNameOptions(team.data)} onChange={(consultant_id) => filters.setValues({ ...filters.values, consultant_id })} />
              <input aria-label="Başlangıç" type="date" style={fieldStyle} value={filters.values.from} onChange={(event) => filters.setValues({ ...filters.values, from: event.target.value })} />
              <input aria-label="Bitiş" type="date" style={fieldStyle} value={filters.values.to} onChange={(event) => filters.setValues({ ...filters.values, to: event.target.value })} />
            </div>
          )}
        </FilterBar>
        {error ? <ErrorNote message={error} /> : null}
        {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
        {open ? <ServiceForm types={typeOptions} portfolios={idNameOptions(portfolios.data)} contacts={idNameOptions(contacts.data)} team={idNameOptions(team.data)} onSubmit={(input) => void save(input, "")} /> : null}
        {editing ? <ServiceForm key={editing.id} initial={editing} types={typeOptions} portfolios={idNameOptions(portfolios.data)} contacts={idNameOptions(contacts.data)} team={idNameOptions(team.data)} onSubmit={(input) => void save(input, editing.id)} /> : null}
        {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
        {!list.loading && !list.error && rows.length === 0 ? <EmptyState message="Ek hizmet kaydı yok." hint="Yeni Ek Hizmet ile kayıt ekleyin veya filtreleri temizleyin." /> : null}
        {rows.length > 0 ? (
          <>
            <ExportButton report={SERVICES_EXPORT_REPORT} columns={[
              { key: "id", label: "Id" },
              { key: "service_type", label: "Hizmet Türü" },
              { key: "price", label: "Fiyat" },
              { key: "portfolio", label: "Portföy" },
              { key: "contact", label: "Müşteri" },
              { key: "consultant", label: "Danışman" },
              { key: "office", label: "Ofis Adı" },
              { key: "description", label: "Açıklama" },
              { key: "created_at", label: "Oluşturulma Tarihi" },
            ]} rows={serviceExportRows(rows)} />
            <P11Table
              columns={[...COLUMNS]}
              rows={rows.map((row) => {
                const editable = canEditAdditionalService(role, isAdmin, userId, row.consultantId, row.createdBy);
                return {
                  id: row.id,
                  cells: [
                    row.id,
                    row.typeLabel,
                    row.price || "—",
                    row.portfolio || "—",
                    row.contact || "—",
                    row.consultant || "—",
                    row.office || "—",
                    row.description || "—",
                    row.createdAt || "—",
                    editable ? (
                      <span key={`${row.id}-actions`} style={wrap}>
                        <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                        <ConfirmButton label="Sil" message="Ek hizmet kaydı silinir." onConfirm={() => void remove(row.id)} />
                      </span>
                    ) : "—",
                  ],
                };
              })}
            />
          </>
        ) : null}
        <Pager page={page} last={meta.last} total={meta.total} onPage={setPage} />
      </div>
    </PageFrame>
  );
}

function ServiceForm({
  initial,
  types,
  portfolios,
  contacts,
  team,
  onSubmit,
}: {
  initial?: ServiceRow;
  types: { id: string; label: string }[];
  portfolios: { id: string; label: string }[];
  contacts: { id: string; label: string }[];
  team: { id: string; label: string }[];
  onSubmit: (input: { type: string; price: string; currency: string; portfolioId: string; contactId: string; consultantId: string; description: string }) => void;
}) {
  const [type, setType] = useState(initial?.typeKey || types[0]?.id || "");
  const [price, setPrice] = useState(initial?.rawPrice || "");
  const [currency, setCurrency] = useState(initial?.currency || "TRY");
  const [portfolioId, setPortfolioId] = useState(initial?.portfolioId || "");
  const [contactId, setContactId] = useState(initial?.contactId || "");
  const [consultantId, setConsultantId] = useState(initial?.consultantId || "");
  const [description, setDescription] = useState(initial?.description || "");
  return (
    <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); onSubmit({ type, price, currency, portfolioId, contactId, consultantId, description }); }}>
      <h3 style={{ margin: 0 }}>{initial ? "Ek hizmeti düzenle" : "Yeni Ek Hizmet"}</h3>
      <div style={wrap}>
        <Choice label="Hizmet Türü" value={type} options={types} allowEmpty={false} onChange={setType} />
        <Choice label="Para birimi" value={currency} options={CURRENCIES} allowEmpty={false} onChange={setCurrency} />
      </div>
      <input aria-label="Fiyat" placeholder="Fiyat" inputMode="decimal" required style={fieldStyle} value={price} onChange={(event) => setPrice(event.target.value)} />
      <Choice label="Portföy" value={portfolioId} options={portfolios} emptyLabel="Seçin" onChange={setPortfolioId} />
      <Choice label="Müşteri" value={contactId} options={contacts} emptyLabel="Seçin" onChange={setContactId} />
      <Choice label="Danışman" value={consultantId} options={team} emptyLabel="Seçin" onChange={setConsultantId} />
      <textarea aria-label="Açıklama" placeholder="Açıklama" value={description} onChange={(event) => setDescription(event.target.value)} />
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}
