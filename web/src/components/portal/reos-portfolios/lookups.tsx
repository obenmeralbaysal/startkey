"use client";

import { useEffect, useState } from "react";

import { isRecord, officeCall, rows, text } from "@/components/portal/office/api";

export type Choice = { id: string; name: string };

export function useHqOffices(enabled: boolean): Choice[] | null {
  const [options, setOptions] = useState<Choice[] | null>(null);
  useEffect(() => {
    if (!enabled) {
      setOptions([]);
      return;
    }
    let cancelled = false;
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => (await response.json().catch(() => ({}))) as { data?: unknown })
      .then((body) => {
        if (cancelled) return;
        const list = Array.isArray(body.data) ? body.data : [];
        setOptions(list.flatMap((item) => {
          if (!isRecord(item) || (typeof item.id !== "number" && typeof item.id !== "string") || typeof item.name !== "string" || item.name === "") return [];
          return [{ id: String(item.id), name: item.name }];
        }));
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return options;
}

export function useConsultants(mount: "hq" | "office", officeId: number | null, selectedOffice: string): Choice[] | null {
  const [options, setOptions] = useState<Choice[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    const apply = (list: Choice[]) => {
      if (!cancelled) setOptions(list);
    };
    if (mount === "office") {
      if (!officeId) {
        apply([]);
        return () => {
          cancelled = true;
        };
      }
      officeCall("team", officeId)
        .then((payload) => {
          apply(rows(payload).flatMap((row) => {
            const id = row.user_id ?? row.id;
            if (typeof id !== "number" && typeof id !== "string") return [];
            const name = text(row, ["first_name", "name"]) || String(id);
            return [{ id: String(id), name }];
          }));
        })
        .catch(() => apply([]));
    } else {
      const params = new URLSearchParams({ page: "1", per_page: "20" });
      if (selectedOffice !== "") params.set("office_id", selectedOffice);
      fetch(`/api/v1/portal/desk/consultants?${params.toString()}`, { credentials: "include", headers: { Accept: "application/json" } })
        .then(async (response) => (await response.json().catch(() => ({}))) as { data?: unknown })
        .then((body) => {
          const list = Array.isArray(body.data) ? body.data : [];
          apply(list.flatMap((item) => {
            if (!isRecord(item)) return [];
            const id = item.id ?? item.user_id;
            if (typeof id !== "number" && typeof id !== "string") return [];
            const person = `${typeof item.first_name === "string" ? item.first_name : ""} ${typeof item.last_name === "string" ? item.last_name : ""}`.trim();
            const name = typeof item.name === "string" && item.name !== "" ? item.name : person;
            if (name === "") return [];
            return [{ id: String(id), name }];
          }));
        })
        .catch(() => apply([]));
    }
    return () => {
      cancelled = true;
    };
  }, [mount, officeId, selectedOffice]);
  return options;
}
