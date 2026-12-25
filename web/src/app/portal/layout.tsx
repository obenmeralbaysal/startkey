import type { Metadata } from "next";
import type { ReactNode } from "react";

import { STARTKEY_APPLE_ICON_SRC, STARTKEY_ICON_SRC } from "@/lib/startkey-brand";

import { PanelPopup } from "@/components/portal/common/PanelPopup";
import "@/styles/startkey-tokens.css";
import "./portal.css";
import "./portal-common.css";
import "./portal-p8.css";
import "./portal-p12.css";
import "@/styles/watermark-badge.css";

export const metadata: Metadata = {
  title: "Giriş - Startkey Emlak Sistemi",
  icons: {
    icon: [{ url: STARTKEY_ICON_SRC, type: "image/png" }],
    shortcut: [{ url: STARTKEY_ICON_SRC, type: "image/png" }],
    apple: [{ url: STARTKEY_APPLE_ICON_SRC, type: "image/png" }],
  },
};

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#f5f5f7" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className="glass-page">{children}<PanelPopup /></body>
    </html>
  );
}
