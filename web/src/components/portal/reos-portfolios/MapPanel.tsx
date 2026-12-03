"use client";

import { useEffect, useRef, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { bindWorldFill, worldMapOptions } from "@/lib/leaflet-world";

import { ReosError, reosCall } from "./client";
import {
  LIST_FILTER_DEFAULTS,
  MAP_LAYERS,
  dataRows,
  mapQuery,
  record,
  text,
  type MapLayerId,
} from "./logic";
import styles from "./reos-portfolios.module.css";

type Pin = {
  id: string;
  title: string;
  lat: number;
  lng: number;
  price: string;
  currency: string;
  status: string;
  office_name: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;";
    if (char === "<") return "&lt;";
    if (char === ">") return "&gt;";
    if (char === '"') return "&quot;";
    return "&#39;";
  });
}

function pinsOf(payload: unknown): Pin[] {
  return dataRows(payload).flatMap((row) => {
    const lat = Number(row.lat);
    const lng = Number(row.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{
      id: text(row, "id"),
      title: text(row, "title"),
      lat,
      lng,
      price: text(row, "price"),
      currency: text(row, "currency"),
      status: text(row, "status"),
      office_name: text(row, "office_name"),
    }];
  });
}

export function MapPanel({
  mount,
  apiBase,
  officeId,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
}) {
  const filters = usePersistentFilters(`reos-portfolios-${mount}-filters`, LIST_FILTER_DEFAULTS);
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const [layer, setLayer] = useState<MapLayerId>("harita");
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(0);
  const [pins, setPins] = useState<Pin[]>([]);
  const query = mapQuery(filters.values, { limit: "200" });

  useEffect(() => {
    let cancelled = false;
    reosCall({ apiBase, officeId, path: `portfolios/map?${query}` })
      .then((payload) => {
        if (cancelled) return;
        setPins(pinsOf(payload));
        const without = record(record(payload)?.meta)?.without_location;
        setMissing(typeof without === "number" ? without : 0);
        setError("");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof ReosError ? reason.message : "Harita alınamadı.");
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase, officeId, query]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    let unbind = () => {};
    void (async () => {
      const leaflet = await import("leaflet");
      await import("leaflet/dist/leaflet.css");
      if (cancelled) return;
      const L = leaflet.default;
      const spec = MAP_LAYERS.find((item) => item.id === layer) ?? MAP_LAYERS[0];
      map = L.map(node, { ...worldMapOptions(), center: [39.0, 35.0], zoom: 6 });
      mapRef.current = map;
      unbind = bindWorldFill(map);
      L.tileLayer(spec.url, { attribution: spec.attribution, maxZoom: 19 }).addTo(map);
      const group: import("leaflet").Layer[] = [];
      for (const pin of pins) {
        const href = mount === "office" ? `<p><a href="/portal/office/portfolios/${escapeHtml(pin.id)}">İncele</a></p>` : "";
        const html = `<strong>${escapeHtml(pin.title)}</strong><p>${escapeHtml(pin.price)} ${escapeHtml(pin.currency)}</p><p>${escapeHtml(pin.status)}</p><p>${escapeHtml(pin.office_name)}</p>${href}`;
        const marker = L.marker([pin.lat, pin.lng]).bindPopup(html);
        marker.addTo(map);
        group.push(marker);
      }
      if (group.length > 0) {
        const bounds = L.featureGroup(group).getBounds();
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24] });
      }
    })();
    return () => {
      cancelled = true;
      unbind();
      mapRef.current = null;
      map?.remove();
    };
  }, [pins, layer, mount]);

  function locate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((position) => {
      mapRef.current?.setView([position.coords.latitude, position.coords.longitude], 14);
    });
  }

  return (
    <div className={styles.screen}>
      <p className="glass-muted">Sisteme Eklenen Son Portföyler</p>
      <div className={styles.layers}>
        {MAP_LAYERS.map((item) => (
          <button key={item.id} className={styles.layer} type="button" data-on={layer === item.id ? "true" : "false"} onClick={() => setLayer(item.id)}>
            {item.label}
          </button>
        ))}
        <button className={styles.action} type="button" onClick={() => {
          const node = frame.current;
          if (!node) return;
          if (document.fullscreenElement) void document.exitFullscreen();
          else void node.requestFullscreen();
        }}>Tam Ekran</button>
        <button className={styles.action} type="button" onClick={locate}>Konumum</button>
      </div>
      {missing > 0 ? <p className="glass-muted">{`${missing} portföyün konumu yok.`}</p> : null}
      {error ? <ErrorNote message={error} /> : null}
      <div className={styles.map} ref={frame}>
        <div className={styles.mapHost} ref={host} />
      </div>
    </div>
  );
}
