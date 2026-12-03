"use client";

import { useEffect, useState } from "react";

import { PopupDialog } from "@/components/layout/PopupDialog";
import { panelUiLocale } from "@/lib/desk-website";
import type { Locale } from "@/lib/locales";
import { livePopups, type CmsPopup } from "@/lib/site-cms";

export function PanelPopup() {
  const [popups, setPopups] = useState<CmsPopup[]>([]);
  const [locale, setLocale] = useState<Locale>("tr");

  useEffect(() => {
    let cancelled = false;
    const lang = panelUiLocale(window.location.search, document.documentElement.lang);
    setLocale(lang);
    void fetch(`/api/v1/portal/p5/site-popups/active?audience=panel&locale=${lang}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { data?: { items?: CmsPopup[] } };
        const items = body.data?.items;
        if (!cancelled && Array.isArray(items)) setPopups(items.filter((item) => item && typeof item.id === "number"));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (popups.length === 0) return null;
  return <PopupDialog popups={livePopups(popups, new Date())} locale={locale} />;
}
