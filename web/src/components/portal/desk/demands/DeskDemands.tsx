"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar } from "@/components/portal/common";
import { useDeskOffices } from "@/components/portal/desk/hq-pages";
import { LocationFilters } from "@/components/portal/office/screens/customers/LocationFilters";
import { Sheet } from "@/components/portal/shell";
import { Skeleton } from "@/components/portal/office/ui";
import {
  DESK_DEMAND_FILTER_DEFAULTS,
  budgetText,
  deskDemandMeta,
  deskDemandQuery,
  deskDemandRows,
  placeLine,
  propertyLabel,
  remainingDaysText,
  sizeText,
  trDate,
  type DeskDemandFilters,
} from "@/lib/desk-demands";

import styles from "./demands.module.css";

const TYPES = [
  { value: "konut", label: "Konut" },
  { value: "ticari", label: "Ticari" },
  { value: "arsa", label: "Arsa" },
  { value: "arazi", label: "Arazi" },
];

export function DeskDemands({ staff = false }: { staff?: boolean } = {}) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"card" | "matches">("card");
  return (
    <div className={styles.screen} data-screen="marka-talepleri">
      <header className="ux-page-head">
        <h1>Marka Talepleri</h1>
      </header>
      <FilterBar
        filterKey="desk-demands"
        defaults={DESK_DEMAND_FILTER_DEFAULTS}
        after={({ values }) => (
          <DemandResult
            values={values}
            page={page}
            onPage={setPage}
            onOpen={(id, next) => {
              setOpenId(id);
              setMode(next);
            }}
          />
        )}
      >
        {({ values, setValues }) => <DemandFilters staff={staff} values={values} setValues={(next) => { setPage(1); setValues(next); }} />}
      </FilterBar>
      <DemandDrawer id={openId} mode={mode} onClose={() => setOpenId(null)} />
    </div>
  );
}

function DemandFilters({ values, setValues, staff = false }: { values: DeskDemandFilters; setValues: (next: DeskDemandFilters) => void; staff?: boolean }) {
  const { offices, ready } = useDeskOffices({ networkOnly: staff });
  function set<K extends keyof DeskDemandFilters>(key: K, value: string) {
    setValues({ ...values, [key]: value });
  }
  return (
    <>
      <Field label="Talep No" value={values.demand_no} onChange={(value) => set("demand_no", value)} />
      <label className={styles.field}>
        Talep Amacı
        <select value={values.purpose} onChange={(event) => set("purpose", event.target.value)}>
          <option value="">Tümü</option>
          <option value="yatirim">Yatırım</option>
          <option value="kullanim">Kullanım</option>
        </select>
      </label>
      <Field label="ROI (yıl)" value={values.roi_max} onChange={(value) => set("roi_max", value)} />
      <Field label="Müşteri" value={values.contact} onChange={(value) => set("contact", value)} />
      <label className={styles.field}>
        Talep Türü
        <select value={values.type} onChange={(event) => set("type", event.target.value)}>
          <option value="">Tümü</option>
          {TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        İşlem Tipi
        <select value={values.transaction} onChange={(event) => set("transaction", event.target.value)}>
          <option value="">Tümü</option>
          <option value="sale">Satılık</option>
          <option value="rent">Kiralık</option>
        </select>
      </label>
      <Field label="Min Fiyat" value={values.min_price} onChange={(value) => set("min_price", value)} />
      <Field label="Max Fiyat" value={values.max_price} onChange={(value) => set("max_price", value)} />
      <label className={styles.field}>
        Para Birimi
        <select value={values.currency} onChange={(event) => set("currency", event.target.value)}>
          <option value="">Tümü</option>
          {["TRY", "USD", "EUR", "GBP"].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <Field label="Min m²" value={values.min_size} onChange={(value) => set("min_size", value)} />
      <Field label="Max m²" value={values.max_size} onChange={(value) => set("max_size", value)} />
      <label className={styles.field}>
        Maksimum Bina Yaşı
        <select value={values.max_building_age} onChange={(event) => set("max_building_age", event.target.value)}>
          <option value="">Tümü</option>
          {Array.from({ length: 10 }, (_, index) => String(index + 1)).map((age) => <option key={age} value={age}>{age}</option>)}
          <option value="10+">10+</option>
        </select>
      </label>
      <label className={styles.field}>
        Evcil Hayvan
        <select value={values.pets} onChange={(event) => set("pets", event.target.value)}>
          <option value="">Tümü</option>
          <option value="farketmez">Farketmez</option>
          <option value="evet">Evet</option>
          <option value="hayir">Hayır</option>
        </select>
      </label>
      <label className={styles.field}>
        Durum
        <select value={values.status} onChange={(event) => set("status", event.target.value)}>
          <option value="active">Aktif</option>
          <option value="passive">Pasif</option>
          <option value="closed">Kapalı</option>
        </select>
      </label>
      <label className={styles.field}>
        Ofis
        <select value={values.office_id} onChange={(event) => set("office_id", event.target.value)}>
          <option value="">{ready && offices.length === 0 ? "Seçenek yok" : "Ofis seçin"}</option>
          {offices.map((office) => (
            <option key={office.id} value={office.id}>{office.name}</option>
          ))}
        </select>
      </label>
      <LocationFilters
        cityId={values.city_id}
        districtId={values.district_id}
        neighborhoodId={values.neighborhood_id}
        onChange={(next) => setValues({ ...values, ...next })}
      />
      <label className={styles.field}>
        <span>Talep Süresi Bitenleri Göster</span>
        <input type="checkbox" checked={values.include_expired === "1"} onChange={(event) => set("include_expired", event.target.checked ? "1" : "0")} />
      </label>
    </>
  );
}

function DemandResult({
  values,
  page,
  onPage,
  onOpen,
}: {
  values: DeskDemandFilters;
  page: number;
  onPage: (page: number) => void;
  onOpen: (id: string, mode: "card" | "matches") => void;
}) {
  const query = deskDemandQuery(values, page);
  const [payload, setPayload] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError("");
    setPayload(undefined);
    fetch(`/api/v1/portal/desk/demands?${query}`, { credentials: "include", headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(messageOf(body) || "Talepler yüklenemedi.");
        return body;
      })
      .then((body) => {
        if (!cancelled) setPayload(body);
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setPayload(null);
          setError(reason.message || "Talepler yüklenemedi.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query, version]);
  const list = payload ? deskDemandRows(payload) : [];
  const meta = payload ? deskDemandMeta(payload) : { page, pages: 1 };
  return (
    <div>
      <div className={styles.toolbar}>
        <ExportButton report="marka-talepleri" label="Dışa Aktar" href={`/api/v1/portal/desk/demands/export?${query}`} />
      </div>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((value) => value + 1)} /> : null}
      {payload === undefined && !error ? <Skeleton label="Talepler yükleniyor" /> : null}
      {payload !== undefined && list.length === 0 && !error ? <EmptyState message="Talep bulunamadı." /> : null}
      <div className={styles.cards}>
        {list.map((row, index) => {
          const id = String(row.id ?? "");
          return (
            <article className={`glass-card ${styles.card}`} key={id || String(index)}>
              <p>{index + 1 + (page - 1) * 20} - {placeLine(row.city, row.district, row.neighborhood)}</p>
              <p>Talep no {String(row.demand_no ?? id)} · {String(row.status_label ?? row.status ?? "—")}</p>
              <p>{propertyLabel(row)} · {remainingDaysText(row.remaining_days)}</p>
              <p>Müşteri Adı {String(row.contact_name ?? "—")}</p>
              <p>Müşteri Danışmanı {String(row.consultant_name ?? "—")}</p>
              <p>Bitiş Süresi {trDate(row.expires_at)}</p>
              <p>Bütçe {budgetText(row.min_price, row.max_price, row.currency)}</p>
              <p>Metrekare {sizeText(row.min_size, row.max_size)}</p>
              <div className={styles.cardActions}>
                <button className="glass-btn" type="button" onClick={() => onOpen(id, "card")}>Talep Kartı</button>
                <button className="glass-btn-lite" type="button" onClick={() => onOpen(id, "matches")}>Eşleşen Portföyler</button>
              </div>
            </article>
          );
        })}
      </div>
      {list.length > 0 ? (
        <div className={styles.pager}>
          <button className="glass-btn-lite" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Önceki</button>
          <span>Sayfa {meta.page}</span>
          <button className="glass-btn-lite" type="button" disabled={page >= meta.pages} onClick={() => onPage(page + 1)}>Sonraki</button>
        </div>
      ) : null}
    </div>
  );
}

function DemandDrawer({ id, mode, onClose }: { id: string | null; mode: "card" | "matches"; onClose: () => void }) {
  const [payload, setPayload] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setPayload(undefined);
    setError("");
    const path = mode === "matches" ? `/api/v1/portal/desk/demands/${id}/matches` : `/api/v1/portal/desk/demands/${id}`;
    fetch(path, { credentials: "include", headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(messageOf(body) || (mode === "matches" ? "Eşleşen portföy listesi alınamadı." : "Talep kartı yüklenemedi."));
        return body;
      })
      .then((body) => {
        if (!cancelled) setPayload(body);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message || "Talep kartı yüklenemedi.");
      });
    return () => {
      cancelled = true;
    };
  }, [id, mode]);
  const row = detailRow(payload);
  const matches = deskDemandRows(payload);
  return (
    <Sheet open={id !== null} title={mode === "matches" ? "Eşleşen Portföyler" : "Talep Kartı"} onClose={onClose}>
      {error ? <ErrorNote message={error} /> : null}
      {id && payload === undefined && !error ? <Skeleton label="Yükleniyor" /> : null}
      {mode === "card" && row ? (
        <dl className={styles.facts}>
          <Fact label="Talep no" value={String(row.demand_no ?? row.id ?? "—")} />
          <Fact label="Durum" value={String(row.status_label ?? row.status ?? "—")} />
          <Fact label="İl / İlçe / Mahalle" value={placeLine(row.city, row.district, row.neighborhood)} />
          <Fact label="Tür" value={propertyLabel(row)} />
          <Fact label="Kalan" value={remainingDaysText(row.remaining_days)} />
          <Fact label="Müşteri Adı" value={String(row.contact_name ?? "—")} />
          <Fact label="Müşteri Danışmanı" value={String(row.consultant_name ?? "—")} />
          <Fact label="Bitiş Süresi" value={trDate(row.expires_at)} />
          <Fact label="Bütçe" value={budgetText(row.min_price, row.max_price, row.currency)} />
          <Fact label="Metrekare" value={sizeText(row.min_size, row.max_size)} />
          <Fact label="Talep Amacı" value={String(row.purpose_label ?? "—")} />
          <Fact label="ROI (yıl)" value={row.roi_years == null ? "—" : String(row.roi_years)} />
          <Fact label="Evcil Hayvan" value={String(row.pets_label ?? "—")} />
          <Fact label="Maksimum Bina Yaşı" value={row.max_building_age == null ? "—" : String(row.max_building_age)} />
        </dl>
      ) : null}
      {mode === "matches" && payload !== undefined && !error && matches.length === 0 ? <EmptyState message="Eşleşen portföy yok." /> : null}
      {mode === "matches" ? matches.map((item) => (
        <p key={String(item.id ?? item.title)}>{String(item.title ?? item.portfolio_no ?? item.id ?? "Portföy")}</p>
      )) : null}
    </Sheet>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className={styles.field}>
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}

function detailRow(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if (record.id != null || record.demand_no != null) return record;
  }
  if (root.id != null || root.demand_no != null) return root;
  return null;
}

function messageOf(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const message = (payload as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}
