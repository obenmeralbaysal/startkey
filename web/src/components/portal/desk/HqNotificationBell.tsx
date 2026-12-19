"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { NotificationBell } from "@/components/portal/office/chrome";

import "./hq-desk-bell.css";

const HQ_DESKTOP_BELL = "(min-width: 1024px)";

/**
 * One bell. Below 1024px it stays in the HQ toolbar. At 1024px and above the
 * glass top bar is hidden, so the same instance is portaled to the top-right
 * of the page, over the main column and clear of the 272px sidebar.
 */
export function HqNotificationBell() {
  const [desktop, setDesktop] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(HQ_DESKTOP_BELL);
    const apply = () => setDesktop(media.matches);
    apply();
    setMounted(true);
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const bell = <NotificationBell allHref={null} />;

  if (mounted && desktop) {
    return createPortal(<div className="hq-desk-bell">{bell}</div>, document.body);
  }

  return bell;
}
