"use client";

import { useEffect, useRef } from "react";

import { bindWorldFill, worldMapOptions } from "@/lib/leaflet-world";
import type { DetailPin } from "@/lib/portfolio-detail";

import styles from "./portfolio-detail.module.css";

const TURKEY: [number, number] = [39, 35];

/** Tek portföy haritası. onPick verilirse tıklama ve sürükleme pini taşır. */
export function DetailMap({ pin, onPick }: { pin: DetailPin | null; onPick?: (pin: DetailPin) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const editable = onPick !== undefined;
  const latitude = pin?.latitude ?? null;
  const longitude = pin?.longitude ?? null;
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const place = useRef<(point: [number, number] | null) => void>(() => {});
  const start = useRef<[number, number] | null>(null);
  start.current = latitude !== null && longitude !== null ? [latitude, longitude] : null;

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let cancelled = false;
    let unbind = () => {};
    void (async () => {
      const leaflet = await import("leaflet");
      await import("leaflet/dist/leaflet.css");
      if (cancelled) return;
      const L = leaflet.default;
      const map = L.map(node, { attributionControl: false, scrollWheelZoom: false, ...worldMapOptions() });
      mapRef.current = map;
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19, noWrap: true }).addTo(map);
      unbind = bindWorldFill(map);
      map.setView(start.current ?? TURKEY, start.current ? 16 : 5);
      const icon = L.divIcon({
        className: "",
        html: '<span style="display:block;width:18px;height:18px;border-radius:50%;background:#ec3323;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const send = (point: import("leaflet").LatLng) => pick.current?.({ latitude: Number(point.lat.toFixed(7)), longitude: Number(point.lng.toFixed(7)) });
      place.current = (point) => {
        if (!point) {
          markerRef.current?.remove();
          markerRef.current = null;
          return;
        }
        if (markerRef.current) {
          markerRef.current.setLatLng(point);
          return;
        }
        const marker = L.marker(point, { icon, draggable: editable, keyboard: false }).addTo(map);
        marker.on("dragend", () => send(marker.getLatLng()));
        markerRef.current = marker;
      };
      place.current(start.current);
      if (editable) map.on("click", (event) => send(event.latlng));
      window.setTimeout(() => map.invalidateSize(), 0);
    })();
    return () => {
      cancelled = true;
      unbind();
      place.current = () => {};
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [editable]);

  useEffect(() => {
    place.current(latitude !== null && longitude !== null ? [latitude, longitude] : null);
  }, [latitude, longitude]);

  return <div ref={host} className={styles.map} role="region" aria-label="Portföy konumu" />;
}
