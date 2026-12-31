"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common";
import { officeCall, rows } from "@/components/portal/office/api";
import { IconButton, Spinner, StatusBadge, Switch } from "@/components/portal/ui";
import { fill, PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { bindWorldFill, withLeafletGlobal, worldMapOptions } from "@/lib/leaflet-world";
import { cardPrice, mapPins, shortPrice, type MapPin } from "@/lib/portfolio-card";
import { PORTFOLIO_MAP_LIMIT, portfolioMapPath, type PortfolioListState } from "@/lib/portfolio-list";
import { withLang } from "@/lib/portal-ux";

import { cardMoney, stageLabels, type CardHandlers } from "./card";
import styles from "./portfolio-list.module.css";

type Layer = { map: import("leaflet").Map; group: import("leaflet").MarkerClusterGroup; L: typeof import("leaflet") };

const TURKEY: [number, number] = [39, 35];

function readCapped(payload: unknown): boolean {
  const meta = payload && typeof payload === "object" ? (payload as { meta?: unknown }).meta : null;
  return Boolean(meta && typeof meta === "object" && (meta as { capped?: unknown }).capped === true);
}

export function PortfolioMap({ state, officeId, version, handlers }: { state: PortfolioListState; officeId: number | null; version: number; handlers: CardHandlers }) {
  const { locale } = handlers;
  const copy = PORTFOLIO_LIST_COPY[locale];
  const [closed, setClosed] = useState(false);
  const [pins, setPins] = useState<MapPin[] | null>(null);
  const [capped, setCapped] = useState(false);
  const [failed, setFailed] = useState("");
  const [retry, setRetry] = useState(0);
  const [picked, setPicked] = useState<MapPin | null>(null);
  const [layer, setLayer] = useState<Layer | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const path = portfolioMapPath(state, handlers.viewer.userId, closed);

  useEffect(() => {
    let cancelled = false;
    setPins(null);
    setPicked(null);
    setFailed("");
    officeCall(path, officeId)
      .then((payload) => {
        if (cancelled) return;
        setPins(mapPins(rows(payload)));
        setCapped(readCapped(payload));
      })
      .catch((error: Error) => {
        if (!cancelled) setFailed(error.message || copy.failed);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version, retry, copy.failed]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let cancelled = false;
    let made: import("leaflet").Map | null = null;
    let unbind = () => {};
    void (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      withLeafletGlobal(L);
      await import("leaflet.markercluster");
      await import("leaflet.markercluster/dist/MarkerCluster.css");
      if (cancelled) return;
      const map = L.map(node, { attributionControl: false, scrollWheelZoom: false, ...worldMapOptions() });
      made = map;
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19, noWrap: true }).addTo(map);
      unbind = bindWorldFill(map);
      map.setView(TURKEY, 6);
      const group = L.markerClusterGroup({
        showCoverageOnHover: false,
        iconCreateFunction: (cluster) => L.divIcon({ html: `<span>${cluster.getChildCount()}</span>`, className: styles.cluster, iconSize: L.point(44, 44) }),
      }).addTo(map);
      setLayer({ map, group, L });
      window.setTimeout(() => map.invalidateSize(), 0);
    })();
    return () => {
      cancelled = true;
      unbind();
      made?.remove();
      setLayer(null);
    };
  }, []);

  useEffect(() => {
    if (!layer || !pins) return;
    const { map, group, L } = layer;
    group.clearLayers();
    const markers = pins.map((pin) => {
      const label = shortPrice(cardPrice(pin.row).amount, pin.row.currency);
      const face = document.createElement("span");
      face.dataset.stage = pin.stage;
      face.textContent = label;
      return L.marker([pin.latitude, pin.longitude], {
        icon: L.divIcon({ className: styles.pin, html: face, iconSize: L.point(0, 0) }),
        title: pin.title,
        alt: `${pin.title}, ${label}`,
      }).on("click", () => setPicked(pin));
    });
    group.addLayers(markers);
    if (markers.length > 0) map.fitBounds(L.latLngBounds(pins.map((pin): [number, number] => [pin.latitude, pin.longitude])), { padding: [48, 48], maxZoom: 15 });
  }, [layer, pins]);

  const caption = useMemo(() => (picked ? cardPrice(picked.row) : null), [picked]);
  const cover = picked && typeof picked.row.cover_image === "string" ? picked.row.cover_image : "";
  return (
    <div className={styles.mapPanel}>
      {state.tab === "all" ? <Switch className={styles.mapSwitch} label={copy.mapClosed} checked={closed} onChange={(event) => setClosed(event.target.checked)} /> : null}
      {failed ? <ErrorNote message={failed} onRetry={() => setRetry((value) => value + 1)} /> : null}
      {capped ? <p className={styles.hint}>{fill(copy.mapCapped, { count: PORTFOLIO_MAP_LIMIT })}</p> : null}
      <div className={styles.mapFrame}>
        <div ref={host} className={styles.map} role="region" aria-label={copy.mapLabel} />
        {pins === null && !failed ? <p className={styles.mapNote} role="status"><Spinner /></p> : null}
        {pins?.length === 0 ? <p className={styles.mapNote} role="status">{copy.mapEmpty}</p> : null}
        {picked && caption ? (
          <div className={styles.picked} role="group" aria-label={picked.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cover ? <img alt="" src={cover} /> : null}
            <div className={styles.boardText}>
              <StatusBadge tone={picked.stage === "active" ? "success" : picked.stage === "prospect" ? "navy" : "neutral"}>{stageLabels(locale)[picked.stage]}</StatusBadge>
              <strong className={styles.title}><Link href={withLang(`/portal/office/portfolios/${picked.id}`, locale)}>{picked.title}</Link></strong>
              <span className={styles.price}>{cardMoney(picked.row, caption.amount, locale)}</span>
              {caption.caption ? <span className={styles.caption}>{copy.captions[caption.caption]}</span> : null}
            </div>
            <IconButton label={copy.close} onClick={() => setPicked(null)}><X size={18} aria-hidden="true" /></IconButton>
          </div>
        ) : null}
      </div>
    </div>
  );
}
