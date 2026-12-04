"use client";

import { OfficeError, errorText, fieldErrors, isRecord, type OfficeRecord } from "@/components/portal/office/api";

export async function downloadOfficeFile(path: string, officeId: number | null, body: unknown, fallbackName: string): Promise<void> {
  const headers: Record<string, string> = {
    Accept: "application/pdf, application/octet-stream, application/json",
    "Content-Type": "application/json",
  };
  if (officeId) headers["X-Portal-Office"] = String(officeId);
  const response = await fetch(`/api/v1/portal/office/${path.replace(/^\//, "")}`, {
    method: "POST",
    credentials: "include",
    cache: "reload",
    headers,
    body: JSON.stringify(body),
  });
  const type = (response.headers.get("Content-Type") ?? "").toLowerCase();
  if (!response.ok || type.includes("json") || type.startsWith("text/")) {
    const payload = (await response.json().catch(() => ({}))) as unknown;
    const record: OfficeRecord = isRecord(payload) ? payload : {};
    const message = errorText(record).trim() || "Dosya indirilemedi. Seçimi kontrol edip tekrar deneyin.";
    throw new OfficeError(message, [], [], response.status, fieldErrors(record));
  }
  const blob = await response.blob();
  const name = fileNameFromDisposition(response.headers.get("Content-Disposition")) || fallbackName;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function fileNameFromDisposition(header: string | null): string {
  if (!header) return "";
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return "";
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1] ?? "";
}
