"use client";

import { useCallback, useEffect, useState } from "react";

import { ExportButton, type ExportColumn } from "@/components/portal/common/ExportButton";
import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ConfirmDialog } from "@/components/portal/office/ui";
import { buildXlsxSheets } from "@/lib/xlsx";

import { ReosError, reosCall } from "./client";
import { dataRows, previewSummary, readPreview, readTemplateColumns, sortPreviewRows, templateSheets, text, type PreviewRow } from "./logic";
import styles from "./reos-portfolios.module.css";

const ERROR_COLUMNS: ExportColumn[] = [
  { key: "row", label: "Satır", type: "number" },
  { key: "column", label: "Sütun" },
  { key: "message", label: "Mesaj" },
];

type Batch = Record<string, unknown>;

export function ImportPanel({ apiBase, officeId }: { apiBase: string; officeId: number | null }) {
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ batchId: string; fileName: string; rows: PreviewRow[] } | null>(null);
  const [result, setResult] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [confirm, setConfirm] = useState<"apply" | "rollback" | null>(null);
  const [rollbackId, setRollbackId] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    reosCall({ apiBase, officeId, path: "import/batches" })
      .then((payload) => setBatches(dataRows(payload)))
      .catch(() => setBatches([]));
  }, [apiBase, officeId]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function downloadTemplate() {
    setError("");
    try {
      const payload = await reosCall({ apiBase, officeId, path: "import/template" });
      const columns = readTemplateColumns(payload);
      if (columns.length === 0) {
        setError("Şablon sütunları alınamadı.");
        return;
      }
      const sheet = text(dataRecord(payload), "sheet") || "Portföyler";
      const name = text(dataRecord(payload), "file_name") || "portfoy-ice-aktarma-sablonu.xlsx";
      const bytes = buildXlsxSheets(templateSheets(columns, sheet));
      const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Şablon indirilemedi.");
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Dosya 5 MB sınırını aşıyor.");
      return;
    }
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "xlsx" && extension !== "csv") {
      setError("Yalnız .xlsx veya .csv yükleyin.");
      return;
    }
    setBusy(true);
    setError("");
    setResult("");
    const form = new FormData();
    form.set("file", file);
    try {
      const payload = await reosCall({ apiBase, officeId, method: "POST", path: "import/preview", form });
      const next = readPreview(payload);
      if (!next) {
        setError("Önizleme okunamadı.");
        return;
      }
      setPreview({ ...next, rows: sortPreviewRows(next.rows) });
      reload();
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Dosya önizlenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview) return;
    setConfirm(null);
    setBusy(true);
    try {
      const payload = await reosCall({ apiBase, officeId, method: "POST", path: `import/${preview.batchId}/apply` });
      const data = dataRecord(payload);
      setResult(`${text(data, "created") || "0"} portföy oluşturuldu.`);
      setPreview(null);
      reload();
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Yükleme tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function rollback(batchId: string) {
    setConfirm(null);
    setBusy(true);
    try {
      const payload = await reosCall({ apiBase, officeId, method: "POST", path: `import/${batchId}/rollback` });
      const data = dataRecord(payload);
      setResult(`${text(data, "removed") || "0"} portföy geri alındı.`);
      reload();
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Geri alma tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  const summary = preview ? previewSummary(preview.rows) : null;
  const errorRows: Record<string, unknown>[] = preview ? preview.rows.filter((row) => !row.ok).flatMap((row) => (
    row.errors.length > 0
      ? row.errors.map((item): Record<string, unknown> => ({ row: row.row, column: item.column, message: item.message }))
      : [{ row: row.row, column: "", message: "Hatalı satır" }]
  )) : [];

  return (
    <div className={styles.steps}>
      <div className={styles.toolbar}>
        <button className="glass-btn" type="button" onClick={() => void downloadTemplate()}>Örnek Dosya İndir</button>
        <label className={styles.action}>
          Dosya seç
          <input
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
        </label>
      </div>
      {error ? <ErrorNote message={error} /> : null}
      {result ? <p className="glass-notice">{result}</p> : null}
      {preview && summary ? (
        <section className="glass-card">
          <p className={styles.summary}>{summary.text}</p>
          {errorRows.length > 0 ? <ExportButton report="hatali-satirlar" columns={ERROR_COLUMNS} rows={errorRows} /> : null}
          <div className={styles.tableWrap}>
            <table className="ux-table">
              <thead>
                <tr>
                  <th>Satır</th>
                  <th>Başlık</th>
                  <th>Ofis</th>
                  <th>Danışman</th>
                  <th>Hata</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.row}>
                    <td>{row.row}</td>
                    <td>{row.title}</td>
                    <td>{row.office_name}</td>
                    <td>{row.consultant_name}</td>
                    <td>{row.ok ? "Geçerli" : row.errors.map((item) => `${item.column}: ${item.message}`).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="glass-btn" type="button" disabled={busy || summary.valid === 0} onClick={() => setConfirm("apply")}>Onayla ve Yükle</button>
        </section>
      ) : null}
      <section>
        <h2>Yükleme geçmişi</h2>
        {batches.length === 0 ? <EmptyState message="Henüz yükleme yok." /> : (
          <div className={styles.tableWrap}>
            <table className="ux-table">
              <thead>
                <tr>
                  <th>Dosya</th>
                  <th>Durum</th>
                  <th>Geçerli</th>
                  <th>Hatalı</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => {
                  const id = text(batch, "batch_id");
                  return (
                    <tr key={id}>
                      <td>{text(batch, "file_name")}</td>
                      <td>{text(batch, "status")}</td>
                      <td>{text(batch, "valid")}</td>
                      <td>{text(batch, "invalid")}</td>
                      <td>
                        {text(batch, "status") === "applied" ? (
                          <button className={styles.action} type="button" onClick={() => { setRollbackId(id); setConfirm("rollback"); }}>Geri Al</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog
        open={confirm === "apply"}
        title="Onayla ve Yükle"
        message="Geçerli satırlar portföy olarak açılır."
        confirmLabel="Onayla ve Yükle"
        onConfirm={() => void apply()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "rollback"}
        title="Geri Al"
        message="Bu yüklemede açılan portföyler geri alınır. Kapanış kaydı olanlar durur."
        confirmLabel="Geri Al"
        onConfirm={() => void rollback(rollbackId)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

function dataRecord(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object") return {};
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  return root;
}
