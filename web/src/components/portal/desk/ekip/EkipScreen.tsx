"use client";

import { useState } from "react";

import styles from "./ekip.module.css";
import { TitlesPanel } from "./TitlesPanel";
import { TransferPanel } from "./TransferPanel";
import { UsersPanel } from "./UsersPanel";

type Tab = "users" | "transfer" | "titles";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "users", label: "Kullanıcılar" },
  { id: "transfer", label: "Toplu Portföy Aktarımı" },
  { id: "titles", label: "Ünvan Yönetimi" },
];

export function EkipScreen() {
  const [tab, setTab] = useState<Tab>("users");
  const [seed, setSeed] = useState<{ officeId: string; fromUserId: string } | null>(null);

  return (
    <section className="ux-screen">
      <header className="ux-page-head">
        <div>
          <h1>Ekip Yönetimi</h1>
          <p>Kullanıcı, portföy devri ve ünvan.</p>
        </div>
      </header>
      <div className={`glass-segment ${styles.tabs}`} role="tablist" aria-label="Ekip bölümleri">
        {TABS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {tab === "users" ? (
        <UsersPanel
          onTransfer={(officeId, fromUserId) => {
            setSeed({ officeId, fromUserId });
            setTab("transfer");
          }}
        />
      ) : null}
      {tab === "transfer" ? <TransferPanel seed={seed} /> : null}
      {tab === "titles" ? <TitlesPanel /> : null}
    </section>
  );
}
