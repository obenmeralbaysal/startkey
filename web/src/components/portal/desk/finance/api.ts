import { asRecord } from "@/lib/finance";

async function parse(response: Response): Promise<unknown> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const record = asRecord(body);
    throw new Error(typeof record.message === "string" && record.message ? record.message : "İşlem yapılamadı.");
  }
  return body;
}

function unwrap(body: unknown): unknown {
  if (body && typeof body === "object" && "data" in body) return (body as { data: unknown }).data;
  return body;
}

export async function financeGet(path: string): Promise<unknown> {
  const response = await fetch(`/api/v1/portal/${path}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  return unwrap(await parse(response));
}

export async function financeSend(path: string, method: "POST" | "PUT" | "DELETE", body?: Record<string, unknown>): Promise<unknown> {
  const response = await fetch(`/api/v1/portal/${path}`, {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return unwrap(await parse(response));
}
