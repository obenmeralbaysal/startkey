"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { isManager, roleOf } from "@/components/portal/office/access";
import { AdvisorSelect, useOfficeAdvisors } from "@/components/portal/office/advisors";
import { officeCall, type OfficeRecord } from "@/components/portal/office/api";
import { ConfirmDialog, PageFrame, useOffice } from "@/components/portal/office/ui";
import { importIssueLine, importIssues, importIssueText, importPhase, type ImportIssue } from "@/lib/customers";
import { withLang } from "@/lib/portal-ux";

import styles from "./customers.module.css";

type Preview = {
  batchId: string;
  total: number;
  valid: number;
  errors: number;
  duplicates: number;
  columns: string[];
  rows: OfficeRecord[];
  issues: ImportIssue[];
};

export function CustomerImportScreen() {
  const { officeId, office, locale } = useOffice();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [committed, setCommitted] = useState(false);
  const [created, setCreated] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [assignedTo, setAssignedTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [banner, setBanner] = useState("");
  const phase = importPhase({ batchId: preview?.batchId ?? "", committed });
  const manager = isManager(roleOf(office));
  const team = useOfficeAdvisors(officeId);

  async function onFile(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setCommitted(false);
    const form = new FormData();
    form.set("file", file);
    try {
      const payload = await officeCall("contacts/import/preview", officeId, { method: "POST", form });
      const data = record(payload.data) ?? payload;
      const columns = Array.isArray(data.columns) ? data.columns.filter((item): item is string => typeof item === "string") : [];
      setPreview({
        batchId: String(data.batch_id ?? ""),
        total: count(data.total_rows),
        valid: count(data.valid_rows),
        errors: count(data.error_rows),
        duplicates: count(data.duplicate_rows),
        columns,
        rows: Array.isArray(data.rows) ? data.rows.filter(isRecord).slice(0, 50) : [],
        issues: importIssues(data.errors, columns),
      });
    } catch (reason) {
      setPreview(null);
      setError(reason instanceof Error ? reason.message : "Dosya okunamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    if (!preview?.batchId || busy) return;
    setBusy(true);
    setError("");
    const body: Record<string, unknown> = { skip_duplicates: skipDuplicates };
    if (manager && /^[1-9]\d*$/.test(assignedTo)) body.assigned_to = Number(assignedTo);
    try {
      const payload = await officeCall(`contacts/import/${preview.batchId}/commit`, officeId, { method: "POST", body });
      const data = record(payload.data) ?? payload;
      setCreated(count(data.created_count));
      setSkipped(count(data.skipped));
      setCommitted(true);
      setBanner("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Aktarım tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!preview?.batchId) return;
    setUndoOpen(false);
    setBusy(true);
    setError("");
    try {
      const payload = await officeCall(`contacts/import/${preview.batchId}/undo`, officeId, { method: "POST", body: {} });
      const data = record(payload.data) ?? payload;
      setPreview(null);
      setCommitted(false);
      setBanner(`Geri alındı. Silinen ${count(data.removed)}. Kalan ${count(data.kept)}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Geri alma tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.screen} data-screen="musteri-aktar">
      <PageFrame
        title="Excel'den Aktar"
        description="Müşterilerim, dosya, önizleme, aktar."
        action={<Link className="glass-btn-lite" href={withLang("/portal/office/contacts", locale)}>Müşterilerim</Link>}
      >
        <p>Doğum Tarihi gg.aa.yyyy (yalnız yıl kabul edilmez, geçersiz tarih hata satırıdır); tutarlarda nokta binlik, virgül ondalık (1.500 veya 1.500,75; «1,500» belirsiz sayılır); CSV UTF-8 veya Windows-1254.</p>
        <div className={styles.rowActions}>
          <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => void download(officeId, "contacts/import/template", "ornek-musteri.xlsx", setError)}>
            Örnek Excel
          </button>
          <label className={styles.tap}>
            Dosya seç
            <input
              className={styles.field}
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void onFile(file);
              }}
            />
          </label>
        </div>
        {error ? <ErrorNote message={error} /> : null}
        {phase === "choose" && !error ? <EmptyState message="Dosya seçin. Örnek dosyada kişi satırı yoktur." /> : null}
        {preview && phase !== "choose" ? (
          <section className={styles.preview}>
            <p className={styles.counts}>
              <span>Toplam {preview.total}</span>
              <span>Geçerli {preview.valid}</span>
              <span>Hata {preview.errors}</span>
              <span>Yinelenen {preview.duplicates}</span>
            </p>
            {preview.errors > 0 ? (
              <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => void download(officeId, `contacts/import/${preview.batchId}/errors`, "ithalat-hatalari.xlsx", setError)}>
                Hata raporunu indir
              </button>
            ) : null}
            {preview.rows.length === 0 ? <EmptyState message="Önizlemede satır yok." /> : (
              <div className="ux-table-wrap">
                <table className="ux-table">
                  <thead>
                    <tr>
                      <th>Satır</th>
                      {preview.columns.map((column) => <th key={column}>{column}</th>)}
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => {
                      const values = record(row.values) ?? {};
                      const rowNo = Number(row.row);
                      const matched = preview.issues.filter((issue) => issue.row === rowNo);
                      const fallback = Array.isArray(row.errors) ? row.errors.map((item) => String(item).trim()).filter(Boolean) : [];
                      const reasons = matched.length > 0 ? matched.map((issue) => importIssueText(issue)) : fallback;
                      return (
                        <tr key={String(row.row ?? "")}>
                          <td data-label="Satır">{String(row.row ?? "")}</td>
                          {preview.columns.map((column) => <td key={column} data-label={column}>{String(values[column] ?? "")}</td>)}
                          <td data-label="Durum">
                            {reasons.map((reason, index) => <span key={`${reason}-${index}`} className={styles.flag}>{reason}</span>)}
                            {row.duplicate_of != null && row.duplicate_of !== "" ? <span className={styles.flag}>Yinelenen</span> : null}
                            {reasons.length === 0 && (row.duplicate_of == null || row.duplicate_of === "") ? "Geçerli" : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {preview.issues.length > 0 ? (
              <div>
                <p>Hatalar</p>
                <ul>
                  {preview.issues.map((issue, index) => (
                    <li key={`${issue.row}-${issue.label}-${index}`}>{importIssueLine(issue)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {phase === "preview" ? (
              <div className={styles.rowActions}>
                <label className={styles.tap}>
                  <input type="checkbox" checked={skipDuplicates} onChange={(event) => setSkipDuplicates(event.target.checked)} />
                  Yinelenenleri atla
                </label>
                {manager ? (
                  <AdvisorSelect
                    className={styles.field}
                    label="Danışman"
                    value={assignedTo}
                    placeholder="Danışman seçin"
                    advisors={team.advisors}
                    empty={team.empty}
                    onChange={setAssignedTo}
                  />
                ) : null}
                <button className="glass-btn" type="button" disabled={busy || preview.valid === 0} onClick={() => void commit()}>Aktar</button>
              </div>
            ) : (
              <p className="glass-notice">
                {created} müşteri aktarıldı. Atlanan {skipped}.
                <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => setUndoOpen(true)}>Geri al</button>
              </p>
            )}
          </section>
        ) : null}
        {banner ? <p className="glass-notice">{banner}</p> : null}
      </PageFrame>
      <ConfirmDialog
        open={undoOpen}
        title="Aktarımı geri al"
        message="Bağlı talebi, portföyü, aktivitesi veya evrakı olmayan müşteriler silinir."
        confirmLabel="Geri al"
        onConfirm={() => void undo()}
        onCancel={() => setUndoOpen(false)}
      />
    </div>
  );
}

async function download(officeId: number, path: string, fallback: string, onError: (message: string) => void) {
  onError("");
  try {
    const response = await fetch(`/api/v1/portal/office/${path}`, {
      credentials: "include",
      headers: {
        Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "X-Portal-Office": String(officeId),
      },
    });
    if (!response.ok) {
      onError("Dosya indirilemedi. Lütfen tekrar deneyin.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(response.headers.get("Content-Disposition"), fallback);
    link.click();
    URL.revokeObjectURL(url);
  } catch {
    onError("Dosya indirilemedi. Lütfen tekrar deneyin.");
  }
}

function fileName(header: string | null, fallback: string): string {
  const plain = header ? /filename="?([^";]+)"?/i.exec(header) : null;
  return plain?.[1] || fallback;
}

function count(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function record(value: unknown): OfficeRecord | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? value as OfficeRecord : null;
}

function isRecord(value: unknown): value is OfficeRecord {
  return record(value) !== null;
}
