"use client";

import { useState } from "react";

import { OfficeBillingExtras, billingRecord } from "@/components/portal/desk/finance/OfficeBilling";
import { officeCall, rows, text } from "@/components/portal/office/api";
import { PageFrame, RecordTable, RecordView, useOffice } from "@/components/portal/office/ui";
import { Form, useData } from "@/components/portal/office/work-shared";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { collaborationPath } from "@/lib/portal-ux";

export function Collaborations() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [direction, setDirection] = useState<"in" | "out">("in");
  const list = useData(collaborationPath(direction));
  async function send(id: unknown, action: "accept" | "reject") {
    try {
      await officeCall(`collaboration-requests/${id}/${action}`, officeId, { method: "PUT", body: {} });
      list.reload();
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "İşlem tamamlanamadı."}`);
    }
  }
  return (
    <PageFrame title={copy.collaborations}>
      <div className="ux-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={direction === "in"} onClick={() => setDirection("in")}>{copy.collaborationIn}</button>
        <button type="button" role="tab" aria-selected={direction === "out"} onClick={() => setDirection("out")}>{copy.collaborationOut}</button>
      </div>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      {rows(list.data).map((row) => (
        <div className="glass-actions" key={String(row.id)}>
          <span>{text(row, ["title", "name", "office_name"])}</span>
          <button className="glass-btn-lite" type="button" onClick={() => send(row.id, "accept")}>Kabul</button>
          <button className="glass-btn-lite" type="button" onClick={() => send(row.id, "reject")}>Red</button>
        </div>
      ))}
    </PageFrame>
  );
}

export function Lease() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("crm/lease-radar");
  return (
    <PageFrame title={copy.lease} description={copy.leaseDescription} crumb={[copy.office, copy.lease]}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} empty={copy.leaseEmpty} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

export function MatchmakingForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/matchmaking-weights");
  return (
    <section className="glass-card">
      <h2>Eşleşme</h2>
      <RecordView value={current.data} />
      <Form title="Skor" onSubmit={async (form) => {
        await officeCall("office/matchmaking-weights", officeId, {
          method: "POST",
          body: {
            min_match_score: Number(form.get("min_match_score")),
            price_weight: Number(form.get("price_weight")),
            size_weight: Number(form.get("size_weight")),
            weights: [],
          },
        });
        notice("Eşleşme kaydedildi.");
        current.reload();
      }}>
        <input name="min_match_score" type="number" min={0} max={100} placeholder="En düşük skor" required />
        <input name="price_weight" type="number" min={0} max={100} placeholder="Fiyat ağırlığı" required />
        <input name="size_weight" type="number" min={0} max={100} placeholder="Metrekare ağırlığı" required />
      </Form>
      <Form title="Özellik ağırlığı" onSubmit={async (form) => {
        const weight = String(form.get("match_weight") ?? "");
        await officeCall("office/matchmaking-weights", officeId, {
          method: "POST",
          body: {
            weights: [{
              attribute_definition_id: Number(form.get("attribute_definition_id")),
              match_weight: weight === "" ? null : Number(weight),
            }],
          },
        });
        notice("Ağırlık kaydedildi.");
        current.reload();
      }}>
        <input name="attribute_definition_id" type="number" placeholder="Özellik no" required />
        <input name="match_weight" type="number" min={0} max={100} placeholder="Ağırlık, boşsa varsayılan" />
      </Form>
    </section>
  );
}

export function BadgeForm() {
  const { officeId, notice } = useOffice();
  const list = useData("badges");
  const activityTypes = useData("activity-types");
  const [metric, setMetric] = useState("closings");
  return (
    <section className="glass-card">
      <h2>Rozetler</h2>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} />
      <Form title="Rozet" onSubmit={async (form) => {
        await officeCall("badges", officeId, {
          method: "POST",
          body: {
            title: form.get("title"),
            description: form.get("description") || null,
            metric,
            activity_type_id: metric === "calendar_activity" ? Number(form.get("activity_type_id")) : null,
            threshold: Number(form.get("threshold")),
            period: form.get("period"),
          },
        });
        notice("Rozet kaydedildi.");
        list.reload();
      }}>
        <input name="title" placeholder="Başlık" required />
        <input name="description" placeholder="Açıklama" />
        <select name="metric" value={metric} onChange={(event) => setMetric(event.target.value)}>
          <option value="active_portfolios">Açık portföy</option>
          <option value="total_portfolios">Tüm portföy</option>
          <option value="contacts">Kişi</option>
          <option value="showings">Gösterim</option>
          <option value="closings">Kapanış</option>
          <option value="calendar_activity">Takvim</option>
        </select>
        {metric === "calendar_activity" ? (
          <select name="activity_type_id" required defaultValue="">
            <option value="">Etkinlik türü</option>
            {rows(activityTypes.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
        ) : null}
        <input name="threshold" type="number" min={1} placeholder="Eşik" required />
        <select name="period" defaultValue="monthly"><option value="monthly">Aylık</option><option value="quarterly">Üç aylık</option><option value="yearly">Yıllık</option></select>
      </Form>
    </section>
  );
}

export function CommissionForm() {
  const { officeId, notice } = useOffice();
  const current = useData("commission-policy");
  const [tiers, setTiers] = useState<Array<{ threshold: string; rate: string }>>([]);
  return (
    <section className="glass-card">
      <h2>Hizmet bedeli</h2>
      <RecordView value={current.data} />
      <Form title="Kural" onSubmit={async (form) => {
        await officeCall("commission-policy", officeId, {
          method: "PUT",
          body: {
            period_unit: form.get("period_unit"),
            period_anchor: form.get("period_anchor"),
            starts_on: form.get("starts_on"),
            base_rate_percentage: Number(form.get("base_rate_percentage")),
            listing_scope: form.get("listing_scope"),
            requires_approval: form.get("requires_approval") === "1",
            tiers: tiers.flatMap((tier) => {
              const threshold = Number(tier.threshold);
              const rate = Number(tier.rate);
              return threshold > 0 ? [{ threshold_amount: threshold, rate_percentage: rate }] : [];
            }),
          },
        });
        notice("Hizmet bedeli kaydedildi.");
        current.reload();
      }}>
        {tiers.map((tier, index) => (
          <div key={index} className="glass-actions">
            <input value={tier.threshold} type="number" min="0.01" step="0.01" placeholder="Eşik tutar" onChange={(event) => setTiers((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, threshold: event.target.value } : item))} />
            <input value={tier.rate} type="number" min="0" max="100" step="0.01" placeholder="Dilim oranı" onChange={(event) => setTiers((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rate: event.target.value } : item))} />
            <button className="glass-btn-lite" type="button" onClick={() => setTiers((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Sil</button>
          </div>
        ))}
        <button className="glass-btn-lite" type="button" onClick={() => setTiers((current) => [...current, { threshold: "", rate: "" }])}>Dilim ekle</button>
        <select name="period_unit" defaultValue="monthly"><option value="monthly">Aylık</option><option value="yearly">Yıllık</option></select>
        <select name="period_anchor" defaultValue="calendar"><option value="calendar">Takvim</option><option value="anniversary">Yıldönümü</option></select>
        <input name="starts_on" type="date" required />
        <input name="base_rate_percentage" type="number" min={0} max={100} step="0.01" placeholder="Oran" required />
        <select name="listing_scope" defaultValue="all"><option value="all">Tümü</option><option value="sale">Satılık</option><option value="rent">Kiralık</option></select>
        <select name="requires_approval" defaultValue="0"><option value="0">Onaysız</option><option value="1">Onaylı</option></select>
      </Form>
    </section>
  );
}

export function SubscriptionForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/subscription");
  return (
    <section className="glass-card">
      <h2>Abonelik</h2>
      <RecordView value={current.data} />
      <Form title="Paket" onSubmit={async (form) => {
        await officeCall("office/subscription/upgrade", officeId, {
          method: "POST",
          body: { package_id: Number(form.get("package_id")), billing_interval: form.get("billing_interval") },
        });
        notice("Abonelik isteği kaydedildi.");
        current.reload();
      }}>
        <input name="package_id" type="number" placeholder="Paket no" required />
        <select name="billing_interval" defaultValue="month"><option value="month">Aylık</option><option value="year">Yıllık</option></select>
      </Form>
    </section>
  );
}

export function BillingForm() {
  const current = useData("hq/office/billing");
  return (
    <section className="glass-card" data-screen="office-billing">
      <h2 className="sk-no-print">Faturalar</h2>
      <OfficeBillingExtras payload={current.data} />
      <div className="sk-no-print">
        <RecordView value={billingRecord(current.data)} />
      </div>
    </section>
  );
}
