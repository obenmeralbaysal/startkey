"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import styles from "./ekip.module.css";
import { NewUserSheet } from "./NewUserSheet";
import { RolesPanel } from "./RolesPanel";
import { ekipHref, ekipNeedsDefaultTab, ekipTabFromPath, type EkipTab } from "./routes";
import { TitlesPanel } from "./TitlesPanel";
import { TransferPanel } from "./TransferPanel";
import { UsersPanel } from "./UsersPanel";

const TABS: Array<{ id: EkipTab; label: string; short: string }> = [
  { id: "kullanicilar", label: "Kullanıcılar", short: "Kullanıcılar" },
  { id: "portfoy-aktarimi", label: "Toplu Portföy Aktarımı", short: "Aktarım" },
  { id: "unvanlar", label: "Ünvan Yönetimi", short: "Ünvanlar" },
  { id: "roller", label: "Roller", short: "Roller" },
];

export function EkipScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const tab = ekipTabFromPath(pathname);
  const activeRef = useRef<HTMLAnchorElement>(null);
  const [listVersion, setListVersion] = useState(0);

  useEffect(() => {
    if (!ekipNeedsDefaultTab(pathname)) return;
    router.replace(ekipHref("kullanicilar", search), { scroll: false });
  }, [pathname, router, search]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [tab]);

  return (
    <section className="ux-screen">
      <header className="ux-page-head">
        <div>
          <h1>Ekip Yönetimi</h1>
          <p>Kullanıcı, portföy devri ve ünvan.</p>
        </div>
        {tab === "kullanicilar" ? <NewUserSheet onCreated={() => setListVersion((current) => current + 1)} /> : null}
      </header>
      <nav className={`glass-segment ${styles.tabs}`} aria-label="Ekip bölümleri">
        {TABS.map((item) => (
          <Link
            key={item.id}
            ref={tab === item.id ? activeRef : undefined}
            href={ekipHref(item.id, search)}
            aria-current={tab === item.id ? "page" : undefined}
            title={item.label}
            aria-label={item.label}
          >
            <span className={styles.tabFull}>{item.label}</span>
            <span className={styles.tabShort}>{item.short}</span>
          </Link>
        ))}
      </nav>
      {tab === "kullanicilar" ? <UsersPanel listVersion={listVersion} /> : null}
      {tab === "portfoy-aktarimi" ? <TransferPanel /> : null}
      {tab === "unvanlar" ? <TitlesPanel /> : null}
      {tab === "roller" ? <RolesPanel /> : null}
    </section>
  );
}
