"use client";

import type { ReactNode } from "react";

export function P11Table({ columns, rows }: { columns: readonly string[]; rows: { id: string; cells: ReactNode[] }[] }) {
  return (
    <div className="ux-table-wrap" style={{ minWidth: 0, overflow: "hidden" }}>
      <table className="ux-table" style={{ minWidth: 0, width: "100%" }}>
        <thead>
          <tr>
            {columns.map((column) => <th key={column}>{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {row.cells.map((cell, index) => (
                <td key={columns[index] ?? index} data-label={columns[index] ?? ""} style={{ minWidth: 0, overflowWrap: "anywhere" }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
