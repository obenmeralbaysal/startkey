"use client";

import type { ReactNode } from "react";

import { pageMeta } from "@/lib/finance";
import { Pagination } from "@/components/portal/ui";

export function FinanceTable({
  columns,
  rows,
  rowKey,
  footer,
}: {
  columns: Array<{ key: string; label: string; render: (row: Record<string, unknown>) => ReactNode }>;
  rows: Record<string, unknown>[];
  rowKey: (row: Record<string, unknown>, index: number) => string;
  footer?: ReactNode;
}) {
  return (
    <div className="ux-table-wrap sk-finance-wrap">
      <table className="ux-table sk-finance-table">
        <thead>
          <tr>
            {columns.map((column) => <th key={column.key}>{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)}>
              {columns.map((column) => (
                <td key={column.key} data-label={column.label}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer}
      </table>
    </div>
  );
}

export function Pager({
  body,
  page,
  onPage,
}: {
  body: unknown;
  page: number;
  onPage: (page: number) => void;
}) {
  const meta = pageMeta(body);
  if (!meta || meta.total <= meta.perPage) return null;
  const pages = Math.max(1, Math.ceil(meta.total / meta.perPage));
  return (
    <Pagination className="sk-finance-pager" page={page} pages={pages} onPage={onPage} />
  );
}
