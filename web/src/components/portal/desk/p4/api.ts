"use client";

export type P4Body = {
  status?: string;
  message?: string;
  data?: unknown;
  meta?: { current_page?: number; last_page?: number; total?: number };
};

export async function p4(path: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; body: P4Body }> {
  const response = await fetch(`/api/v1/portal/p4/${path.replace(/^\//, "")}`, {
    method: init?.method ?? "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const body = (await response.json().catch(() => ({}))) as P4Body;
  return { ok: response.ok, status: response.status, body };
}

export function rowsOf(body: P4Body): Record<string, unknown>[] {
  if (!Array.isArray(body.data)) return [];
  return body.data.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
}

export function recordOf(body: P4Body): Record<string, unknown> | null {
  const data = body.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return data as Record<string, unknown>;
}

export function textOf(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value == null || value === "") return "";
  return String(value);
}

export function messageOf(body: P4Body, fallback: string): string {
  return typeof body.message === "string" && body.message !== "" ? body.message : fallback;
}

export async function downloadP4(path: string, fallbackName: string): Promise<string | null> {
  const response = await fetch(`/api/v1/portal/p4/${path.replace(/^\//, "")}`, { credentials: "include" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as P4Body;
    return messageOf(body, "Dosya indirilemedi.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(response.headers.get("Content-Disposition"), fallbackName);
  link.click();
  URL.revokeObjectURL(url);
  return null;
}

function fileName(header: string | null, fallback: string): string {
  const plain = header ? /filename="?([^";]+)"?/i.exec(header) : null;
  return plain?.[1] || fallback;
}
