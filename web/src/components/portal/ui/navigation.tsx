"use client";

import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { Button, IconButton } from "./button";
import { cx, pageItems } from "./helpers";
import { useUiCopy } from "./locale";
import styles from "./ui.module.css";

export type PageHeaderProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Çok adımlı formda ilerleme çubuğu. */
  step?: { current: number; total: number };
};

export function PageHeader({ title, subtitle, icon, actions, onBack, backLabel, step }: PageHeaderProps) {
  const copy = useUiCopy();
  return (
    <header className={styles.pageHead}>
      <div className={styles.pageHeadRow}>
        {onBack ? <IconButton label={backLabel ?? copy.previous} onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></IconButton> : null}
        {icon ? <span className={styles.pageIcon} aria-hidden="true">{icon}</span> : null}
        <div className={styles.pageText}>
          <h1 className={styles.pageTitle}>{title}</h1>
          {subtitle ? <p className={styles.pageSub}>{subtitle}</p> : null}
        </div>
        {actions ? <div className={cx(styles.actions, styles.pageActions)}>{actions}</div> : null}
      </div>
      {step ? (
        <div className={styles.steps} role="progressbar" aria-label={copy.step(step.current, step.total)} aria-valuemin={1} aria-valuemax={step.total} aria-valuenow={step.current}>
          {Array.from({ length: step.total }, (_, index) => <span key={index} data-done={index < step.current ? "" : undefined} />)}
        </div>
      ) : null}
    </header>
  );
}

export type TabItem<T extends string> = { id: T; label: ReactNode; count?: number; disabled?: boolean };

export type TabsProps<T extends string> = {
  tabs: ReadonlyArray<TabItem<T>>;
  current: T;
  onChange: (id: T) => void;
  label?: string;
  /** line: altı çizgili ana sekmeler. pill: kart içi kısa seçim. */
  variant?: "line" | "pill";
};

export function Tabs<T extends string>({ tabs, current, onChange, label, variant = "line" }: TabsProps<T>) {
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step && event.key !== "Home" && event.key !== "End") return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    const from = items.indexOf(document.activeElement as HTMLButtonElement);
    if (from < 0) return;
    event.preventDefault();
    const to = step ? (from + step + items.length) % items.length : event.key === "Home" ? 0 : items.length - 1;
    items[to].focus();
    items[to].click();
  }

  return (
    <div className={variant === "line" ? styles.tabs : styles.pills} role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={tab.id === current} tabIndex={tab.id === current ? 0 : -1} disabled={tab.disabled} onClick={() => onChange(tab.id)}>
          {tab.label}
          {tab.count === undefined ? null : <span className={styles.tabCount}>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export type PaginationProps = {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  /** Bulunduğu ekranın yerleşim sınıfı. */
  className?: string;
  /** Sayfa numaralarını düğme olarak gösterir; dar ekranda «2 / 9» kalır. */
  numbers?: boolean;
  /** Ortadaki yazı; verilmezse «2 / 9». */
  summary?: ReactNode;
  disabled?: boolean;
};

export function Pagination({ page, pages, onPage, className, numbers = false, summary, disabled = false }: PaginationProps) {
  const copy = useUiCopy();
  return (
    <nav className={className ?? styles.pager} aria-label={copy.pagination}>
      <Button variant="secondary" size="md" className={styles.pagerBtn} disabled={disabled || page <= 1} leftIcon={<ChevronLeft size={18} aria-hidden="true" />} onClick={() => onPage(page - 1)}>{copy.previous}</Button>
      {numbers ? (
        <span className={styles.pageNumbers}>
          {pageItems(page, pages).map((item, index) => item === "gap"
            ? <span key={`gap-${index}`} aria-hidden="true">…</span>
            : <button key={item} type="button" aria-label={`${copy.page} ${item}`} aria-current={item === page ? "page" : undefined} disabled={disabled} onClick={() => onPage(item)}>{item}</button>)}
        </span>
      ) : null}
      <span className={cx(styles.pagerText, numbers && styles.pagerTextNarrow)}>{summary ?? `${page} / ${pages}`}</span>
      <Button variant="secondary" size="md" className={styles.pagerBtn} disabled={disabled || page >= pages} rightIcon={<ChevronRight size={18} aria-hidden="true" />} onClick={() => onPage(page + 1)}>{copy.next}</Button>
    </nav>
  );
}

export function Accordion({ title, description, badge, defaultOpen = false, children }: { title: ReactNode; description?: ReactNode; badge?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={styles.card}>
      <button type="button" id={`${id}-head`} className={styles.accordionHead} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className={styles.rowText}>
          <span className={styles.accordionTitle}>{title}</span>
          {description ? <span className={styles.rowSub}>{description}</span> : null}
        </span>
        {badge}
        <ChevronDown size={20} aria-hidden="true" className={styles.chevron} />
      </button>
      <div id={id} role="region" aria-labelledby={`${id}-head`} className={styles.accordionBody} hidden={!open}>{children}</div>
    </section>
  );
}
