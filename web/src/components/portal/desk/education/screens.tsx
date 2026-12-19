"use client";

import { useState } from "react";

import { AwardCategories } from "@/components/portal/desk/education/AwardCategories";
import { CategoriesPanel } from "@/components/portal/desk/education/CategoriesPanel";
import { ClubsPanel } from "@/components/portal/desk/education/ClubsPanel";
import { PeriodicAwards } from "@/components/portal/desk/education/PeriodicAwards";
import { RankingsPanel } from "@/components/portal/desk/education/RankingsPanel";
import { TrainingsPanel } from "@/components/portal/desk/education/TrainingsPanel";
import { VideosPanel } from "@/components/portal/desk/education/VideosPanel";
import { TabBar } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";

export function EducationDesk({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  const [tab, setTab] = useState("seminer");
  return (
    <div className={styles.screen}>
      <h1>Eğitim/Seminer</h1>
      <TabBar
        current={tab}
        onChange={setTab}
        tabs={[
          ["seminer", "Seminer Yönetimi"],
          ["aktivite", "Eğitim Aktiviteleri"],
          ["videolar", "Eğitim Videoları"],
          ["kategoriler", "Eğitim Video Kategorileri"],
        ]}
      />
      {tab === "seminer" ? <TrainingsPanel mode="seminar" canWrite={canWrite} notice={notice} /> : null}
      {tab === "aktivite" ? <TrainingsPanel mode="activity" canWrite={canWrite} notice={notice} /> : null}
      {tab === "videolar" ? <VideosPanel canWrite={canWrite} notice={notice} /> : null}
      {tab === "kategoriler" ? <CategoriesPanel canWrite={canWrite} notice={notice} /> : null}
    </div>
  );
}

export function AwardsDesk({
  canWrite,
  isAdmin,
  notice,
}: {
  canWrite: boolean;
  isAdmin: boolean;
  notice: (message: string) => void;
}) {
  const [tab, setTab] = useState("donem");
  return (
    <div className={styles.screen}>
      <h1>Ödüller</h1>
      <TabBar
        current={tab}
        onChange={setTab}
        tabs={[
          ["kategoriler", "Ödül Kategorileri"],
          ["donem", "Dönemlik Ödüller"],
          ["ciro", "Ciro Sıralamaları"],
          ["islem", "İşlem Sıralamaları"],
        ]}
      />
      {tab === "kategoriler" ? <AwardCategories canWrite={canWrite} notice={notice} /> : null}
      {tab === "donem" ? <PeriodicAwards canWrite={canWrite} isAdmin={isAdmin} notice={notice} onOpenCategories={() => setTab("kategoriler")} /> : null}
      {tab === "ciro" ? <RankingsPanel metric="ciro" canWrite={canWrite} isAdmin={isAdmin} notice={notice} /> : null}
      {tab === "islem" ? <RankingsPanel metric="islem" canWrite={canWrite} isAdmin={isAdmin} notice={notice} /> : null}
    </div>
  );
}

export function ClubsDesk({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  return (
    <div className={styles.screen}>
      <h1>Kulüpler</h1>
      <ClubsPanel canWrite={canWrite} notice={notice} />
    </div>
  );
}
