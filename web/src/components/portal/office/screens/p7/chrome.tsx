"use client";

import type { ReactNode } from "react";

import { OfficeError } from "@/components/portal/office/api";

export const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)", maxWidth: "100%", whiteSpace: "normal" } as const;
export const fieldStyle = { minHeight: "var(--tap)", width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box" as const } as const;
export const stack = { display: "grid", gap: 12, minWidth: 0 } as const;
export const wrap = { display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0, alignItems: "center" } as const;

export function errorMessage(caught: unknown, fallback: string): string {
  if (caught instanceof OfficeError && caught.message.trim()) return caught.message;
  if (caught instanceof Error && caught.message.trim()) return caught.message;
  return fallback;
}

export function Tabs({ tabs, current, onChange }: { tabs: { id: string; label: string }[]; current: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" style={wrap}>
      {tabs.map((tab) => (
        <button key={tab.id} className={current === tab.id ? "glass-btn" : "glass-btn-lite"} type="button" role="tab" aria-selected={current === tab.id} style={tap} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, last, total, onPage }: { page: number; last: number; total: number; onPage: (page: number) => void }) {
  if (last <= 1) return total > 0 ? <p className="glass-muted">{total} kayıt</p> : null;
  return (
    <div style={wrap}>
      <button className="glass-btn-lite" type="button" style={tap} disabled={page <= 1} onClick={() => onPage(page - 1)}>Önceki</button>
      <span>{page} / {last}</span>
      <button className="glass-btn-lite" type="button" style={tap} disabled={page >= last} onClick={() => onPage(page + 1)}>Sonraki</button>
    </div>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
  allowEmpty = true,
  emptyLabel = "Tümü",
}: {
  label: string;
  value: string;
  options: readonly { id: string; label: string }[];
  onChange: (value: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  return (
    <label style={{ display: "grid", gap: 4, minWidth: 0, flex: "1 1 12rem" }}>
      <span>{label}</span>
      <select aria-label={label} value={value} style={fieldStyle} onChange={(event) => onChange(event.target.value)}>
        {allowEmpty ? <option value="">{emptyLabel}</option> : null}
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function QueryInput({ label, value, onCommit }: { label: string; value: string; onCommit: (value: string) => void }) {
  return (
    <input
      key={value}
      aria-label={label}
      placeholder={label}
      defaultValue={value}
      style={{ ...fieldStyle, flex: "1 1 12rem" }}
      onBlur={(event) => {
        if (event.target.value !== value) onCommit(event.target.value);
      }}
    />
  );
}

export function TextControl({ label, name, value, onChange, required = false }: { label: string; name?: string; value?: string; onChange?: (value: string) => void; required?: boolean }) {
  const shared = { "aria-label": label, placeholder: label, required, style: fieldStyle, name };
  if (onChange) {
    return <input {...shared} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />;
  }
  return <input {...shared} defaultValue={value} />;
}

export function SiteLink({ url }: { url: string }) {
  if (!url) return <span className="glass-muted">—</span>;
  if (!/^https?:\/\//i.test(url)) return url;
  return <a href={url} target="_blank" rel="noreferrer">{url}</a>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass-card" style={stack}>
      <div style={{ ...wrap, justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
