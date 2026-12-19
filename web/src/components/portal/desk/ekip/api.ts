import { apiErrorMessage, fieldErrors, type FieldErrors } from "@/components/portal/office/api-error";

import { readPageMeta, type PageMeta } from "./logic";

export type HqResult<T> = {
  ok: boolean;
  status: number;
  data: T | null;
  meta: PageMeta;
  errors: FieldErrors;
  message: string;
};

export async function hqCall<T>(url: string, init?: { method?: string; body?: unknown; form?: FormData }): Promise<HqResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (init?.form) {
    body = init.form;
  } else if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  try {
    const response = await fetch(url, {
      method: init?.method ?? "GET",
      credentials: "include",
      headers,
      body,
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const data = (Object.prototype.hasOwnProperty.call(payload, "data") ? payload.data : null) as T | null;
    return {
      ok: response.ok,
      status: response.status,
      data,
      meta: readPageMeta(payload),
      errors: fieldErrors(payload),
      message: response.ok ? "" : apiErrorMessage(payload, fallbackMessage(response.status)),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      meta: readPageMeta({}),
      errors: {},
      message: "Bağlantı kurulamadı. Yeniden deneyin.",
    };
  }
}

function fallbackMessage(status: number): string {
  if (status === 403) return "Bu işlem için yetkiniz yok.";
  if (status === 404) return "Kayıt bulunamadı.";
  return "İşlem tamamlanamadı. Yeniden deneyin.";
}

export type OfficeOption = { id: number; name: string };

export function readOffices(value: unknown): OfficeOption[] {
  if (!Array.isArray(value)) return [];
  const offices: OfficeOption[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = Number(record.id);
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!Number.isFinite(id) || id < 1 || name === "") continue;
    offices.push({ id, name });
  }
  return offices;
}

export type RoleOption = { value: string; label: string };

const SYSTEM_ROLES: RoleOption[] = [
  { value: "owner", label: "Broker" },
  { value: "agent", label: "Danışman" },
  { value: "office_manager", label: "Ofis yöneticisi" },
  { value: "manager", label: "Yönetici" },
];

export function roleLabel(role: string): string {
  return SYSTEM_ROLES.find((item) => item.value === role)?.label ?? (role || "—");
}

export function readRoles(value: unknown): RoleOption[] {
  const custom: RoleOption[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const id = Number(record.id);
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (!Number.isFinite(id) || id < 1 || name === "") continue;
      custom.push({ value: name, label: name });
    }
  }
  return [...SYSTEM_ROLES, ...custom];
}
