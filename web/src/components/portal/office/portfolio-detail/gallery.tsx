"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { OfficeRecord } from "@/components/portal/office/api";
import { isWatermarkedImage, portfolioMedia, WatermarkBadge } from "@/components/portal/office/watermark";
import { detailMedia, type DetailMedia } from "@/lib/portfolio-detail";

import styles from "./portfolio-detail.module.css";

export function DetailGallery({ portfolio }: { portfolio: OfficeRecord }) {
  const media = detailMedia(portfolioMedia(portfolio));
  const visual = media.filter((item) => item.kind !== "document");
  const files = media.filter((item) => item.kind === "document");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  if (media.length === 0) return <p className={styles.empty}>Bu portföyde henüz görsel yok.</p>;
  const index = Math.min(active, Math.max(visual.length - 1, 0));
  const current = visual[index];
  return (
    <div className={styles.gallery} data-detail="gallery">
      {current ? (
        <div className={styles.stage}>
          {current.kind === "video" ? (
            <video key={current.id} src={current.url} controls preload="metadata" />
          ) : (
            <button type="button" aria-label="Fotoğrafı büyüt" onClick={() => setOpen(true)}>
              <img alt={`Portföy fotoğrafı ${index + 1}`} src={current.url} />
            </button>
          )}
          <WatermarkBadge flagged={isWatermarkedImage(current.source)} />
          <span className={styles.counter}>{index + 1} / {visual.length}</span>
        </div>
      ) : null}
      {visual.length > 1 ? (
        <ul className={styles.thumbs}>
          {visual.map((item, position) => (
            <li key={item.id}>
              <button type="button" aria-label={`${position + 1}. ${item.kind === "video" ? "video" : "fotoğraf"}`} aria-current={position === index ? "true" : undefined} onClick={() => setActive(position)}>
                {item.kind === "video" ? <span className={styles.videoThumb}>▶ Video</span> : <img alt="" loading="lazy" src={item.url} />}
                <WatermarkBadge flagged={isWatermarkedImage(item.source)} compact />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length > 0 ? (
        <ul className={styles.plainList}>
          {files.map((item, position) => <li key={item.id}><a href={item.url} target="_blank" rel="noopener noreferrer">Ek dosya {position + 1}</a></li>)}
        </ul>
      ) : null}
      {open && current ? <Lightbox items={visual} index={index} onIndex={setActive} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

export function Lightbox({ items, index, onIndex, onClose }: { items: DetailMedia[]; index: number; onIndex: (index: number) => void; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const actions = useRef({ step: (_delta: number) => {}, close: onClose });
  actions.current = { step: (delta) => onIndex((index + delta + items.length) % items.length), close: onClose };

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") actions.current.close();
      else if (event.key === "ArrowLeft") actions.current.step(-1);
      else if (event.key === "ArrowRight") actions.current.step(1);
      else if (event.key === "Tab" && panel.current) {
        const nodes = Array.from(panel.current.querySelectorAll<HTMLElement>("button, video"));
        const at = nodes.indexOf(document.activeElement as HTMLElement);
        event.preventDefault();
        nodes[(at + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  if (typeof document === "undefined") return null;
  const item = items[index];
  return createPortal(
    <div ref={panel} className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Fotoğraf görüntüleyici" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {item.kind === "video" ? <video key={item.id} src={item.url} controls /> : <img alt={`Portföy fotoğrafı ${index + 1}`} src={item.url} />}
      <button ref={closeButton} className={styles.lightClose} type="button" aria-label="Kapat" onClick={onClose}>×</button>
      {items.length > 1 ? (
        <>
          <button className={styles.lightPrev} type="button" aria-label="Önceki" onClick={() => actions.current.step(-1)}>‹</button>
          <button className={styles.lightNext} type="button" aria-label="Sonraki" onClick={() => actions.current.step(1)}>›</button>
        </>
      ) : null}
      <span className={styles.lightCount}>{index + 1} / {items.length}</span>
    </div>,
    document.body,
  );
}
