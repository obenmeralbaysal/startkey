"use client";

import type { OfficeRecord } from "@/components/portal/office/api";
import { CONTACT_LANGUAGES, GENDERS, scoreDisplay, stageLabel } from "@/lib/customers";

import styles from "./customers.module.css";

export function CustomerFacts({ record }: { record: OfficeRecord | null }) {
  if (!record) return null;
  const score = scoreDisplay(record.score);
  const stage = text(record.stage_label) || stageLabel(record.stage) || "—";
  return (
    <dl className={styles.facts}>
      <Fact label="Aşaması" value={stage} />
      <div>
        <dt>Müşteri Puanı</dt>
        <dd><span className={styles.badge} title={score.title || undefined}>{score.text}</span></dd>
      </div>
      <Fact label="Cinsiyet" value={labelOf(GENDERS, record.gender)} />
      <Fact label="Uyruk" value={text(record.nationality) || "—"} />
      <Fact label="İletişim Dili" value={labelOf(CONTACT_LANGUAGES, record.contact_language)} />
      <Fact label="Gelir" value={range(record.income_min, record.income_max, record.income_currency)} />
      <Fact label="Yatırım Bütçesi" value={range(record.investment_budget_min, record.investment_budget_max, null)} />
      <Fact label="Kiralama Bütçesi" value={range(record.rent_budget_min, record.rent_budget_max, null)} />
    </dl>
  );
}

export function ScoreBadge({ score }: { score: unknown }) {
  const view = scoreDisplay(score);
  return <span className={styles.badge} title={view.title || undefined}>{view.text}</span>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function labelOf(options: readonly { value: string; label: string }[], value: unknown): string {
  const found = options.find((item) => item.value === value);
  return found?.label ?? "—";
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function range(min: unknown, max: unknown, currency: unknown): string {
  const left = num(min);
  const right = num(max);
  if (!left && !right) return "—";
  const span = left && right ? `${left} – ${right}` : left || right;
  return typeof currency === "string" && currency.trim() ? `${span} ${currency}` : span;
}

function num(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return new Intl.NumberFormat("tr-TR").format(value);
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return new Intl.NumberFormat("tr-TR").format(Number(value));
  return "";
}
