"use client";

export type P5Body = {
  status?: string;
  message?: string;
  data?: unknown;
};

export async function p5(path: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; body: P5Body }> {
  const response = await fetch(`/api/v1/portal/p5/${path.replace(/^\//, "")}`, {
    method: init?.method ?? "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const body = (await response.json().catch(() => ({}))) as P5Body;
  return { ok: response.ok, status: response.status, body };
}

export async function p5Form(path: string, form: FormData): Promise<{ ok: boolean; status: number; body: P5Body }> {
  const response = await fetch(`/api/v1/portal/p5/${path.replace(/^\//, "")}`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
    body: form,
  });
  const body = (await response.json().catch(() => ({}))) as P5Body;
  return { ok: response.ok, status: response.status, body };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function itemsOf(body: P5Body): Record<string, unknown>[] {
  const data = body.data;
  if (Array.isArray(data)) return data.filter(isRecord);
  if (!isRecord(data)) return [];
  const items = data.items;
  if (Array.isArray(items)) return items.filter(isRecord);
  if (isRecord(items) && Array.isArray(items.data)) return items.data.filter(isRecord);
  return [];
}

export function textOf(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value == null || value === "") return "";
  return String(value);
}

export function failureText(status: number, body: P5Body): string {
  if (typeof body.message === "string" && body.message.trim() !== "") return body.message.trim();
  if (status === 403) return "Bu işlem için yetkiniz yok.";
  if (status === 413) return "Dosya çok büyük.";
  if (status === 422) return "Alanları kontrol edin.";
  return "Kaydedilemedi, tekrar deneyin.";
}

export async function downloadP5(path: string, fallback: string): Promise<string | null> {
  const response = await fetch(`/api/v1/portal/p5/${path.replace(/^\//, "")}`, { credentials: "include" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as P5Body;
    return failureText(response.status, body);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const header = response.headers.get("Content-Disposition");
  const match = header ? /filename="?([^";]+)"?/i.exec(header) : null;
  link.download = match?.[1] || fallback;
  link.click();
  URL.revokeObjectURL(url);
  return null;
}
