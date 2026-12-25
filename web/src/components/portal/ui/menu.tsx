"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Button, IconButton } from "./button";
import styles from "./ui.module.css";

export type MenuItem = { id: string; label: string; icon?: ReactNode; onSelect: () => void; disabled?: boolean; current?: boolean };

export type MenuProps = {
  /** Düğmenin ve menünün adı. */
  label: string;
  items: readonly MenuItem[];
  icon?: ReactNode;
  /** Yalnız simge gösterilir; ad ekran okuyucuda ve ipucunda kalır. */
  iconOnly?: boolean;
  className?: string;
};

const GAP = 6;
const EDGE = 8;

/** Açılan eylem listesi. Kart veya kaydırılan alan kesmesin diye document.body içine çizilir. */
export function Menu({ label, items, icon, iconOnly = false, className }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    setPlace(null);
    if (refocus) anchor.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!open || !anchor.current || !list.current) return;
    const box = anchor.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = list.current;
    const below = box.bottom + GAP;
    const fits = below + height <= window.innerHeight - EDGE || box.top < height + GAP;
    setPlace({
      top: Math.max(EDGE, fits ? below : box.top - GAP - height),
      left: Math.max(EDGE, Math.min(box.right - width, window.innerWidth - width - EDGE)),
    });
  }, [open]);

  // Gizli öğe odak almaz; odak, liste yerine oturunca verilir.
  const placed = place !== null;
  useEffect(() => {
    if (placed) list.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (!list.current?.contains(target) && !anchor.current?.contains(target)) close(false);
    };
    const start = anchor.current?.getBoundingClientRect().top ?? 0;
    // Küçük kayma (dokunurken oluşan) menüyü kapatmaz.
    const moved = (event: Event) => {
      if (event.type === "resize" || Math.abs((anchor.current?.getBoundingClientRect().top ?? 0) - start) > 24) close(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", moved);
    window.addEventListener("scroll", moved, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", moved);
      window.removeEventListener("scroll", moved, true);
    };
  }, [open, close]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      close(true);
      return;
    }
    const nodes = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    const at = nodes.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? at + 1 : event.key === "ArrowUp" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? nodes.length - 1 : null;
    if (next === null || nodes.length === 0) return;
    event.preventDefault();
    nodes[(next + nodes.length) % nodes.length]?.focus();
  }

  const toggle = { "aria-haspopup": "menu", "aria-expanded": open, onClick: () => (open ? close(false) : setOpen(true)) } as const;
  return (
    <span ref={anchor} className={className}>
      {iconOnly ? <IconButton label={label} variant="secondary" {...toggle}>{icon}</IconButton> : <Button variant="secondary" size="sm" leftIcon={icon} {...toggle}>{label}</Button>}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div ref={list} className={styles.menu} role="menu" aria-label={label} style={place ?? { top: 0, left: 0, visibility: "hidden" }} onKeyDown={onKeyDown}>
              {items.map((item) => (
                <button key={item.id} type="button" role="menuitem" aria-current={item.current || undefined} disabled={item.disabled} onClick={() => { close(true); item.onSelect(); }}>
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
