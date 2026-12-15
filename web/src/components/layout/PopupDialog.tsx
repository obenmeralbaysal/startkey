"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { popupTargetUrl } from "@/lib/desk-website";
import type { Locale } from "@/lib/locales";
import { popupForgetKey, popupSessionKey, type CmsPopup } from "@/lib/site-cms";
import { shouldShowSitePopup } from "@/lib/site-popup";

const LABELS: Record<Locale, { close: string; forget: string }> = {
  tr: { close: "Kapat", forget: "Bir daha gösterme" },
  en: { close: "Close", forget: "Don't show again" },
  de: { close: "Schließen", forget: "Nicht mehr anzeigen" },
};

function hidden(popup: CmsPopup): boolean {
  if (typeof window === "undefined") return true;
  const version = popup.version ?? 0;
  try {
    if (window.localStorage.getItem(popupForgetKey(popup.id, version)) === "1") return true;
    if (window.sessionStorage.getItem(popupSessionKey(popup.id)) === "1") return true;
  } catch {
    return false;
  }
  return false;
}

function safeHref(value: string | null | undefined): string {
  if (!value) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https:\/\/[^\s]+$/i.test(value)) return value;
  return "";
}

export function PopupDialog({ popups, locale }: { popups: CmsPopup[]; locale: Locale }) {
  const [current, setCurrent] = useState<CmsPopup | null>(null);
  const [ready, setReady] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const labels = LABELS[locale];
  const pathname = usePathname();

  useLayoutEffect(() => {
    const kind = document.querySelector("[data-page-kind]")?.getAttribute("data-page-kind");
    if (!shouldShowSitePopup({ kind, pathname })) {
      setCurrent(null);
      setReady(true);
      return;
    }
    setCurrent((active) => (active && !hidden(active) ? active : popups.find((popup) => !hidden(popup)) ?? null));
    setReady(true);
  }, [pathname, popups]);

  const dismiss = useCallback((forever: boolean) => {
    setCurrent((active) => {
      if (!active) return null;
      try {
        if (forever) window.localStorage.setItem(popupForgetKey(active.id, active.version ?? 0), "1");
        else window.sessionStorage.setItem(popupSessionKey(active.id), "1");
      } catch {
        /* storage can be unavailable */
      }
      return popups.find((popup) => popup.id !== active.id && !hidden(popup)) ?? null;
    });
  }, [popups]);

  useEffect(() => {
    if (!current) return;
    const node = dialogRef.current;
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss(false);
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const items = node.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, dismiss]);

  if (!ready || !current) return null;
  const readyUrl = current.target ? popupTargetUrl(current.target, locale) : null;
  const href = readyUrl || (current.target && current.target !== "none" ? safeHref(current.target_url) : "");

  return (
    <div className="sk-popup-back" role="presentation">
      <div
        ref={dialogRef}
        className="sk-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sk-popup-title"
      >
        <h2 id="sk-popup-title">{current.title || labels.close}</h2>
        {current.image_url ? (
          href ? (
            <a href={href}>
              <img src={current.image_url} alt="" />
            </a>
          ) : (
            <img src={current.image_url} alt="" />
          )
        ) : null}
        {current.body ? <div className="cms" dangerouslySetInnerHTML={{ __html: current.body }} /> : null}
        {href && !current.image_url ? <a href={href}>{current.title}</a> : null}
        <div className="sk-popup-actions">
          <button ref={closeRef} type="button" onClick={() => dismiss(false)}>
            {labels.close}
          </button>
          <button type="button" onClick={() => dismiss(true)}>
            {labels.forget}
          </button>
        </div>
      </div>
      <style>{`
        .sk-popup-back { position: fixed; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.45); }
        .sk-popup { width: min(100%, 32rem); max-height: calc(100vh - 32px); overflow: auto; background: #fff; border-radius: 16px; padding: 16px; }
        .sk-popup img { max-width: 100%; height: auto; }
        .sk-popup-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .sk-popup-actions button { min-height: 44px; min-width: 44px; }
      `}</style>
    </div>
  );
}
