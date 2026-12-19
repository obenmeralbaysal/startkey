import { OfficeError, officeCall } from "@/components/portal/office/api";
import { fieldErrors } from "@/components/portal/office/api-error";

export class ReosError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ReosError";
    this.status = status;
    this.fields = fields;
  }
}

export type ReosRequest = {
  apiBase: string;
  path: string;
  officeId?: number | null;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | undefined>;
  body?: unknown;
  form?: FormData;
};

function messageOf(payload: unknown): string {
  if (payload && typeof payload === "object" && "message" in payload && typeof (payload as { message: unknown }).message === "string") {
    return (payload as { message: string }).message;
  }
  return "İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.";
}

export async function reosCall(request: ReosRequest): Promise<unknown> {
  const method = request.method ?? "GET";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(request.query ?? {})) {
    if (value == null || value.trim() === "") continue;
    params.set(key, value);
  }
  const qs = params.toString();
  const path = qs ? `${request.path}?${qs}` : request.path;
  if (request.apiBase.includes("/portal/office/")) {
    try {
      return await officeCall(`portfolios/reos/${path}`, request.officeId ?? null, {
        method,
        body: request.body,
        form: request.form,
      });
    } catch (error) {
      if (error instanceof OfficeError) throw new ReosError(error.message, error.status, error.fields);
      throw error;
    }
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (request.form) {
    body = request.form;
  } else if (request.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(request.body);
  }
  const response = await fetch(`${request.apiBase.replace(/\/$/, "")}/${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers,
    body,
  });
  const payload: unknown = await response.json().catch(() => ({}));
  if (!response.ok) throw new ReosError(messageOf(payload), response.status, fieldsOf(payload));
  return payload;
}

function fieldsOf(payload: unknown): Record<string, string> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return {};
  return fieldErrors(payload as Record<string, unknown>);
}
