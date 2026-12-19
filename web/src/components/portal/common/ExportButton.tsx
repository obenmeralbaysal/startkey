"use client";

import { useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { buildXlsx, exportFileName, type XlsxColumn } from "@/lib/xlsx";

export type ExportColumn = XlsxColumn;

type ExportButtonProps = {
  report: string;
  label?: string;
  /** Extra request headers. Office export sends `X-Portal-Office`, same as `officeCall`. */
  headers?: Record<string, string>;
} & (
  | { href: string; columns?: never; rows?: never }
  | { href?: undefined; columns: ExportColumn[]; rows: Record<string, unknown>[] }
);

export function ExportButton(props: ExportButtonProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const rows = "rows" in props ? props.rows : undefined;
  if (rows && rows.length === 0) {
    return <p className="sk-export glass-muted">Aktarılacak kayıt yok.</p>;
  }

  async function run() {
    setBusy(true);
    setFailed("");
    try {
      if ("href" in props && props.href) {
        const response = await fetch(props.href, {
          credentials: "include",
          headers: {
            ...props.headers,
            Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { message?: unknown } | null;
          throw new Error(typeof payload?.message === "string" && payload.message ? payload.message : "export");
        }
        const blob = await response.blob();
        const name = fileNameFromDisposition(response.headers.get("Content-Disposition"), exportFileName(props.report));
        downloadBlob(blob, name);
      } else if (props.columns && props.rows) {
        const bytes = buildXlsx(props.columns, props.rows);
        const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        downloadBlob(blob, exportFileName(props.report));
      }
    } catch (error) {
      setFailed(error instanceof Error && error.message !== "export" ? error.message : "Excel dosyası hazırlanamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sk-export">
      <button className="glass-btn sk-export-btn" type="button" disabled={busy} aria-busy={busy} onClick={() => void run()}>
        {busy ? "Hazırlanıyor…" : (props.label ?? "Excel'e Aktar")}
      </button>
      {failed ? <ErrorNote message={failed} onRetry={() => void run()} /> : null}
    </div>
  );
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function fileNameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return fallback;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1] || fallback;
}
