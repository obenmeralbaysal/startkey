"use client";

import type { ReactNode } from "react";

import { hasRange, type DemandAttributeDef, type DemandDraft, type DemandLocation } from "@/lib/demand-form";
import { complexSelected, DURATION_OPTIONS, groupedNumber, parseGrouped, placeComplex, TOLERANCE_OPTIONS, withCurrent, withoutEmptyLocks } from "@/lib/demand-wizard";

import { AttributeFields } from "./AttributeFields";
import { LocationField, type PendingPlace } from "./LocationField";
import styles from "./demand-form.module.css";

export type Attributes = { defs: DemandAttributeDef[]; state: "loading" | "failed" | "ready"; retry: () => void };

export function DetailsStep({ draft, editing, attributes, names, invalid, onDraft, onAddPlace, onRemovePlace, onName, onPending }: {
  draft: DemandDraft;
  editing: boolean;
  attributes: Attributes;
  names: Record<number, string>;
  invalid: Record<string, string>;
  onDraft: (change: (current: DemandDraft) => DemandDraft) => void;
  onAddPlace: (cityId: number, districtId: number | null, neighborhoodIds: number[], wholeDistrict: boolean) => void;
  onRemovePlace: (index: number) => void;
  onName: (id: number, name: string) => void;
  onPending: (pending: PendingPlace | null) => void;
}) {
  const set = (part: Partial<DemandDraft>) => onDraft((current) => withoutEmptyLocks({ ...current, ...part }));
  const separate = draft.m2_tolerance_percent != null;
  const locked = draft.price_is_deal_breaker && draft.size_is_deal_breaker;

  function setComplex(index: number, complex: { id: number; name: string } | null) {
    if (complex) onName(complex.id, complex.name);
    onDraft((current) => {
      const place: DemandLocation | undefined = current.locations[index];
      if (!place) return current;
      const next = { ...place, complex_id: complex?.id ?? null };
      return {
        ...current,
        locations: complex
          ? placeComplex(current.locations, next)
          : current.locations.map((row, at) => (at === index ? next : row)),
      };
    });
  }

  return (
    <>
      {!editing ? (
        <Block title="Atama" field="pool" error={invalid.pool}>
          <label>
            <input type="checkbox" checked={draft.is_pool} onChange={(event) => set({ is_pool: event.target.checked })} />
            Havuz talebi olarak kaydet (atanmamış)
          </label>
          <p className={styles.hint}>Danışman atanmaz; talep ofis havuzunda bekler. Müşterinin e-posta adresi gerekir.</p>
        </Block>
      ) : null}
      <Block title="İşlem türü" field="type" error={invalid.type}>
        <div className="glass-segment" role="tablist" aria-label="İşlem türü">
          {([["sale", "Satılık"], ["rent", "Kiralık"]] as const).map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={draft.type === value} onClick={() => set({ type: value })}>{label}</button>
          ))}
        </div>
      </Block>
      <RangeBlock
        title="Fiyat aralığı (TL)" field="price" name="fiyat" error={invalid.price}
        min={draft.min_price} max={draft.max_price} locked={draft.price_is_deal_breaker}
        onChange={(min, max, lock) => set({ min_price: min, max_price: max, price_is_deal_breaker: lock })}
      />
      <RangeBlock
        title="m² aralığı" field="size" name="m²" error={invalid.size}
        min={draft.min_size} max={draft.max_size} locked={draft.size_is_deal_breaker}
        onChange={(min, max, lock) => set({ min_size: min, max_size: max, size_is_deal_breaker: lock })}
      />
      {!locked ? (
        <Block title="Eşleşme toleransı" field="tolerance">
          <div className={separate ? styles.tolerances : undefined}>
            <Tolerance label={separate ? "Fiyat toleransı" : "Tolerans"} value={draft.price_tolerance_percent} onChange={(value) => set({ price_tolerance_percent: value })} />
            {separate ? <Tolerance label="m² toleransı" value={draft.m2_tolerance_percent} onChange={(value) => set({ m2_tolerance_percent: value })} /> : null}
          </div>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => set({ m2_tolerance_percent: separate ? null : draft.price_tolerance_percent ?? 10 })}>
              {separate ? "Tek toleransa dön" : "Ayrı tolerans belirle"}
            </button>
          </div>
          <p className={styles.hint}>«Olmazsa olmaz» kilitli alanlarda tolerans uygulanmaz; aralığın dışındaki portföyler eşleşmez.</p>
        </Block>
      ) : null}
      {!editing ? (
        <Block title="Talep süresi" field="duration">
          <label className="ux-field">
            <span>Geçerlilik</span>
            <select value={draft.duration_days ?? ""} onChange={(event) => set({ duration_days: Number(event.target.value) })}>
              {withCurrent(DURATION_OPTIONS, draft.duration_days, (value) => `${value} gün`).map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}
            </select>
          </label>
        </Block>
      ) : null}
      <LocationField
        locations={draft.locations} names={names} invalid={invalid.location ?? ""}
        onAdd={onAddPlace} onRemove={onRemovePlace} onComplex={setComplex} onPending={onPending}
      />
      {attributes.state === "loading" ? <p className={styles.hint} role="status">Kategori özellikleri yükleniyor…</p> : null}
      {attributes.state === "failed" ? (
        <p className={styles.error} role="alert">Kategori özellikleri yüklenemedi. <button className="glass-btn-lite" type="button" onClick={attributes.retry}>Tekrar dene</button></p>
      ) : null}
      <AttributeFields
        defs={attributes.defs} values={draft.attributes} inComplex={complexSelected(draft)} invalid={invalid}
        onChange={(row) => onDraft((current) => ({
          ...current,
          attributes: [...current.attributes.filter((item) => item.definition_id !== row.definition_id), row],
        }))}
      />
      <Block title="Notlar" field="notes">
        <textarea value={draft.notes} rows={3} aria-label="Notlar" placeholder="Ek bilgiler" onChange={(event) => set({ notes: event.target.value })} />
      </Block>
      <details className={`${styles.block} ${styles.more}`} data-field="extra">
        <summary>Ek tercihler</summary>
        <div className={styles.attributes}>
          <label className="ux-field">
            <span>Talep amacı</span>
            <select value={draft.purpose} onChange={(event) => set({ purpose: event.target.value as DemandDraft["purpose"] })}>
              <option value="">Seçilmedi</option>
              <option value="yatirim">Yatırım</option>
              <option value="kullanim">Kullanım</option>
            </select>
          </label>
          <label className="ux-field">
            <span>ROI (yıl)</span>
            <input type="number" min={1} max={50} value={draft.roi_years ?? ""} onChange={(event) => set({ roi_years: event.target.value === "" ? null : Number(event.target.value) })} />
          </label>
          <label className="ux-field">
            <span>Evcil hayvan</span>
            <select value={draft.pets} onChange={(event) => set({ pets: event.target.value as DemandDraft["pets"] })}>
              <option value="">Seçilmedi</option>
              <option value="farketmez">Farketmez</option>
              <option value="evet">Evet</option>
              <option value="hayir">Hayır</option>
            </select>
          </label>
          <label className="ux-field">
            <span>Maksimum bina yaşı</span>
            <select value={draft.max_building_age ?? ""} onChange={(event) => set({ max_building_age: event.target.value === "" ? null : event.target.value === "10+" ? "10+" : Number(event.target.value) })}>
              <option value="">Seçilmedi</option>
              {Array.from({ length: 10 }, (_, index) => index + 1).map((age) => <option key={age} value={age}>{age}</option>)}
              <option value="10+">10+</option>
            </select>
          </label>
        </div>
      </details>
      <label>
        <input type="checkbox" checked={draft.match_network} onChange={(event) => set({ match_network: event.target.checked })} />
        Diğer Startkey portföyleri ile eşleşsin
      </label>
    </>
  );
}

function Block({ title, field, error, action, children }: { title: string; field: string; error?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.block} data-field={field} data-invalid={error ? true : undefined}>
      <div className={styles.head}><h3>{title}</h3>{action}</div>
      {children}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}

function RangeBlock({ title, field, name, error, min, max, locked, onChange }: {
  title: string;
  field: string;
  name: string;
  error?: string;
  min: number | null;
  max: number | null;
  locked: boolean;
  onChange: (min: number | null, max: number | null, locked: boolean) => void;
}) {
  const empty = !hasRange(min, max);
  return (
    <Block
      title={title} field={field} error={error}
      action={(
        <label className={styles.lock} data-off={empty || undefined}>
          <input type="checkbox" checked={locked} disabled={empty} aria-label={`${title} olmazsa olmaz`} onChange={(event) => onChange(min, max, event.target.checked)} />
          Olmazsa olmaz
        </label>
      )}
    >
      <div className={styles.pair}>
        <label className="ux-field">
          <span>Min {name}</span>
          <input inputMode="numeric" autoComplete="off" value={groupedNumber(min)} onChange={(event) => onChange(parseGrouped(event.target.value), max, locked)} />
        </label>
        <label className="ux-field">
          <span>Max {name}</span>
          <input inputMode="numeric" autoComplete="off" value={groupedNumber(max)} onChange={(event) => onChange(min, parseGrouped(event.target.value), locked)} />
        </label>
      </div>
    </Block>
  );
}

function Tolerance({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  return (
    <label className="ux-field">
      <span>{label}</span>
      <select value={value ?? 10} onChange={(event) => onChange(Number(event.target.value))}>
        {withCurrent(TOLERANCE_OPTIONS, value, (percent) => `%${percent}`).map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}
      </select>
    </label>
  );
}
