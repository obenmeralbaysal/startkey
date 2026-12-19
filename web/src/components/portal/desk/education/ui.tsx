"use client";

import type { ReactNode } from "react";

import { ConfirmDialog } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";

import styles from "./education.module.css";

export function TabBar({ tabs, current, onChange }: { tabs: ReadonlyArray<readonly [string, string]>; current: string; onChange: (id: string) => void }) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map(([id, label]) => (
        <button key={id} className={current === id ? "glass-btn" : "glass-btn-lite"} type="button" role="tab" aria-selected={current === id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ message, error }: { message: string; error?: boolean }) {
  if (!message) return null;
  return (
    <p className="glass-notice" data-tone={error ? "error" : undefined} role={error ? "alert" : "status"}>
      {message}
    </p>
  );
}

export function Pager({ page, total, perPage, onPage }: { page: number; total: number; perPage: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / Math.max(perPage, 1)));
  if (total <= perPage) return null;
  return (
    <div className={styles.actions}>
      <button className="glass-btn-lite" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Önceki</button>
      <span className="glass-muted">{page} / {pages}</span>
      <button className="glass-btn-lite" type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Sonraki</button>
    </div>
  );
}

export function DeleteConfirm({
  open,
  message,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      title="Kaydı sil"
      message={message}
      confirmLabel={busy ? "Siliniyor…" : "Sil"}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

export function FormSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {children}
    </Sheet>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className={styles.lock}>{message}</span>;
}
