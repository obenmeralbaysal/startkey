"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { portalGet } from "@/components/portal/desk/office/api";
import { CreateOfficeButton } from "@/components/portal/desk/office/CreateOfficeButton";
import { ownerText } from "@/components/portal/desk/office/format";
import { OfficeCard, OfficeListRow } from "@/components/portal/desk/office/OfficeCard";
import type { DeskOffice } from "@/components/portal/desk/office/types";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";
import { deskPath, type OfficeTab } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

export function FranchiseDesk({
  officeId = null,
  officeTab = null,
  searchable = false,
  readOnly = false,
}: {
  officeId?: string | null;
  officeTab?: OfficeTab | null;
  searchable?: boolean;
  readOnly?: boolean;
} = {}) {
  const [offices, setOffices] = useState<DeskOffice[] | null>(null);
  const [query, setQuery] = useState("");
  const toast = useToast();

  function reload() {
    portalGet<DeskOffice[]>("/api/v1/portal/desk/offices").then(setOffices);
  }

  useEffect(() => {
    reload();
  }, []);

  async function send(url: string, payload: unknown, method = "POST") {
    if (readOnly) {
      toast("Bu işlem için yetkiniz yok.", "error");
      return;
    }
    const response = await fetch(url, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Kaydedildi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    if (response.ok) reload();
  }

  const current = (offices ?? []).filter((office) => office.presence !== "archived");
  const archived = (offices ?? []).filter((office) => office.presence === "archived");
  const needle = query.trim().toLowerCase();
  const match = (office: DeskOffice) => {
    if (!needle) return true;
    const hay = `${office.name} ${ownerText(office.owner ?? { id: 0 })} ${(office.owners ?? []).map(ownerText).join(" ")}`.toLowerCase();
    return hay.includes(needle);
  };
  const currentVisible = current.filter(match);
  const archivedVisible = archived.filter(match);

  if (officeId) {
    const office = (offices ?? []).find((row) => String(row.id) === String(officeId));
    return (
      <section className="glass-card" data-screen="desk-office-detail">
        <p><Link className="glass-link" href={withLang(deskPath("ofisler"))}>← Ofisler</Link></p>
        {offices === null ? <Skeleton /> : office ? <OfficeCard office={office} send={send} readOnly={readOnly} tab={officeTab ?? "genel"} onReload={reload} /> : <EmptyState message="Ofis bulunamadı." />}
      </section>
    );
  }

  return (
    <section className="glass-card" id="ofisler" data-screen="desk-offices">
      <div className="glass-card-head">
        <h2>Ofisler</h2>
        {readOnly ? null : <CreateOfficeButton onCreated={reload} />}
      </div>
      {searchable ? (
        <label className="glass-fields">
          Ofis ara
          <input
            type="search"
            name="q"
            value={query}
            placeholder="Ad, yetkili, şehir"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      ) : null}
      {offices === null ? <Skeleton /> : currentVisible.length === 0 ? <EmptyState message="Kayıtlı ofis yok." /> : null}
      {searchable
        ? currentVisible.map((office) => <OfficeListRow key={office.id} office={office} />)
        : currentVisible.map((office) => <OfficeCard key={office.id} office={office} send={send} readOnly={readOnly} />)}
      {archivedVisible.length > 0 ? <h2>Arşiv</h2> : null}
      {searchable
        ? archivedVisible.map((office) => <OfficeListRow key={office.id} office={office} />)
        : archivedVisible.map((office) => <OfficeCard key={office.id} office={office} send={send} readOnly={readOnly} />)}
    </section>
  );
}
