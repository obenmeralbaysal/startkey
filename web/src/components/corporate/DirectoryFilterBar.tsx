"use client";

import { useState, type FormEvent } from "react";

import { foldTurkish, sortTurkish } from "@/lib/directory-query";
import type { DirectoryPlace } from "@/lib/corporate";
import { directoryFilterLabels, type DirectoryFilterMode } from "@/lib/directory-filter-labels";

const field = "form-group mb-0";
const col = "col-sm-6 col-lg-2 [margin-bottom:calc(10px_*_var(--sk-scale,_1))]";
const control = "form-control";

/** Visible multi-filter bar matching the reference office and consultant lists. */
export function DirectoryFilterBar({
  mode,
  action,
  locale,
  values,
  places,
  countries,
  offices,
}: {
  mode: DirectoryFilterMode;
  action: string;
  locale: string;
  values: Record<string, unknown>;
  places: DirectoryPlace[];
  countries?: { id: string; name: string }[];
  offices?: { id: string; name: string }[];
}) {
  const labels = directoryFilterLabels(locale, mode);
  const text = (key: string) => (typeof values[key] === "string" ? (values[key] as string) : "");
  const initialCity = text("il");
  const [city, setCity] = useState(initialCity);
  const cities = sortTurkish(places.map((place) => place.city));
  const selectedPlace = places.find((place) => foldTurkish(place.city) === foldTurkish(city));
  const districts = sortTurkish(selectedPlace ? selectedPlace.districts : []);
  const initialDistrict = text("ilce");
  const districtValue = districts.find((district) => foldTurkish(district) === foldTurkish(initialDistrict)) ?? "";

  function submit(event: FormEvent<HTMLFormElement>) {
    // Native GET keeps the reference query names.
    void event;
  }

  return (
    <form className="row gx-3 gy-2 align-items-end search-bar-items sk-dir-filterbar" method="get" role="form" action={action} onSubmit={submit} data-filter={mode}>
      <div className="col-sm-6 col-lg-2 [margin-bottom:calc(10px_*_var(--sk-scale,_1))]">
        <h5 id="search-text-title"><span>{labels.heading}</span></h5>
      </div>
      {mode === "office" ? (
        <>
          <div className={col}>
            <div className={field}>
              <input className={control} placeholder={labels.name} aria-label={labels.name} type="text" id="SearchText" name="SearchText" defaultValue={text("SearchText")} />
            </div>
          </div>
          <div className={col}>
            <select className={control} id="officeCountryId" name="FilterDTO.CountryId" aria-label={labels.country} defaultValue={text("FilterDTO.CountryId")}>
              <option value="">{labels.country}</option>
              {(countries ?? []).map((country) => (
                <option key={country.id} value={country.id}>{country.name}</option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <>
          <div className={col}>
            <div className={field}>
              <input className={control} placeholder={labels.firstName} aria-label={labels.firstName} type="text" id="FilterDTO_Firstname" name="FilterDTO.Firstname" defaultValue={text("FilterDTO.Firstname")} />
            </div>
          </div>
          <div className={col}>
            <div className={field}>
              <input className={control} placeholder={labels.lastName} aria-label={labels.lastName} type="text" id="FilterDTO_Lastname" name="FilterDTO.Lastname" defaultValue={text("FilterDTO.Lastname")} />
            </div>
          </div>
          <div className={col}>
            <select className={control} id="FilterDTO_OfficeId" name="FilterDTO.OfficeId" aria-label={labels.office} defaultValue={text("ofis") || text("FilterDTO.OfficeId")}>
              <option value="">{labels.office}</option>
              {[...(offices ?? [])].sort((a, b) => a.name.localeCompare(b.name, "tr")).map((office) => (
                <option key={office.id} value={office.id}>{office.name}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className={col}>
        <select className={control} id="directoryCityId" name="il" aria-label={labels.city} value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="">{labels.city}</option>
          {cities.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </div>
      {mode === "office" ? (
        <div className={col}>
          <select className={control} id="directoryCountyId" name="ilce" aria-label={labels.district} defaultValue={districtValue} key={city} disabled={city === ""}>
            <option value="">{labels.district}</option>
            {districts.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="col-sm-6 col-lg-2 [margin-bottom:calc(10px_*_var(--sk-scale,_1))]" style={{ textAlign: "center" }}>
        <button type="submit" id="office-submit" className="btn style2" style={{ width: "100%" }}>{labels.submit}</button>
      </div>
    </form>
  );
}
