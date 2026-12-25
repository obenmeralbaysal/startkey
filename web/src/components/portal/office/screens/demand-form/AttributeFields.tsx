"use client";

import { attributeFilled, type DemandAttributeDef, type DemandAttributeValue } from "@/lib/demand-form";
import { boundValue, visibleDemandAttributes } from "@/lib/demand-wizard";

import styles from "./demand-form.module.css";

const YES_NO = [
  { value: "true", label: "Evet" },
  { value: "false", label: "Hayır" },
  { value: null, label: "Farketmez" },
];

export function AttributeFields({ defs, values, inComplex, invalid, onChange }: {
  defs: DemandAttributeDef[];
  values: DemandAttributeValue[];
  inComplex: boolean;
  invalid: Record<string, string>;
  onChange: (row: DemandAttributeValue) => void;
}) {
  const shown = visibleDemandAttributes(defs, values, inComplex);
  if (shown.length === 0) return null;
  return (
    <div className={styles.block} data-list="demand-attributes">
      <h3>Özellikler</h3>
      <div className={styles.attributes}>
        {shown.map((def) => (
          <AttributeField
            key={def.id}
            def={def}
            row={values.find((item) => item.definition_id === def.id)}
            bound={boundValue(def, inComplex) != null}
            error={invalid[`attribute-${def.id}`] ?? ""}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  );
}

function AttributeField({ def, row, bound, error, onChange }: {
  def: DemandAttributeDef;
  row: DemandAttributeValue | undefined;
  bound: boolean;
  error: string;
  onChange: (row: DemandAttributeValue) => void;
}) {
  const current: DemandAttributeValue = row ?? { definition_id: def.id, value: null, min_value: null, max_value: null, is_deal_breaker: false };
  const filled = attributeFilled(current);
  const set = (part: Partial<DemandAttributeValue>) => {
    const next = { ...current, ...part };
    onChange(attributeFilled(next) ? next : { ...next, is_deal_breaker: false });
  };
  const picked = Array.isArray(current.value) ? current.value : [];
  return (
    <div className={styles.attribute} role="group" aria-label={def.label} data-field={`attribute-${def.id}`} data-invalid={error ? true : undefined}>
      <div className={styles.head}>
        <strong>{def.label}{def.critical ? <span className={styles.error}> *</span> : null}</strong>
        {bound ? <span className="glass-chip" title="Seçilen site nedeniyle otomatik işaretlendi.">Otomatik</span> : null}
      </div>
      {def.kind === "range" ? (
        <div className={styles.pair}>
          <input type="number" inputMode="decimal" value={current.min_value ?? ""} placeholder="En az" aria-label={`${def.label} en az`} onChange={(event) => set({ min_value: numberOf(event.target.value) })} />
          <input type="number" inputMode="decimal" value={current.max_value ?? ""} placeholder="En çok" aria-label={`${def.label} en çok`} onChange={(event) => set({ max_value: numberOf(event.target.value) })} />
        </div>
      ) : def.kind === "multi" ? (
        <div className="glass-chips">
          {def.options.map((option) => {
            const on = picked.includes(option);
            return (
              <button key={option} className="glass-chip" type="button" aria-pressed={on} onClick={() => set({ value: on ? picked.filter((item) => item !== option) : [...picked, option] })}>{option}</button>
            );
          })}
        </div>
      ) : def.kind === "bool" ? (
        <div className="glass-segment" role="tablist" aria-label={def.label}>
          {YES_NO.map((item) => (
            <button key={item.label} type="button" role="tab" disabled={bound} aria-selected={current.value === item.value} onClick={() => set({ value: item.value })}>{item.label}</button>
          ))}
        </div>
      ) : (
        <input type="text" value={typeof current.value === "string" ? current.value : ""} aria-label={def.label} onChange={(event) => set({ value: event.target.value || null })} />
      )}
      {filled ? (
        <label className={styles.lock}>
          <input type="checkbox" checked={current.is_deal_breaker} onChange={(event) => set({ is_deal_breaker: event.target.checked })} />
          Olmazsa olmaz
        </label>
      ) : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}

function numberOf(value: string): number | null {
  const number = value.trim() === "" ? NaN : Number(value);
  return Number.isFinite(number) ? number : null;
}
