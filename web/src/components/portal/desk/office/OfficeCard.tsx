"use client";

import Link from "next/link";
import type { FormEvent } from "react";

import { OfficeUsers } from "@/components/portal/desk/office/ConsultantsTab";
import { limitText, money, ownerText, presenceLabel } from "@/components/portal/desk/office/format";
import { OFFICE_TAB_SCREENS } from "@/components/portal/desk/office/tabs";
import type { DeskOffice, LimitCell } from "@/components/portal/desk/office/types";
import { OfficeSectionTabs } from "@/components/portal/desk/OfficeSectionTabs";
import { deskPath, type OfficeTab } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

export function OfficeListRow({ office }: { office: DeskOffice }) {
  return (
    <Link className="glass-item" href={withLang(deskPath("ofisler", office.id))} data-office-id={office.id}>
      <p>
        <strong>{office.name}</strong>
        <span className="glass-muted"> · {presenceLabel(office.presence)} · {office.consultant_count} danışman</span>
      </p>
    </Link>
  );
}

export function OfficeCard({
  office,
  send,
  readOnly = false,
  tab,
  onReload,
}: {
  office: DeskOffice;
  send: (url: string, payload: unknown, method?: string) => void;
  readOnly?: boolean;
  tab?: OfficeTab;
  onReload?: () => void;
}) {
  const current: OfficeTab = tab ?? "genel";
  const tabbed = tab != null;
  const General = OFFICE_TAB_SCREENS.genel;
  const Package = OFFICE_TAB_SCREENS.paket;
  const Screen = OFFICE_TAB_SCREENS[current];

  return (
    <article className="glass-card">
      <div className="glass-card-head">
        <h3>{office.name}</h3>
        <OwnerLine office={office} />
        <span className="glass-pill" data-tone={office.presence}>{presenceLabel(office.presence)}</span>
        {office.location_needs_review ? (
          <span className="glass-pill" data-tone="hidden" title={office.location_note ?? undefined}>Konum kontrol edilmeli</span>
        ) : null}
      </div>
      {tabbed ? <OfficeSectionTabs officeId={office.id} current={current} /> : null}
      {!tabbed ? (
        <>
          <div className="glass-stats">
            <div className="glass-stat">
              <small>Danışman</small>
              <strong>{office.consultant_count}</strong>
            </div>
            <div className="glass-stat">
              <small>Bakiye</small>
              <strong>{money(office.balance)}</strong>
            </div>
            <div className="glass-stat">
              <small>Portföy</small>
              <strong>{limitText(office.limits.portfolios)}</strong>
              <Meter cell={office.limits.portfolios} />
            </div>
          </div>
          <General office={office} send={send} readOnly={readOnly} onReload={onReload} />
          <OfficeUsers officeId={office.id} readOnly={readOnly} />
          <Package office={office} send={send} readOnly={readOnly} onReload={onReload} />
        </>
      ) : (
        <Screen office={office} send={send} readOnly={readOnly} onReload={onReload} />
      )}
    </article>
  );
}

export function OwnerLine({ office }: { office: DeskOffice }) {
  const owners = office.owners && office.owners.length > 0 ? office.owners : office.owner ? [office.owner] : [];
  if (owners.length === 0) return null;
  return <p className="glass-muted">{owners.map(ownerText).filter(Boolean).join(", ")}</p>;
}

export function Meter({ cell }: { cell: LimitCell }) {
  if (cell.limit < 0) {
    return null;
  }
  const ratio = cell.limit === 0 ? 1 : Math.min(1, cell.used / cell.limit);
  return (
    <span className="glass-meter" data-full={ratio >= 1} role="meter" aria-valuemin={0} aria-valuemax={cell.limit} aria-valuenow={cell.used}>
      <span style={{ width: `${Math.round(ratio * 100)}%` }} />
    </span>
  );
}

export function submitInvoice(event: FormEvent<HTMLFormElement>, officeId: number, send: (url: string, payload: unknown) => void) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  send(`/api/v1/portal/offices/${officeId}/invoices`, {
    description: form.get("description"),
    amount: form.get("amount"),
  });
  event.currentTarget.reset();
}

export function submitLimit(event: FormEvent<HTMLFormElement>, officeId: number, send: (url: string, payload: unknown) => void) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  send(`/api/v1/portal/offices/${officeId}/limit-requests`, {
    resource: form.get("resource"),
    quantity: form.get("quantity"),
    note: form.get("note"),
  });
  event.currentTarget.reset();
}
