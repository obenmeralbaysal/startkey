"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar } from "@/components/portal/common";
import { AdvisorSelect, useOfficeAdvisors } from "@/components/portal/office/advisors";
import { officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import {
  CONTACT_LANGUAGES,
  CONTACT_STAGES,
  CONTACT_TYPES,
  CUSTOMER_FILTER_DEFAULTS,
  GENDERS,
  INCOME_CURRENCIES,
  customerFilterQuery,
  customerFiltersActive,
  formatAddedOn,
  stageLabel,
  type CustomerFilters,
} from "@/lib/customers";
import { withLang } from "@/lib/portal-ux";

import { ScoreBadge } from "./CustomerFacts";
import { LocationFilters } from "./LocationFilters";
import styles from "./customers.module.css";

export function CustomerList() {
  const { locale } = useOffice();
  return (
    <div className={styles.screen} data-screen="musteriler">
      <PageFrame
        title="Müşterilerim"
        action={(
          <div className={styles.actions}>
            <Link className="glass-btn-lite" href={withLang("/portal/office/musteri-aktar", locale)}>{"Excel'den Aktar"}</Link>
            <Link className="ux-create" href={withLang("/portal/office/contacts/new", locale)}>+ Yeni müşteri</Link>
          </div>
        )}
      >
        <FilterBar filterKey="office-customers" defaults={CUSTOMER_FILTER_DEFAULTS} after={(filters) => <CustomerRows values={filters.values} />}>
          {({ values, setValues }) => <CustomerFilterFields values={values} setValues={setValues} />}
        </FilterBar>
      </PageFrame>
    </div>
  );
}

function CustomerFilterFields({ values, setValues }: { values: CustomerFilters; setValues: (next: CustomerFilters) => void }) {
  const { officeId } = useOffice();
  const team = useOfficeAdvisors(officeId);
  function set<K extends keyof CustomerFilters>(key: K, value: string) {
    setValues({ ...values, [key]: value });
  }
  return (
    <>
      <label className={styles.field}>
        Hızlı ara
        <input value={values.q} placeholder="Ad, soyad, e-posta, telefon veya müşteri no" onChange={(event) => set("q", event.target.value)} />
      </label>
      <Text label="Id" value={values.id} onChange={(value) => set("id", value)} />
      <Text label="Ad" value={values.first_name} onChange={(value) => set("first_name", value)} />
      <Text label="Soyad" value={values.last_name} onChange={(value) => set("last_name", value)} />
      <Select label="Tipi" value={values.type} onChange={(value) => set("type", value)} options={CONTACT_TYPES} />
      <Text label="Geliş Tipi" value={values.source_type} onChange={(value) => set("source_type", value)} />
      <Select label="Aşaması" value={values.stage} onChange={(value) => set("stage", value)} options={CONTACT_STAGES.map((stage) => ({ value: stage.key, label: stage.label }))} />
      <Text label="Uyruk" value={values.nationality} onChange={(value) => set("nationality", value)} />
      <LocationFilters
        cityId={values.city_id}
        districtId={values.district_id}
        neighborhoodId={values.neighborhood_id}
        onChange={(next) => setValues({ ...values, ...next })}
      />
      <Text label="Email" value={values.email} onChange={(value) => set("email", value)} />
      <Text label="Telefon" value={values.phone} onChange={(value) => set("phone", value)} />
      <Select label="İletişim Dili" value={values.contact_language} onChange={(value) => set("contact_language", value)} options={CONTACT_LANGUAGES} />
      <Text label="Min Gelir" value={values.income_min} onChange={(value) => set("income_min", value)} />
      <Text label="Maks Gelir" value={values.income_max} onChange={(value) => set("income_max", value)} />
      <Select label="Birim" value={values.income_currency} onChange={(value) => set("income_currency", value)} options={INCOME_CURRENCIES.map((item) => ({ value: item, label: item }))} />
      <Text label="Min Yatırım Bütçesi" value={values.investment_budget_min} onChange={(value) => set("investment_budget_min", value)} />
      <Text label="Maks Yatırım Bütçesi" value={values.investment_budget_max} onChange={(value) => set("investment_budget_max", value)} />
      <Text label="Min Kiralama Bütçesi" value={values.rent_budget_min} onChange={(value) => set("rent_budget_min", value)} />
      <Text label="Maks Kiralama Bütçesi" value={values.rent_budget_max} onChange={(value) => set("rent_budget_max", value)} />
      <AdvisorSelect
        className={styles.field}
        label="Danışman"
        value={values.assigned_to}
        placeholder="Danışman seçin"
        advisors={team.advisors}
        empty={team.empty}
        onChange={(value) => set("assigned_to", value)}
      />
      <Select label="Cinsiyet" value={values.gender} onChange={(value) => set("gender", value)} options={GENDERS} />
      <Text label="Yaş en az" value={values.age_min} onChange={(value) => set("age_min", value)} />
      <Text label="Yaş en çok" value={values.age_max} onChange={(value) => set("age_max", value)} />
      <Text label="Çocuk sayısı en az" value={values.children_min} onChange={(value) => set("children_min", value)} />
      <Text label="Çocuk sayısı en çok" value={values.children_max} onChange={(value) => set("children_max", value)} />
    </>
  );
}

function CustomerRows({ values }: { values: CustomerFilters }) {
  const { officeId, locale } = useOffice();
  const query = customerFilterQuery(values);
  const [data, setData] = useState<OfficeRecord[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError("");
    setData(null);
    officeCall(query ? `contacts?${query}` : "contacts", officeId)
      .then((payload) => {
        if (!cancelled) setData(rows(payload));
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setData([]);
          setError(reason.message || "Müşteriler yüklenemedi.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query, officeId, version]);

  return (
    <div>
      <ExportButton
        report="musteriler"
        href={`/api/v1/portal/office/contacts/export${query ? `?${query}` : ""}`}
        headers={{ "X-Portal-Office": String(officeId) }}
      />
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {data === null && !error ? <Skeleton label="Müşteriler yükleniyor" /> : null}
      {data && data.length === 0 && !error ? <EmptyState message={customerFiltersActive(values) ? "Bu filtreyle müşteri yok." : "Müşteri yok."} /> : null}
      {data && data.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Müşteri</th>
                <th>Aşaması</th>
                <th>Müşteri Puanı</th>
                <th>Müşteri No</th>
                <th>Eklenme</th>
                <th>Ofis</th>
                <th>Danışman</th>
                <th>E-posta</th>
                <th>Telefon</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => {
                const id = String(row.id ?? "");
                const name = text(row, ["first_name", "name"]) || "—";
                return (
                  <tr key={id || name}>
                    <td data-label="Müşteri"><Link href={withLang(`/portal/office/contacts/${id}`, locale)}>{name}</Link></td>
                    <td data-label="Aşaması">{text(row, ["stage_label"]) || stageLabel(row.stage) || "—"}</td>
                    <td data-label="Müşteri Puanı"><ScoreBadge score={row.score} /></td>
                    <td data-label="Müşteri No">{text(row, ["customer_no", "contact_no", "id"]) || "—"}</td>
                    <td data-label="Eklenme">{formatAddedOn(row.created_at)}</td>
                    <td data-label="Ofis">{text(row, ["office_name", "office"]) || "—"}</td>
                    <td data-label="Danışman">{text(row, ["consultant_name", "assigned_name", "agent_name"]) || "—"}</td>
                    <td data-label="E-posta">{text(row, ["email"]) || "—"}</td>
                    <td data-label="Telefon">{text(row, ["phone"]) || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className={styles.field}>
      {label}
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
  options: readonly { value: string; label: string }[];
}) {
  return (
    <label className={styles.field}>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Tümü</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}
