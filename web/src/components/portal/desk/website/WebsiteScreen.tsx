"use client";

import Link from "next/link";

import { ContentScreen } from "@/components/portal/content/ContentApp";
import { deskNamedTabPath } from "@/lib/desk-routes";
import type { HqDeskAccount } from "@/lib/desk-shell";
import {
  BLOCK_FOR_TAB,
  WEBSITE_TAB_GROUPS,
  WEBSITE_TAB_LABELS,
  websiteTab,
  type WebsiteTab,
} from "@/lib/desk-website";
import type { Locale } from "@/lib/locales";
import { withLang } from "@/lib/portal-ux";

import { BlockPanel } from "./BlockPanel";
import { DocumentsPanel } from "./DocumentsPanel";
import { NewsPanel } from "./NewsPanel";
import { PopupPanel } from "./PopupPanel";
import { SuccessPanel, TestimonialsPanel } from "./ListsPanel";
import { TeamPanel } from "./TeamPanel";
import "./website.css";

export function WebsiteScreen({
  tab,
  lang,
  isSuperAdmin,
  user,
}: {
  tab: string | null;
  lang: Locale;
  isSuperAdmin: boolean;
  user: HqDeskAccount;
}) {
  const current = websiteTab(tab);
  return (
    <section className="glass-card web-screen" data-screen="desk-website">
      <h2>Website Yönetimi</h2>
      <nav className="web-tabs" aria-label="Website Yönetimi">
        {WEBSITE_TAB_GROUPS.map((group) => (
          <div className="web-tab-group" key={group.label}>
            <p className="web-tab-label">{group.label}</p>
            {group.tabs.map((slug) => (
              <Link
                key={slug}
                className={current === slug ? "glass-btn" : "glass-btn-lite"}
                href={withLang(deskNamedTabPath("website", slug), lang)}
                aria-current={current === slug ? "page" : undefined}
              >
                {WEBSITE_TAB_LABELS[slug]}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <Panel tab={current} isSuperAdmin={isSuperAdmin} user={user} />
    </section>
  );
}

function Panel({ tab, isSuperAdmin, user }: { tab: WebsiteTab; isSuperAdmin: boolean; user: HqDeskAccount }) {
  if (tab === "icerik-sayfalari") return <ContentScreen parts={["pages"]} user={user} hideTabs />;
  if (tab === "haberler") return <NewsPanel />;
  if (tab === "popup") return <PopupPanel />;
  if (tab === "gm-dosyalar") return <DocumentsPanel isSuperAdmin={isSuperAdmin} />;
  if (tab === "gm-ekibimiz") return <TeamPanel />;
  if (tab === "website-yorumlari") return <TestimonialsPanel />;
  if (tab === "basari-listeleri") return <SuccessPanel />;
  const block = BLOCK_FOR_TAB[tab];
  if (!block) return null;
  return <BlockPanel block={block} showBanners={tab === "slider"} />;
}
