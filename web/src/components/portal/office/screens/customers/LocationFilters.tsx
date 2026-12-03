"use client";

import { useEffect, useState } from "react";

import { officeCall, rows, text } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";

import styles from "./customers.module.css";

type Place = { id: string; label: string };

export function LocationFilters({
  cityId,
  districtId,
  neighborhoodId,
  onChange,
}: {
  cityId: string;
  districtId: string;
  neighborhoodId: string;
  onChange: (next: { city_id: string; district_id: string; neighborhood_id: string }) => void;
}) {
  const { officeId } = useOffice();
  const [cities, setCities] = useState<Place[]>([]);
  const [districts, setDistricts] = useState<Place[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Place[]>([]);

  useEffect(() => {
    officeCall("locations/cities", officeId)
      .then((payload) => setCities(places(payload)))
      .catch(() => setCities([]));
  }, [officeId]);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(cityId)) {
      setDistricts([]);
      return;
    }
    officeCall(`locations/districts?city_id=${cityId}`, officeId)
      .then((payload) => setDistricts(places(payload)))
      .catch(() => setDistricts([]));
  }, [cityId, officeId]);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(districtId)) {
      setNeighborhoods([]);
      return;
    }
    officeCall(`locations/neighborhoods?district_id=${districtId}`, officeId)
      .then((payload) => setNeighborhoods(places(payload)))
      .catch(() => setNeighborhoods([]));
  }, [districtId, officeId]);

  return (
    <>
      <label className={styles.field}>
        İl
        <select value={cityId} onChange={(event) => onChange({ city_id: event.target.value, district_id: "", neighborhood_id: "" })}>
          <option value="">Tümü</option>
          {cities.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        İlçe
        <select value={districtId} onChange={(event) => onChange({ city_id: cityId, district_id: event.target.value, neighborhood_id: "" })}>
          <option value="">Tümü</option>
          {districts.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        Mahalle
        <select value={neighborhoodId} onChange={(event) => onChange({ city_id: cityId, district_id: districtId, neighborhood_id: event.target.value })}>
          <option value="">Tümü</option>
          {neighborhoods.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
      </label>
    </>
  );
}

function places(payload: unknown): Place[] {
  return rows(payload).flatMap((row) => {
    const id = row.id;
    if (typeof id !== "number" && typeof id !== "string") return [];
    return [{ id: String(id), label: text(row, ["name"]) || String(id) }];
  });
}
