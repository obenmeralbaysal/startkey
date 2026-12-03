"use client";

import { PopupDialog } from "@/components/layout/PopupDialog";
import type { Locale } from "@/lib/locales";
import { livePopups, type CmsPopup } from "@/lib/site-cms";

export function SitePopup({ popups, locale }: { popups: CmsPopup[]; locale: Locale }) {
  return <PopupDialog popups={livePopups(popups, new Date())} locale={locale} />;
}
