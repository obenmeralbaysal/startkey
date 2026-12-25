"use client";

import { useState } from "react";

import { isManager, roleOf } from "@/components/portal/office/access";
import { advisorsFromTeam, officeCall, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { CloneDraftButton } from "@/components/portal/reos-portfolios/CloneDraftButton";
import { portfolioCreatorId } from "@/lib/portfolio-permissions";

import styles from "./portfolio-detail.module.css";
import { Block, RemoteState, useRemote } from "./shared";

/** Kopyalama herkese, danışman değiştirme yalnız ofis yöneticilerine. */
export function DetailActions({ id, portfolio, onSaved }: { id: string; portfolio: OfficeRecord; onSaved: () => void }) {
  const { office } = useOffice();
  return (
    <Block id="detay-islemler" title="Portföy işlemleri">
      {isManager(roleOf(office)) ? <Reassign id={id} portfolio={portfolio} onSaved={onSaved} /> : null}
      <CloneDraftButton portfolioId={id} />
    </Block>
  );
}

function Reassign({ id, portfolio, onSaved }: { id: string; portfolio: OfficeRecord; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const team = useRemote("team");
  const current = portfolioCreatorId(portfolio) ?? "";
  const people = advisorsFromTeam(team.data);
  const [picked, setPicked] = useState("");
  const [pending, setPending] = useState(false);
  const target = people.find((item) => String(item.id) === picked && picked !== current);

  async function save() {
    if (!target || pending) return;
    if (!window.confirm(`Portföy ${target.name} adlı danışmana devredilecek. Onaylıyor musunuz?`)) return;
    setPending(true);
    try {
      await officeCall(`portfolios/${id}/reassign`, officeId, { method: "PUT", body: { user_id: target.id } });
      notice(`Portföy ${target.name} adlı danışmana devredildi.`);
      setPicked("");
      onSaved();
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Danışman değiştirilemedi."}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.reassign}>
      <label><span>Sorumlu danışman</span>
        <select value={picked || current} disabled={team.loading || pending} onChange={(event) => setPicked(event.target.value)}>
          {people.some((item) => String(item.id) === current) ? null : <option value={current}>{team.loading ? "Yükleniyor…" : "Seçin"}</option>}
          {people.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button className="glass-btn-lite" type="button" disabled={!target || pending} onClick={() => { void save(); }}>{pending ? "Kaydediliyor" : "Danışmanı değiştir"}</button>
      {team.error ? <RemoteState remote={team} empty="" isEmpty={false} /> : null}
    </div>
  );
}
