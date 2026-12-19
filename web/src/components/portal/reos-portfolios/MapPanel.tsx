"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { bindWorldFill, worldMapOptions } from "@/lib/leaflet-world";

import { ReosError, reosCall } from "./client";
import {
  PANEL_PREFIX,
  activeFilterCount,
  activeFilterLabel,
  dataRows,
  filteredEmptyMessage,
  listPanelDefaults,
  mapCapNote,
  mapQuery,
  money,
  panelStorageKey,
  portfolioStatusLabel,
  record,
  text,
  unprefixedFilters,
  MAP_LAYERS,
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
  const defaults = useMemo(() => listPanelDefaults("harita"), []);
  const filters = usePersistentFilters(panelStorageKey(mount, "harita"), defaults);
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const [layer, setLayer] = useState<MapLayerId>("harita");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [missing, setMissing] = useState(0);
  const [capNote, setCapNote] = useState("");
  const [pins, setPins] = useState<Pin[]>([]);
  const logical = unprefixedFilters(PANEL_PREFIX.harita, filters.values);
  const query = mapQuery(logical, { limit: "200" });
  const active = activeFilterCount(filters.values, defaults);

  useEffect(() => {
    let cancelled = false;
    reosCall({ apiBase, officeId, path: `portfolios/map?${query}` })
      .then((payload) => {
        if (cancelled) return;
        const next = pinsOf(payload);
        setPins(next);
        const without = record(record(payload)?.meta)?.without_location;
        setMissing(typeof without === "number" ? without : 0);
        setCapNote(mapCapNote(payload, next.length));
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
      const pinIcon = L.divIcon({
        className: "",
        html: '<span style="display:block;width:16px;height:16px;border-radius:50%;background:#ec3323;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        popupAnchor: [0, -10],
      });
      const group: import("leaflet").Layer[] = [];
      for (const pin of pins) {
        const href = mount === "office" ? `<p><a href="/portal/office/portfolios/${escapeHtml(pin.id)}">İncele</a></p>` : "";
        const html = `<strong>${escapeHtml(pin.title)}</strong><p>${escapeHtml(money(pin.price, pin.currency))}</p><p>${escapeHtml(portfolioStatusLabel(pin.status))}</p><p>${escapeHtml(pin.office_name)}</p>${href}`;
        const marker = L.marker([pin.lat, pin.lng], { icon: pinIcon }).bindPopup(html);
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
    if (!navigator.geolocation) {
      setHint("Konum kullanılamıyor.");
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      mapRef.current?.setView([position.coords.latitude, position.coords.longitude], 14);
      setHint("");
    }, () => setHint("Konum izni verilmedi."));
  }

  async function toggleFullscreen() {
    const node = frame.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
      setHint("");
    } catch {
      setHint("Tam ekran açılamadı.");
    }
  }

  return (
    <div className={styles.screen}>
      <p className="glass-muted">Sisteme Eklenen Son Portföyler</p>
      <div className={styles.toolbar}>
        <input
          className={styles.search}
          value={filters.values.h_q ?? ""}
          placeholder="Ara"
          aria-label="Ara"
          onChange={(event) => filters.setValues({ ...filters.values, h_q: event.target.value, h_page: "" })}
        />
        {active > 0 ? (
          <button className={styles.action} type="button" onClick={filters.clear}>{activeFilterLabel(active)}</button>
        ) : null}
      </div>
      <div className={styles.layers}>
        {MAP_LAYERS.map((item) => (
          <button key={item.id} className={styles.layer} type="button" data-on={layer === item.id ? "true" : "false"} onClick={() => setLayer(item.id)}>
            {item.label}
          </button>
        ))}
        <button className={styles.action} type="button" onClick={() => void toggleFullscreen()}>Tam Ekran</button>
        <button className={styles.action} type="button" onClick={locate}>Konumum</button>
      </div>
      {capNote ? <p className="glass-muted">{capNote}</p> : null}
      {pins.length === 0 && !error ? (
        <p className="glass-muted">
          {active > 0
            ? filteredEmptyMessage(active, "")
            : `Konumu olan portföy yok.${missing > 0 ? ` ${missing} portföyün konumu yok.` : ""}`}
        </p>
      ) : missing > 0 ? <p className="glass-muted">{`${missing} portföyün konumu yok.`}</p> : null}
      {hint ? <p className="glass-notice">{hint}</p> : null}
      {error ? <ErrorNote message={error} /> : null}
      <div className={styles.map} ref={frame}>
        <div className={styles.mapHost} ref={host} />
      </div>
    </div>
  );
}
