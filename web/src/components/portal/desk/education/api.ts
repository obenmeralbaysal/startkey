"use client";

import { useCallback, useEffect, useState } from "react";

import { errorMessage, pageMeta, rowsOf, type EducationRow } from "@/lib/education";

export class EducationError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export async function educationCall(path: string, init?: { method?: string; body?: unknown; form?: FormData }): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (init?.form) {
    body = init.form;
  } else if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  const response = await fetch(`/api/v1/portal/desk/education/${path.replace(/^\//, "")}`, {
    method: init?.method ?? "GET",
    credentials: "include",
    headers,
    body,
  });
  const text = await response.text();
  let payload: unknown = {};
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { message: "İşlem tamamlanamadı." };
    }
  }
  if (!response.ok) throw new EducationError(errorMessage(payload), response.status, payload);
  return payload;
}

export function useEducationList(path: string) {
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    educationCall(path)
      .then((body) => {
        if (!cancelled) {
          setPayload(body);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Liste alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  return { rows: rowsOf(payload), meta: pageMeta(payload), error, loading, reload };
}

export function failureText(reason: unknown): string {
  return reason instanceof Error ? reason.message : "İşlem tamamlanamadı.";
}

export type { EducationRow };
