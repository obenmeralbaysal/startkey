"use client";

import { useEffect, useId, useRef, useState } from "react";

import { OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { formatDemandLocationLabel, toggleCategoryId, type DemandLocation } from "@/lib/demand-form";

import styles from "./demand-form.module.css";

/** İl/İlçe chosen but not yet added with «Ekle». It is still saved. */
export type PendingPlace = { cityId: number; districtId: number | null; neighborhoodIds: number[] };

/** The longest district lists have thousands of neighborhoods; the search narrows them. */
const SHOWN = 80;

function matches(name: string, query: string): boolean {
  return name.toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR"));
}

/** Searchable single choice for İl and İlçe. */
function PlaceSelect({ label, options, value, disabled, onChange }: {
  label: string;
  options: OfficeRecord[];
  value: number | null;
  disabled?: boolean;
  onChange: (id: number | null) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = options.find((row) => Number(row.id) === value);
  const shown = options.filter((row) => matches(text(row, ["name"]), query)).slice(0, SHOWN);
  const pick = (id: number | null) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };
  return (
    <div
      className={`ux-field ${styles.place}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setQuery("");
        }
      }}
    >
      <span id={`${listId}-label`}>{label}</span>
      <input
        role="combobox"
        aria-labelledby={`${listId}-label`}
        aria-expanded={open}
        aria-controls={listId}
        autoComplete="off"
        disabled={disabled}
        value={open ? query : chosen ? text(chosen, ["name"]) : ""}
        placeholder={chosen && open ? text(chosen, ["name"]) : `${label} seçin`}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setOpen(true);
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "Enter" && open) {
            event.preventDefault();
            if (query.trim() !== "" && shown[0]) pick(Number(shown[0].id));
          }
        }}
      />
      {open ? (
        <ul className={styles.menu} id={listId} role="listbox" aria-label={label} tabIndex={-1} onMouseDown={(event) => event.preventDefault()}>
          {value != null ? <li><button type="button" role="option" aria-selected={false} onClick={() => pick(null)}>Seçimi temizle</button></li> : null}
          {shown.map((row) => (
            <li key={String(row.id)}>
              <button type="button" role="option" aria-selected={Number(row.id) === value} onClick={() => pick(Number(row.id))}>{text(row, ["name"])}</button>
            </li>
          ))}
          {shown.length === 0 ? <li className={styles.hint}>Sonuç yok.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

export function LocationField({ locations, names, invalid, onAdd, onRemove, onComplex, onPending }: {
  locations: DemandLocation[];
  names: Record<number, string>;
  invalid: string;
  onAdd: (cityId: number, districtId: number | null, neighborhoodIds: number[], wholeDistrict: boolean) => void;
  onRemove: (index: number) => void;
  onComplex: (index: number, complex: { id: number; name: string } | null) => void;
  onPending: (pending: PendingPlace | null) => void;
}) {
  const cities = useData("locations/cities");
  const [cityId, setCityId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const districts = useData(cityId ? `locations/districts?city_id=${cityId}` : "");
  const neighborhoods = useData(districtId ? `locations/neighborhoods?district_id=${districtId}` : "");
  const report = useRef(onPending);
  useEffect(() => {
    report.current = onPending;
  });
  useEffect(() => {
    report.current(cityId ? { cityId, districtId, neighborhoodIds: selected } : null);
  }, [cityId, districtId, selected]);

  // The previous list stays until the new one arrives.
  const inCity = rows(districts.data).filter((row) => cityId != null && Number(row.city_id ?? cityId) === cityId);
  const found = rows(neighborhoods.data).filter((row) =>
    districtId != null && Number(row.district_id ?? districtId) === districtId && matches(text(row, ["name"]), query));
  function chooseDistrict(id: number | null) {
    setDistrictId(id);
    setSelected([]);
    setQuery("");
  }
  function chooseCity(id: number | null) {
    setCityId(id);
    chooseDistrict(null);
  }
  function add(wholeDistrict: boolean) {
    if (cityId == null) return;
    onAdd(cityId, districtId, wholeDistrict ? [] : selected, wholeDistrict);
    chooseDistrict(null);
    if (!districtId) setCityId(null);
  }

  return (
    <div className={styles.block} data-field="location" data-invalid={invalid ? true : undefined}>
      <h3>Konum tercihi</h3>
      <p className={styles.hint}>Birden fazla konum ekleyebilirsiniz.</p>
      <ul className={styles.places} data-list="locations">
        {locations.map((row, index) => (
          <LocationRow
            key={[row.city_id, row.district_id, row.neighborhood_id, row.complex_id, index].join(":")}
            row={row}
            cities={rows(cities.data)}
            complexName={row.complex_id != null ? names[row.complex_id] ?? `Site #${row.complex_id}` : ""}
            onRemove={() => onRemove(index)}
            onComplex={(complex) => onComplex(index, complex)}
          />
        ))}
      </ul>
      <div className={styles.pair}>
        <PlaceSelect label="İl" options={rows(cities.data)} value={cityId} onChange={chooseCity} />
        <PlaceSelect label="İlçe" options={inCity} value={districtId} disabled={!cityId} onChange={chooseDistrict} />
      </div>
      {districtId ? (
        <div className="ux-field">
          <span>Mahalle{selected.length > 0 ? ` (${selected.length} seçildi)` : ""}</span>
          <input type="search" value={query} placeholder="Mahalle ara" aria-label="Mahalle ara" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
          <ul className={styles.list} data-list="neighborhoods">
            {found.slice(0, SHOWN).map((row) => {
              const id = Number(row.id);
              return (
                <li key={String(row.id)}>
                  <button className={styles.option} type="button" aria-pressed={selected.includes(id)} onClick={() => setSelected((current) => toggleCategoryId(current, id))}>
                    {text(row, ["name"])}{selected.includes(id) ? <b aria-hidden="true">✓</b> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {found.length > SHOWN ? <p className={styles.hint}>İlk {SHOWN} mahalle gösteriliyor. Aramayı daraltın.</p> : null}
        </div>
      ) : null}
      {cityId ? (
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" onClick={() => add(false)}>{selected.length > 1 ? `${selected.length} mahalleyi ekle` : "Ekle"}</button>
          {districtId ? <button className="glass-btn-lite" type="button" onClick={() => add(true)}>Bu ilçenin tümünü ekle</button> : null}
        </div>
      ) : null}
      {invalid ? <p className={styles.error}>{invalid}</p> : null}
    </div>
  );
}

function placeName(list: OfficeRecord[], id: number | null): string {
  const match = id == null ? null : list.find((row) => Number(row.id) === id);
  return match ? text(match, ["name"]) : "";
}

function LocationRow({ row, cities, complexName, onRemove, onComplex }: {
  row: DemandLocation;
  cities: OfficeRecord[];
  complexName: string;
  onRemove: () => void;
  onComplex: (complex: { id: number; name: string } | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const districts = useData(row.city_id && row.district_id ? `locations/districts?city_id=${row.city_id}` : "");
  const neighborhoods = useData(row.district_id && row.neighborhood_id ? `locations/neighborhoods?district_id=${row.district_id}` : "");
  const label = formatDemandLocationLabel({
    city: placeName(cities, row.city_id),
    district: placeName(rows(districts.data), row.district_id),
    neighborhood: placeName(rows(neighborhoods.data), row.neighborhood_id),
    wholeDistrict: row.district_id != null && row.neighborhood_id == null,
  });
  return (
    <li>
      <div className={styles.head}>
        <strong>{label || "Konum"}{complexName ? ` / ${complexName}` : ""}</strong>
        <div className="glass-actions">
          {row.neighborhood_id != null && row.complex_id == null ? (
            <button className="glass-btn-lite" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Site / plaza seç</button>
          ) : null}
          {row.complex_id != null ? <button className="glass-btn-lite" type="button" onClick={() => onComplex(null)}>Siteyi kaldır</button> : null}
          <button className="glass-btn-lite" type="button" aria-label={`${label} konumunu kaldır`} onClick={onRemove}>Kaldır</button>
        </div>
      </div>
      {open && row.neighborhood_id != null && row.complex_id == null ? <ComplexPick neighborhoodId={row.neighborhood_id} onPick={onComplex} /> : null}
    </li>
  );
}

/** Finds a complex in the neighborhood, or adds one after a similar-name check. */
function ComplexPick({ neighborhoodId, onPick }: { neighborhoodId: number; onPick: (complex: { id: number; name: string }) => void }) {
  const { officeId } = useOffice();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [similar, setSimilar] = useState<{ id: number; name: string } | null | undefined>(undefined);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const list = useData(`complexes?neighborhood_id=${neighborhoodId}${search ? `&query=${encodeURIComponent(search)}` : ""}`);
  const name = query.trim();
  const toComplex = (row: OfficeRecord | null) => (row && Number(row.id) > 0 ? { id: Number(row.id), name: text(row, ["name"]) } : null);

  async function create(force: boolean) {
    if (pending || name.length < 2) return;
    setPending(true);
    setError("");
    try {
      const payload = await officeCall("complexes", officeId, {
        method: "POST",
        body: { neighborhood_id: neighborhoodId, name, type: "residential_site", force_create: force },
      });
      const saved = toComplex(one(payload));
      if (saved) onPick(saved);
      else setError("Site eklenemedi. Tekrar deneyin.");
    } catch (failure) {
      if (failure instanceof OfficeError && failure.status === 409) setSimilar(toComplex(failure.data));
      else setError(failure instanceof Error && failure.message ? failure.message : "Site eklenemedi. Tekrar deneyin.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="ux-field" data-field="complex">
      <span>Site, plaza veya kompleks</span>
      <input type="search" value={query} placeholder="Site adı yazın" aria-label="Site ara" autoComplete="off" onChange={(event) => { setQuery(event.target.value); setSimilar(undefined); setError(""); }} />
      <ul className={styles.list} data-list="complexes">
        {rows(list.data).slice(0, SHOWN).map((row) => {
          const complex = toComplex(row);
          return complex ? <li key={complex.id}><button className={styles.option} type="button" onClick={() => onPick(complex)}>{complex.name}</button></li> : null;
        })}
      </ul>
      {list.failed ? <p className={styles.error} role="alert">Siteler yüklenemedi.</p> : null}
      {similar !== undefined ? (
        <div className="glass-notice" role="alert">
          <p>{similar ? `Bu mahallede benzer bir kayıt var: ${similar.name}. Bunu mu demek istediniz?` : "Bu mahallede benzer adlı bir site var."}</p>
          <div className="glass-actions">
            {similar ? <button className="glass-btn" type="button" onClick={() => onPick(similar)}>{similar.name} seç</button> : null}
            <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => void create(true)}>Yine de yeni ekle</button>
          </div>
        </div>
      ) : name.length >= 2 ? (
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" disabled={pending} aria-busy={pending} onClick={() => void create(false)}>+ «{name}» adıyla ekle</button>
        </div>
      ) : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
    </div>
  );
}
