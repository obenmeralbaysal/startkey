"use client";

import { useMemo } from "react";

import { isRecord } from "@/components/portal/office/api";
import { useSearchText } from "@/components/portal/office/list-controls";
import { useRemote } from "@/components/portal/office/portfolio-detail/shared";
import { Button, Card, FilterChip, Input, PriceInput, SearchableSelect, Select } from "@/components/portal/ui";
import { fill, PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { draftChoices } from "@/lib/draft-attributes";
import type { Locale } from "@/lib/locales";
import { PORTFOLIO_SORTS, type PortfolioAttributes, type PortfolioDeal, type PortfolioListState, type PortfolioSort } from "@/lib/portfolio-list";

import styles from "./portfolio-list.module.css";

type Change = (patch: Partial<PortfolioListState>) => void;
type Named = { id: string | number; name: string };

export type AttributeFilter = { id: string; label: string; kind: "choice" | "number" | "boolean"; options: string[] };

/** Yes and no are stored both as 1/0 and as true/false, so the filter asks for either form. */
const YES = ["1", "true"];
const NO = ["0", "false"];

const isYes = (value: string | readonly string[] | undefined) => Array.isArray(value) && value.length === YES.length && value.includes("true");
const isNo = (value: string | readonly string[] | undefined) => Array.isArray(value) && value.length === NO.length && value.includes("false");

/** Filterable features of the chosen category. Nothing is asked until a category is chosen. */
export function useAttributeFilters(category: string, type: PortfolioDeal, officeId: number | null): AttributeFilter[] {
  const remote = useRemote(category ? `categories/${category}/attributes?include_inherited=1${type ? `&type=${type}` : ""}` : "");
  return useMemo(() => {
    const payload = remote.data;
    const source = Array.isArray(payload) ? payload : isRecord(payload) && Array.isArray(payload.data) ? payload.data : [];
    return source.filter(isRecord).flatMap((row): AttributeFilter[] => {
      const id = Number(row.id);
      const label = typeof row.label === "string" ? row.label.trim() : "";
      if (!Number.isInteger(id) || id <= 0 || !label || row.scope === "complex") return [];
      if (row.office_id != null && row.office_id !== "" && Number(row.office_id) !== officeId) return [];
      const input = String(row.input_type ?? "");
      if (input === "number" || input === "boolean") return [{ id: String(id), label, kind: input, options: [] }];
      const options = input === "select" || input === "multiselect" ? draftChoices(row.options) : [];
      return options.length > 0 ? [{ id: String(id), label, kind: "choice", options }] : [];
    });
  }, [remote.data, officeId]);
}

function withAttribute(attrs: PortfolioAttributes, id: string, value: string | string[]): PortfolioAttributes {
  const next: Record<string, string | readonly string[]> = { ...attrs };
  if (value.length > 0) next[id] = value;
  else delete next[id];
  return next;
}

function PriceBox({ label, value, onValue }: { label: string; value: string; onValue: (value: string) => void }) {
  const [text, setText] = useSearchText(value, onValue);
  return <PriceInput label={label} value={text ? Number(text) : undefined} onChange={(next) => setText(next ? String(Math.round(next)) : "")} />;
}

function NumberBox({ label, value, placeholder, onValue }: { label: string; value: string; placeholder: string; onValue: (value: string) => void }) {
  const [text, setText] = useSearchText(value, onValue);
  return <Input label={label} inputMode="numeric" value={text} placeholder={placeholder} onChange={(event) => setText(event.target.value)} />;
}

export function SortSelect({ sort, locale, onSort, className }: { sort: PortfolioSort; locale: Locale; onSort: (sort: PortfolioSort) => void; className?: string }) {
  const copy = PORTFOLIO_LIST_COPY[locale];
  return (
    <Select
      className={className}
      aria-label={copy.sort}
      value={sort}
      options={PORTFOLIO_SORTS.map((value) => ({ value, label: copy.sorts[value] }))}
      onChange={(event) => onSort(PORTFOLIO_SORTS.find((item) => item === event.target.value) ?? "")}
    />
  );
}

export function FilterPanel({ id, state, change, locale, categories, advisors, attributes, onClear, active }: {
  id: string;
  state: PortfolioListState;
  change: Change;
  locale: Locale;
  categories: readonly { id: string; path: string }[];
  /** Null when the viewer cannot filter by consultant. */
  advisors: readonly Named[] | null;
  attributes: readonly AttributeFilter[];
  onClear: () => void;
  active: number;
}) {
  const copy = PORTFOLIO_LIST_COPY[locale];
  const base = PORTAL_UX_COPY[locale].listings;
  const [text, setText] = useSearchText(state.q, (q) => change({ q }));
  const deals: { value: PortfolioDeal; label: string }[] = [{ value: "", label: copy.typeAll }, { value: "sale", label: copy.sale }, { value: "rent", label: copy.rent }];
  return (
    <Card id={id} title={copy.filterTitle} actions={active > 0 ? <Button variant="ghost" size="sm" onClick={onClear}>{copy.clearAll}</Button> : null}>
      <div className={styles.filters}>
        <Input className={styles.wide} label={copy.searchLabel} type="search" value={text} placeholder={base.search} onChange={(event) => setText(event.target.value)} />
        <div className={styles.field} role="group" aria-label={copy.type}>
          <span aria-hidden="true">{copy.type}</span>
          <div className={styles.segment}>
            {deals.map((item) => <button key={item.value} type="button" aria-pressed={state.type === item.value} onClick={() => change({ type: item.value })}>{item.label}</button>)}
          </div>
        </div>
        <div className={styles.onlyNarrow}>
          <Select label={copy.sort} value={state.sort} options={PORTFOLIO_SORTS.map((value) => ({ value, label: copy.sorts[value] }))} onChange={(event) => change({ sort: PORTFOLIO_SORTS.find((item) => item === event.target.value) ?? "" })} />
        </div>
        <PriceBox label={copy.priceMin} value={state.priceMin} onValue={(priceMin) => change({ priceMin })} />
        <PriceBox label={copy.priceMax} value={state.priceMax} onValue={(priceMax) => change({ priceMax })} />
        <SearchableSelect
          label={copy.category}
          placeholder={copy.any}
          value={state.category}
          options={categories.map((item) => ({ value: item.id, label: item.path }))}
          onChange={(category) => change({ category, attrs: {} })}
        />
        {advisors ? (
          <SearchableSelect
            label={copy.consultant}
            placeholder={copy.any}
            sortLocale
            value={state.consultant}
            options={advisors.map((item) => ({ value: String(item.id), label: item.name }))}
            onChange={(consultant) => change({ consultant })}
          />
        ) : null}
      </div>
      {attributes.length > 0 ? (
        <fieldset className={styles.attributes}>
          <legend>{copy.attributes}</legend>
          <div className={styles.filters}>
            {attributes.map((item) => {
              const value = state.attrs[item.id];
              const set = (next: string | string[]) => change({ attrs: withAttribute(state.attrs, item.id, next) });
              if (item.kind === "number") return <NumberBox key={item.id} label={item.label} placeholder={copy.value} value={typeof value === "string" ? value : ""} onValue={set} />;
              if (item.kind === "boolean") {
                return (
                  <div key={item.id} className={styles.field} role="group" aria-label={item.label}>
                    <span aria-hidden="true">{item.label}</span>
                    <div className={styles.segment}>
                      <button type="button" aria-pressed={!isYes(value) && !isNo(value)} onClick={() => set([])}>{copy.any}</button>
                      <button type="button" aria-pressed={isYes(value)} onClick={() => set(YES)}>{copy.yes}</button>
                      <button type="button" aria-pressed={isNo(value)} onClick={() => set(NO)}>{copy.no}</button>
                    </div>
                  </div>
                );
              }
              const picked = Array.isArray(value) ? (value as readonly string[]) : [];
              return (
                <div key={item.id} className={`${styles.field} ${styles.wide}`} role="group" aria-label={item.label}>
                  <span aria-hidden="true">{item.label}</span>
                  <div className={styles.options}>
                    {item.options.map((option) => {
                      const on = picked.includes(option);
                      return <button key={option} type="button" className={styles.option} aria-pressed={on} onClick={() => set(on ? picked.filter((entry) => entry !== option) : [...picked, option])}>{option}</button>;
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </Card>
  );
}

export function ActiveFilters({ state, change, locale, categories, advisors, attributes, onClear }: {
  state: PortfolioListState;
  change: Change;
  locale: Locale;
  categories: readonly { id: string; path: string }[];
  advisors: readonly Named[] | null;
  attributes: readonly AttributeFilter[];
  onClear: () => void;
}) {
  const copy = PORTFOLIO_LIST_COPY[locale];
  const price = (value: string) => new Intl.NumberFormat("tr-TR").format(Number(value));
  const chips: { key: string; label: string; clear: Partial<PortfolioListState> }[] = [];
  if (state.q.trim()) chips.push({ key: "q", label: `${copy.searchLabel}: ${state.q.trim()}`, clear: { q: "" } });
  if (state.type) chips.push({ key: "type", label: state.type === "sale" ? copy.sale : copy.rent, clear: { type: "" } });
  if (state.category) chips.push({ key: "category", label: categories.find((item) => item.id === state.category)?.path ?? copy.category, clear: { category: "", attrs: {} } });
  if (state.consultant) chips.push({ key: "consultant", label: advisors?.find((item) => String(item.id) === state.consultant)?.name ?? copy.consultant, clear: { consultant: "" } });
  if (state.priceMin) chips.push({ key: "min", label: `${copy.priceMin}: ${price(state.priceMin)}`, clear: { priceMin: "" } });
  if (state.priceMax) chips.push({ key: "max", label: `${copy.priceMax}: ${price(state.priceMax)}`, clear: { priceMax: "" } });
  for (const [id, value] of Object.entries(state.attrs)) {
    const name = attributes.find((item) => item.id === id)?.label ?? copy.attributes;
    const text = typeof value === "string" ? value : isYes(value) ? copy.yes : isNo(value) ? copy.no : value.join(", ");
    chips.push({ key: `attr-${id}`, label: `${name}: ${text}`, clear: { attrs: withAttribute(state.attrs, id, []) } });
  }
  if (chips.length === 0) return null;
  return (
    <div className={styles.chips} role="group" aria-label={copy.activeFilters}>
      {chips.map((chip) => <FilterChip key={chip.key} label={chip.label} onRemove={() => change(chip.clear)} />)}
      <Button variant="ghost" size="sm" onClick={onClear}>{copy.clearAll}</Button>
    </div>
  );
}

export function rangeText(locale: Locale, range: { from: number; to: number; total: number } | null): string {
  return range ? fill(PORTFOLIO_LIST_COPY[locale].range, range) : "";
}
