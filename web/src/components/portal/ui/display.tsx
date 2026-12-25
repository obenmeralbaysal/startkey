"use client";

import { ChevronRight, Inbox, X } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, HTMLAttributes, ReactNode } from "react";

import { STARTKEY_LOGO_HEIGHT, STARTKEY_LOGO_SRC, STARTKEY_LOGO_WIDTH } from "@/lib/startkey-brand";

import { cx } from "./helpers";
import { useUiCopy } from "./locale";
import styles from "./ui.module.css";

export function BrandLogo({ height = 40, className }: { height?: number; className?: string }) {
  // Logo tek kaynaktan gelir; boyut oranı korunur.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={STARTKEY_LOGO_SRC} alt="Startkey" height={height} width={Math.round((height * STARTKEY_LOGO_WIDTH) / STARTKEY_LOGO_HEIGHT)} />;
}

export function Card({ title, actions, padded = true, className, children, ...rest }: Omit<HTMLAttributes<HTMLElement>, "title"> & { title?: ReactNode; actions?: ReactNode; padded?: boolean }) {
  return (
    <section {...rest} className={cx(styles.card, padded && styles.padded, className)}>
      {title || actions ? (
        <header className={styles.cardHead}>
          {title ? <h2 className={styles.cardTitle}>{title}</h2> : null}
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export type BadgeTone = "neutral" | "navy" | "primary" | "success" | "warning";

export function StatusBadge({ tone = "neutral", icon, children }: { tone?: BadgeTone; icon?: ReactNode; children: ReactNode }) {
  return <span className={styles.badge} data-tone={tone}>{icon}{children}</span>;
}

/** Uygulanmış süzgeç: dokununca kalkar. */
export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const copy = useUiCopy();
  return (
    <button type="button" className={styles.filterChip} aria-label={copy.remove(label)} onClick={onRemove}>
      {label}
      <X size={14} aria-hidden="true" />
    </button>
  );
}

export function EmptyState({ icon, title, description, action, bordered = false }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; bordered?: boolean }) {
  return (
    <div className={cx(styles.empty, bordered && styles.card)}>
      <span className={styles.emptyIcon} aria-hidden="true">{icon ?? <Inbox size={48} strokeWidth={1.5} />}</span>
      <p className={styles.emptyTitle}>{title}</p>
      {description ? <p className={styles.emptyText}>{description}</p> : null}
      {action ? <div className={styles.emptyAction}>{action}</div> : null}
    </div>
  );
}

export function Spinner({ label, page = false }: { label?: string; page?: boolean }) {
  const copy = useUiCopy();
  return (
    <div className={cx(styles.spinner, page && styles.spinnerPage)} role="status">
      <span className={styles.spin} aria-hidden="true" />
      <span>{label ?? copy.loading}</span>
    </div>
  );
}

export type Column<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "start" | "end";
  /** Mobilde kartın başlığı olur, etiketi yazılmaz. */
  primary?: boolean;
};

export type DataTableProps<T> = {
  columns: readonly Column<T>[];
  rows: readonly T[] | undefined;
  rowKey: (row: T) => string | number;
  /** Tablonun ekran okuyucuya söylenen adı. */
  caption: string;
  empty?: ReactNode;
};

/** Masaüstünde tablo, mobilde etiketli kart. rows verilmemişse yükleniyor gösterir; veri çekmez, sıralamaz. */
export function DataTable<T>({ columns, rows, rowKey, caption, empty }: DataTableProps<T>) {
  const copy = useUiCopy();
  if (!rows) return <Spinner />;
  if (rows.length === 0) return <>{empty ?? <EmptyState title={copy.empty} />}</>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.hidden}>{caption}</caption>
        <thead>
          <tr>{columns.map((column) => <th key={column.key} scope="col" data-align={column.align}>{column.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key} data-align={column.align} data-primary={column.primary ? "" : undefined}>
                  {column.primary ? null : <span className={styles.cellLabel} aria-hidden="true">{column.header}</span>}
                  <span className={styles.cellValue}>{column.cell(row)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function List({ label, children }: { label?: string; children: ReactNode }) {
  return <ul className={styles.list} aria-label={label}>{children}</ul>;
}

export type ListRowProps = { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode; trailing?: ReactNode; href?: ComponentProps<typeof Link>["href"] };

export function ListRow({ title, subtitle, leading, trailing, href }: ListRowProps) {
  const body = (
    <>
      {leading ? <span className={styles.rowLeading}>{leading}</span> : null}
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {subtitle ? <span className={styles.rowSub}>{subtitle}</span> : null}
      </span>
      {trailing ? <span className={styles.rowTrailing}>{trailing}</span> : null}
      {href ? <ChevronRight size={18} aria-hidden="true" className={styles.rowArrow} /> : null}
    </>
  );
  return <li>{href ? <Link className={styles.row} href={href}>{body}</Link> : <div className={styles.row}>{body}</div>}</li>;
}
